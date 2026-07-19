const EventEmitter = require('events');
const axios = require('axios');
const config = require('../config');

class YouTubeMonitor extends EventEmitter {
  constructor() {
    super();
    this.channels = config.youtube.channels;
    this.pollInterval = config.youtube.pollInterval;
    this.intervalHandle = null;
    this.seenVideos = new Set();
    this.isRunning = false;
    this.stats = { videosScanned: 0, keysFound: 0 };
  }

  async start() {
    if (this.channels.length === 0) return false;
    this.isRunning = true;
    await this.pollAllChannels();
    this.intervalHandle = setInterval(() => this.pollAllChannels(), this.pollInterval);
    return true;
  }


  async pollAllChannels() {
    for (const ch of this.channels) {
      try { await this.checkChannel(ch); }
      catch (err) { this.emit('error', err); }
    }
  }

  async checkChannel(channelId) {
    try {
      const res = await axios.get(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
        { timeout: 10000 }
      );
      const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
      let match;
      while ((match = entryRegex.exec(res.data)) !== null) {
        const entry = match[1];
        const videoId = entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1];
        if (!videoId || this.seenVideos.has(videoId)) continue;
        this.seenVideos.add(videoId);
        this.stats.videosScanned++;

        const title = entry.match(/<title>(.*?)<\/title>/)?.[1] || '';
        const desc = entry.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1] || '';
        const fullText = `${title} ${desc}`;
        this.scanForKeys(fullText, {
          source: 'youtube', videoId, channelId, title,
          url: `https://youtube.com/watch?v=${videoId}`,
        });
      }
    } catch (err) {}
  }

  scanForKeys(text, metadata) {
    if (!text) return;
    const lower = text.toLowerCase();
    if (config.excludeWords.some(w => lower.includes(w))) return;
    const hasTrigger = config.triggerWords.some(w => lower.includes(w));
    const foundKeys = [];

    for (const pattern of config.keyPatterns) {
      pattern.lastIndex = 0;
      let m;
      while ((m = pattern.exec(text)) !== null) {
        const key = m[1] || m[0];
        if (key.length >= 10 && !foundKeys.includes(key)) foundKeys.push(key);
      }
    }

    if (foundKeys.length > 0) {
      this.stats.keysFound += foundKeys.length;
      this.emit('keys_found', { keys: foundKeys, metadata, priority: hasTrigger ? 'HIGH' : 'MEDIUM' });
    } else if (hasTrigger) {
      this.emit('giveaway_alert', { metadata, rawText: text, triggerWords: config.triggerWords.filter(w => lower.includes(w)) });
    }
  }

  getStats() { return { ...this.stats, isRunning: this.isRunning }; }
  stop() { this.isRunning = false; if (this.intervalHandle) clearInterval(this.intervalHandle); }
}

module.exports = YouTubeMonitor;

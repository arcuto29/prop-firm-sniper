const EventEmitter = require('events');
const WebSocket = require('ws');
const config = require('../config');

class DiscordMonitor extends EventEmitter {
  constructor() {
    super();
    this.ws = null;
    this.token = config.discord.token;
    this.heartbeatInterval = null;
    this.sequence = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.monitoredChannels = new Set(config.discord.channels);
    this.monitoredServers = new Set(config.discord.servers);
    this.stats = { messagesScanned: 0, keysFound: 0, uptime: Date.now() };
  }

  async start() {
    if (!this.token) { this.emit('error', new Error('Discord token not configured')); return false; }
    this.emit('status', { message: 'Connecting...' });
    await this.connect();
    return true;
  }

  async connect() {
    this.ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
    this.ws.on('open', () => this.emit('status', { message: 'WebSocket connected' }));
    this.ws.on('message', (data) => this.handlePayload(JSON.parse(data.toString())));
    this.ws.on('close', (code) => { this.isConnected = false; this.stopHeartbeat(); this.scheduleReconnect(); });
    this.ws.on('error', (err) => this.emit('error', err));
  }

  handlePayload({ op, d, s, t }) {
    if (s) this.sequence = s;
    switch (op) {
      case 10: this.startHeartbeat(d.heartbeat_interval); this.identify(); break;
      case 0:
        if (t === 'READY') { this.isConnected = true; this.reconnectAttempts = 0; this.emit('status', { message: 'Connected!' }); }
        else if (t === 'MESSAGE_CREATE' || t === 'MESSAGE_UPDATE') this.handleNewMessage(d);
        break;
      case 7: this.reconnect(); break;
      case 9: setTimeout(() => this.identify(), 2000); break;
    }
  }

  handleNewMessage(msg) {
    const channelId = msg.channel_id, guildId = msg.guild_id;
    const shouldMonitor = (this.monitoredChannels.size === 0 && this.monitoredServers.size === 0) ||
      this.monitoredChannels.has(channelId) || this.monitoredServers.has(guildId);
    if (!shouldMonitor) return;

    this.stats.messagesScanned++;
    const content = msg.content || '';
    const author = msg.author ? msg.author.username : 'Unknown';
    const embedText = (msg.embeds || []).map(e => [e.title, e.description, ...(e.fields || []).map(f => `${f.name} ${f.value}`)].filter(Boolean).join(' ')).join(' ');
    const fullText = `${content} ${embedText}`.trim();
    if (!fullText) return;

    this.emit('message', { source: 'discord', channel: channelId, author, content: fullText });
    this.scanForKeys(fullText, { source: 'discord', channel: channelId, guild: guildId, author, url: guildId ? `https://discord.com/channels/${guildId}/${channelId}/${msg.id}` : null });
  }

  scanForKeys(text, metadata) {
    const lowerText = text.toLowerCase();
    if (config.excludeWords.some(w => lowerText.includes(w))) return;
    const hasTrigger = config.triggerWords.some(w => lowerText.includes(w));
    const foundKeys = [];

    for (const pattern of config.keyPatterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const key = match[1] || match[0];
        if (key.length >= 10 && !foundKeys.includes(key)) foundKeys.push(key);
      }
    }

    if (foundKeys.length > 0) {
      this.stats.keysFound += foundKeys.length;
      this.emit('keys_found', { keys: foundKeys, metadata, hasTriggerWord: hasTrigger, rawText: text, priority: hasTrigger ? 'HIGH' : 'MEDIUM' });
    } else if (hasTrigger) {
      this.emit('giveaway_alert', { metadata, rawText: text, triggerWords: config.triggerWords.filter(w => lowerText.includes(w)) });
    }
  }

  identify() {
    this.ws.send(JSON.stringify({ op: 2, d: { token: this.token, intents: 33281, properties: { os: 'linux', browser: 'chrome', device: 'desktop' }, presence: { status: 'online', afk: false } } }));
  }

  startHeartbeat(interval) {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ op: 1, d: this.sequence })); }, interval);
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ op: 1, d: this.sequence }));
  }

  stopHeartbeat() { if (this.heartbeatInterval) { clearInterval(this.heartbeatInterval); this.heartbeatInterval = null; } }

  scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) { this.emit('error', new Error('Max reconnects')); return; }
    this.reconnectAttempts++;
    setTimeout(() => this.connect(), Math.min(config.discord.reconnectDelay * this.reconnectAttempts, 30000));
  }

  reconnect() { this.stopHeartbeat(); if (this.ws) this.ws.close(); this.connect(); }
  getStats() { return { ...this.stats, isConnected: this.isConnected }; }
  stop() { this.stopHeartbeat(); if (this.ws) { this.ws.close(1000); this.ws = null; } this.isConnected = false; }
}

module.exports = DiscordMonitor;

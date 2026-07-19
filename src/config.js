require('dotenv').config();

const config = {
  discord: {
    token: process.env.DISCORD_TOKEN || '',
    channels: (process.env.DISCORD_CHANNELS || '').split(',').filter(Boolean),
    servers: (process.env.DISCORD_SERVERS || '').split(',').filter(Boolean),
    reconnectDelay: parseInt(process.env.DISCORD_RECONNECT_DELAY) || 5000,
  },

  youtube: {
    apiKey: process.env.YOUTUBE_API_KEY || '',
    channels: (process.env.YOUTUBE_CHANNELS || '').split(',').filter(Boolean),
    pollInterval: parseInt(process.env.YOUTUBE_POLL_INTERVAL) || 10000,
  },

  alerts: {
    sound: process.env.SOUND_ALERTS !== 'false',
    autoOpenBrowser: false,
    autoCopyClipboard: process.env.AUTO_COPY_CLIPBOARD !== 'false',
    webhookUrl: process.env.WEBHOOK_NOTIFICATION_URL || '',
  },

  redemption: {
    url: process.env.REDEMPTION_URL || 'https://lucidtrading.com/vault-keys',
  },

  keyPatterns: [
    // LBOX keys (e.g. LBOX-6OZZCXU6QTTZX8DGYF)
    /\bLBOX-[A-Z0-9]{10,30}\b/gi,
    // Generic dash-separated keys (3-4 segments)
    /\b[A-Z0-9]{4,8}-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}(?:-[A-Z0-9]{4,8})?\b/gi,
    // Keys after a keyword
    /\b(?:KEY|CODE|PROMO|LUCID|FREE|LBOX)[:\s-]+([A-Z0-9]{8,25})\b/gi,
    // Known prefixes
    /\b(?:LCF|LUCID|LBOX|PROP|FREE|WIN|GIFT)[A-Z0-9-]{8,30}\b/gi,
    // UUID-style
    /\b[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\b/gi,
    // Long alphanumeric (16+ chars)
    /\b[A-Z0-9]{16,32}\b/g,
  ],

  triggerWords: [
    'vault key', 'vault keys', 'giveaway', 'key', 'code', 'promo',
    'free', 'claim', 'redeem', 'first come', 'first serve', 'drop',
    'dropping', 'challenge', 'funded', 'account', 'prop firm', 'lucid',
    'evaluation', 'coupon', 'discount', 'winner', 'congratulations',
    'grab', 'hurry', 'limited', 'fast', 'quick', 'snag', 'use code',
    'vault', 'key drop', 'dropping keys', 'free key', 'lbox',
  ],

  excludeWords: [
    'example', 'sample', 'test', 'demo', 'placeholder',
    'xxxx', 'yyyy', 'your_', 'insert', 'enter your',
  ],
};

module.exports = config;

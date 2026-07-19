#!/usr/bin/env node
/**
 * LUCID VAULT KEY SNIPER - QUICK GRAB MODE
 * 
 * Ultra-fast Discord-only monitoring. Keys copied to clipboard instantly.
 * If multiple keys are found, press ENTER to cycle to the next one.
 * 
 * Usage: npm run grab
 */
require('dotenv').config();
const WebSocket = require('ws');
const { exec } = require('child_process');
const readline = require('readline');
const config = require('./config');

const TOKEN = config.discord.token;
const CHANNELS = new Set(config.discord.channels);
const SERVERS = new Set(config.discord.servers);

let ws = null, sequence = null, heartbeatTimer = null;
let keysFound = 0, messagesScanned = 0;

// KEY QUEUE - cycles through keys one at a time
let keyQueue = [];
let currentKeyIndex = 0;

const KEY_PATTERNS = [
  /\bLBOX-[A-Z0-9]{10,30}\b/gi,
  /\b[A-Z0-9]{4,8}-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}(?:-[A-Z0-9]{4,8})?\b/gi,
  /\b(?:KEY|CODE|PROMO|LUCID|FREE|LBOX)[:\s-]+([A-Z0-9]{8,25})\b/gi,
  /\b(?:LCF|LUCID|LBOX|PROP|FREE|WIN|GIFT)[A-Z0-9-]{8,30}\b/gi,
  /\b[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\b/gi,
  /\b[A-Z0-9]{16,32}\b/g,
];
const EXCLUDE = ['example', 'sample', 'test', 'demo', 'placeholder', 'xxxx', 'your_'];
const TRIGGERS = ['vault key', 'vault keys', 'giveaway', 'key', 'code', 'free', 'claim', 'redeem', 'drop', 'first come', 'grab', 'hurry', 'use code', 'lucid', 'vault', 'key drop', 'lbox'];

function log(msg) { console.log(`[${new Date().toLocaleTimeString()}] ${msg}`); }

function copyToClipboard(key) {
  const p = process.platform;
  if (p === 'darwin') exec(`echo -n "${key}" | pbcopy`);
  else if (p === 'win32') exec(`echo|set /p="${key}" | clip`);
  else exec(`echo -n "${key}" | xclip -selection clipboard 2>/dev/null || echo -n "${key}" | xsel --clipboard 2>/dev/null || echo -n "${key}" | wl-copy 2>/dev/null`);
}

function playAlert() {
  const p = process.platform;
  if (p === 'darwin') exec('afplay /System/Library/Sounds/Funk.aiff &');
  else if (p === 'win32') exec('powershell -c "[console]::beep(1000,300);[console]::beep(1200,300);[console]::beep(1500,500)"');
  else exec('paplay /usr/share/sounds/freedesktop/stereo/complete.oga 2>/dev/null || echo -e "\\a"');
}

function sendWebhook(keys, author, url) {
  if (!config.alerts.webhookUrl) return;
  const axios = require('axios');
  axios.post(config.alerts.webhookUrl, {
    content: `🚨 **VAULT KEY(S) FOUND!** (${keys.length} total)\n\`\`\`\n${keys.join('\n')}\n\`\`\`\nFrom: ${author}\nLink: ${url || 'N/A'}\n**GO GO GO!**`,
    username: 'Vault Key Sniper 🔑',
  }).catch(() => {});
}

function extractKeys(text) {
  if (!text) return [];
  const lower = text.toLowerCase();
  if (EXCLUDE.some(w => lower.includes(w))) return [];
  const keys = new Set();
  for (const pattern of KEY_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const key = (match[1] || match[0]).trim();
      if (key.length >= 10) keys.add(key);
    }
  }
  return [...keys];
}

// Copy next key from queue
function copyNextKey() {
  if (keyQueue.length === 0) {
    log('No keys in queue.');
    return;
  }

  if (currentKeyIndex >= keyQueue.length) {
    log('⚠️  No more keys! All have been tried.');
    keyQueue = [];
    currentKeyIndex = 0;
    return;
  }

  const key = keyQueue[currentKeyIndex];
  copyToClipboard(key);
  currentKeyIndex++;

  console.log('');
  log(`📋 COPIED KEY ${currentKeyIndex}/${keyQueue.length}: ${key}`);
  if (currentKeyIndex < keyQueue.length) {
    log(`   ↪ Press ENTER for next key if this one doesn't work`);
  } else {
    log(`   ↪ That was the last key!`);
  }
  console.log('');
}

function handleMessage(data) {
  const channelId = data.channel_id, guildId = data.guild_id;
  if (CHANNELS.size > 0 || SERVERS.size > 0) {
    if (!CHANNELS.has(channelId) && !SERVERS.has(guildId)) return;
  }
  messagesScanned++;

  const content = data.content || '';
  const author = data.author ? data.author.username : 'Unknown';
  let embedText = '';
  if (data.embeds && data.embeds.length > 0) {
    embedText = data.embeds.map(e =>
      [e.title, e.description, ...(e.fields || []).map(f => `${f.name} ${f.value}`)].filter(Boolean).join(' ')
    ).join(' ');
  }

  const fullText = `${content} ${embedText}`.trim();
  if (!fullText) return;

  const keys = extractKeys(fullText);
  const lower = fullText.toLowerCase();
  const hasTrigger = TRIGGERS.some(t => lower.includes(t));

  if (keys.length > 0) {
    keysFound += keys.length;
    const msgUrl = guildId ? `https://discord.com/channels/${guildId}/${channelId}/${data.id}` : '';

    // Reset queue with new keys
    keyQueue = keys;
    currentKeyIndex = 0;

    console.log('\n');
    console.log('  ╔═══════════════════════════════════════════════════════╗');
    console.log('  ║  🔑🔑🔑  VAULT KEY(S) DETECTED!  🔑🔑🔑             ║');
    console.log('  ╠═══════════════════════════════════════════════════════╣');
    keys.forEach((k, i) => console.log(`  ║  ${(i+1)+'. '+k).padEnd(51)} ║`));
    console.log(`  ║                                                       ║`);
    console.log(`  ║  From: ${author.padEnd(46)} ║`);
    console.log(`  ║  Channel: ${channelId.padEnd(43)} ║`);
    if (msgUrl) console.log(`  ║  ${msgUrl.padEnd(53)} ║`);
    console.log('  ╠═══════════════════════════════════════════════════════╣');
    if (keys.length > 1) {
      console.log('  ║  Press ENTER to try next key if current one fails!   ║');
    }
    console.log('  ╚═══════════════════════════════════════════════════════╝\n');

    // Copy first key immediately
    copyToClipboard(keys[0]);
    currentKeyIndex = 1;
    playAlert();
    sendWebhook(keys, author, msgUrl);

    log(`📋 Copied KEY 1/${keys.length}: ${keys[0]}`);
    log(`🔑 PASTE IT on Vault Keys page NOW!`);
    if (keys.length > 1) {
      log(`   ↪ Didn't work? Press ENTER for next key`);
    }
    log(`Total keys found this session: ${keysFound}`);
  } else if (hasTrigger) {
    const triggers = TRIGGERS.filter(t => lower.includes(t));
    log(`⚡ GIVEAWAY ACTIVITY: "${content.substring(0, 80)}..." [${triggers.join(', ')}]`);
  }
}

function connect() {
  log('Connecting to Discord...');
  ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
  ws.on('open', () => log('WebSocket connected'));
  ws.on('message', (raw) => {
    const { op, d, s, t } = JSON.parse(raw.toString());
    if (s) sequence = s;
    switch (op) {
      case 10: startHeartbeat(d.heartbeat_interval); identify(); break;
      case 11: break;
      case 0:
        if (t === 'READY') {
          log(`✅ CONNECTED! Monitoring ${CHANNELS.size || 'ALL'} channels in ${d.guilds?.length || 0} servers`);
          log('Waiting for vault keys...');
          log('Press ENTER anytime to cycle to next key in queue\n');
        }
        else if (t === 'MESSAGE_CREATE' || t === 'MESSAGE_UPDATE') handleMessage(d);
        break;
      case 7: reconnect(); break;
      case 9: setTimeout(identify, 2000); break;
    }
  });
  ws.on('close', (code) => { log(`Disconnected (${code}). Reconnecting in 3s...`); stopHeartbeat(); setTimeout(connect, 3000); });
  ws.on('error', (err) => log(`Error: ${err.message}`));
}

function identify() {
  ws.send(JSON.stringify({ op: 2, d: { token: TOKEN, intents: 33281, properties: { os: 'linux', browser: 'chrome', device: 'desktop' }, presence: { status: 'online', afk: false } } }));
}
function startHeartbeat(interval) {
  stopHeartbeat();
  heartbeatTimer = setInterval(() => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ op: 1, d: sequence })); }, interval);
  ws.send(JSON.stringify({ op: 1, d: sequence }));
}
function stopHeartbeat() { if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; } }
function reconnect() { stopHeartbeat(); if (ws) ws.close(); setTimeout(connect, 1000); }

// ═══════════════════════════════════════════════════════
// KEYBOARD INPUT - Press ENTER to get next key
// ═══════════════════════════════════════════════════════

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.on('line', () => {
  copyNextKey();
});

// ═══════════════════════════════════════════════════════
// START
// ═══════════════════════════════════════════════════════

if (!TOKEN || TOKEN === 'your_discord_token_here') {
  console.error('\n  ❌ DISCORD_TOKEN not set! Add it to your .env file.\n');
  console.error('  How to get your token:');
  console.error('  1. Open Discord in browser (discord.com/app)');
  console.error('  2. Press F12 → Network tab');
  console.error('  3. Do anything in Discord, click a request');
  console.error('  4. Look for "authorization" header value\n');
  process.exit(1);
}

console.clear();
console.log('\n  ⚡ LUCID VAULT KEY SNIPER - QUICK GRAB ⚡');
console.log('  ─────────────────────────────────────');
console.log('  Ultra-fast vault key detection & auto-grab');
console.log('  Keys are copied to clipboard INSTANTLY');
console.log('  If key fails → press ENTER for next one');
console.log('  Keep your Vault Keys page open & logged in!');
console.log('  ─────────────────────────────────────\n');

if (CHANNELS.size > 0) log(`Monitoring ${CHANNELS.size} specific channel(s)`);
else if (SERVERS.size > 0) log(`Monitoring all channels in ${SERVERS.size} server(s)`);
else log('Monitoring ALL channels (set DISCORD_CHANNELS for targeted monitoring)');

connect();
setInterval(() => log(`Stats: ${messagesScanned} messages scanned, ${keysFound} keys found`), 300000);
process.on('SIGINT', () => { console.log(`\n\n  Final: ${messagesScanned} messages, ${keysFound} keys grabbed\n`); process.exit(0); });

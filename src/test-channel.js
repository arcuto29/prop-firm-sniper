#!/usr/bin/env node
/**
 * TEST MODE - Scans recent messages from your monitored channels
 * to find old keys and verify detection works.
 * 
 * Usage: npm run test-channel
 */
require('dotenv').config();
const axios = require('axios');
const chalk = require('chalk');
const config = require('./config');
const KeyDetector = require('./key-detector');

const TOKEN = config.discord.token;
const CHANNELS = config.discord.channels;

if (!TOKEN || TOKEN === 'your_discord_token_here') {
  console.error(chalk.red('\n  ❌ Set your DISCORD_TOKEN in .env first!\n'));
  process.exit(1);
}

if (CHANNELS.length === 0) {
  console.error(chalk.red('\n  ❌ Set DISCORD_CHANNELS in .env first!\n'));
  process.exit(1);
}

async function fetchMessages(channelId, limit = 100) {
  try {
    const res = await axios.get(
      `https://discord.com/api/v10/channels/${channelId}/messages?limit=${limit}`,
      { headers: { Authorization: TOKEN, 'Content-Type': 'application/json' } }
    );
    return res.data;
  } catch (err) {
    if (err.response?.status === 401) {
      console.error(chalk.red('  ❌ Invalid token! Check your DISCORD_TOKEN.'));
    } else if (err.response?.status === 403) {
      console.error(chalk.red(`  ❌ No access to channel ${channelId}`));
    } else {
      console.error(chalk.red(`  ❌ Error: ${err.message}`));
    }
    return [];
  }
}

async function main() {
  console.log(chalk.cyan('\n  🔍 TEST MODE - Scanning recent messages for keys...\n'));

  const detector = new KeyDetector();
  const allKeys = [];

  for (const channelId of CHANNELS) {
    console.log(chalk.gray(`  Scanning channel: ${channelId}...`));
    const messages = await fetchMessages(channelId);

    if (messages.length === 0) {
      console.log(chalk.yellow(`    No messages found (or error)\n`));
      continue;
    }

    console.log(chalk.gray(`    Found ${messages.length} messages, scanning...\n`));

    for (const msg of messages) {
      const content = msg.content || '';
      const embedText = (msg.embeds || []).map(e =>
        [e.title, e.description, ...(e.fields || []).map(f => `${f.name} ${f.value}`)].filter(Boolean).join(' ')
      ).join(' ');
      const fullText = `${content} ${embedText}`.trim();

      if (!fullText) continue;

      const results = detector.scan(fullText);
      if (results.length > 0) {
        const author = msg.author ? msg.author.username : 'Unknown';
        const date = new Date(msg.timestamp).toLocaleDateString();

        console.log(chalk.green(`  ✓ Found key(s) in message from ${author} (${date}):`));
        console.log(chalk.gray(`    "${content.substring(0, 100)}${content.length > 100 ? '...' : ''}"`));
        results.forEach(r => {
          console.log(chalk.white(`    🔑 ${r.key} (confidence: ${r.confidence}%)`));
          allKeys.push({
            key: r.key,
            confidence: r.confidence,
            author,
            date,
            messageUrl: `https://discord.com/channels/${msg.guild_id || '@me'}/${channelId}/${msg.id}`,
          });
        });
        console.log('');
      }
    }
  }

  console.log(chalk.gray('  ─────────────────────────────────────────────'));
  if (allKeys.length > 0) {
    console.log(chalk.green(`\n  ✓ Total keys found: ${allKeys.length}\n`));
    console.log(chalk.white('  All detected keys:'));
    allKeys.forEach((k, i) => {
      console.log(chalk.white(`    ${i + 1}. ${k.key} (${k.confidence}%) — from ${k.author} on ${k.date}`));
    });
    console.log(chalk.cyan('\n  ✓ Detection is working! Your sniper will catch these.\n'));
  } else {
    console.log(chalk.yellow('\n  No keys found in recent messages.'));
    console.log(chalk.gray('  This could mean:'));
    console.log(chalk.gray('  - No giveaways happened recently in these channels'));
    console.log(chalk.gray('  - Keys are in a different format (let me know and I\'ll add it)'));
    console.log(chalk.gray('  - Wrong channel IDs\n'));
  }
}

main().catch(console.error);

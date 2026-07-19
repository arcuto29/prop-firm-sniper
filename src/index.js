#!/usr/bin/env node
const chalk = require('chalk');
const config = require('./config');
const DiscordMonitor = require('./monitors/discord-monitor');
const YouTubeMonitor = require('./monitors/youtube-monitor');
const KeyDetector = require('./key-detector');
const AlertSystem = require('./alerts');

class PropFirmSniper {
  constructor() {
    this.discord = new DiscordMonitor();
    this.youtube = new YouTubeMonitor();
    this.keyDetector = new KeyDetector();
    this.alerts = new AlertSystem();
    this.startTime = Date.now();
  }

  async start() {
    console.clear();
    console.log(chalk.cyan.bold('\n  ╔═══════════════════════════════════════╗'));
    console.log(chalk.cyan.bold('  ║    LUCID VAULT KEY SNIPER v1.0       ║'));
    console.log(chalk.cyan.bold('  ╚═══════════════════════════════════════╝'));
    console.log(chalk.gray('  Keep Vault Keys page open & logged in!\n'));


    this.discord.on('keys_found', async (data) => {
      data.keys.forEach(k => this.keyDetector.recordKey(k, data.metadata));
      await this.alerts.fireKeyAlert(data);
    });
    this.discord.on('giveaway_alert', async (data) => await this.alerts.fireGiveawayAlert(data));
    this.discord.on('message', (data) => {
      const lower = data.content.toLowerCase();
      if (config.triggerWords.some(w => lower.includes(w)))
        console.log(chalk.gray(`  [Discord] 👁  ${data.author}: ${data.content.substring(0, 80)}...`));
    });
    this.discord.on('error', (err) => console.log(chalk.red(`  [Discord] ${err.message}`)));

    this.youtube.on('keys_found', async (data) => {
      data.keys.forEach(k => this.keyDetector.recordKey(k, data.metadata));
      await this.alerts.fireKeyAlert(data);
    });
    this.youtube.on('giveaway_alert', async (data) => await this.alerts.fireGiveawayAlert(data));
    this.youtube.on('error', (err) => console.log(chalk.red(`  [YouTube] ${err.message}`)));

    if (config.discord.token) {
      try { await this.discord.start(); console.log(chalk.green('  ✓ Discord: Connected')); }
      catch (e) { console.log(chalk.red(`  ✗ Discord: ${e.message}`)); }
    } else { console.log(chalk.yellow('  ⚠ Discord: No token (skipped)')); }

    if (config.youtube.channels.length > 0) {
      try { await this.youtube.start(); console.log(chalk.green('  ✓ YouTube: Active')); }
      catch (e) { console.log(chalk.red(`  ✗ YouTube: ${e.message}`)); }
    } else { console.log(chalk.yellow('  ⚠ YouTube: No channels (skipped)')); }

    console.log(chalk.green('\n  ✓ Sniper active! Ctrl+C to stop\n'));
    setInterval(() => {
      const s = this.keyDetector.getStats();
      console.log(chalk.gray(`  [Status] Keys: ${s.totalDetected} | Uptime: ${Math.floor((Date.now()-this.startTime)/60000)}m`));
    }, 60000);

    process.on('SIGINT', () => {
      this.discord.stop(); this.youtube.stop();
      console.log(chalk.yellow('\n  Goodbye! 🔑\n'));
      process.exit(0);
    });
  }
}

new PropFirmSniper().start().catch(e => { console.error(e.message); process.exit(1); });


    this.discord.on('keys_found', async (data) => {
      data.keys.forEach(k => this.keyDetector.recordKey(k, data.metadata));
      await this.alerts.fireKeyAlert(data);
    });
    this.discord.on('giveaway_alert', async (data) => await this.alerts.fireGiveawayAlert(data));
    this.discord.on('message', (data) => {
      const lower = data.content.toLowerCase();
      if (config.triggerWords.some(w => lower.includes(w)))
        console.log(chalk.gray(`  [Discord] 👁 ${data.author}: ${data.content.substring(0, 80)}...`));
    });
    this.discord.on('error', (err) => console.log(chalk.red(`  [Discord] ${err.message}`)));

    this.youtube.on('keys_found', async (data) => {
      data.keys.forEach(k => this.keyDetector.recordKey(k, data.metadata));
      await this.alerts.fireKeyAlert(data);
    });
    this.youtube.on('giveaway_alert', async (data) => await this.alerts.fireGiveawayAlert(data));
    this.youtube.on('error', (err) => console.log(chalk.red(`  [YouTube] ${err.message}`)));

    if (config.discord.token) {
      try { await this.discord.start(); console.log(chalk.green('  ✓ Discord: Connected')); }
      catch (e) { console.log(chalk.red(`  ✗ Discord: ${e.message}`)); }
    } else { console.log(chalk.yellow('  ⚠ Discord: No token (skipped)')); }

    if (config.youtube.channels.length > 0) {
      try { await this.youtube.start(); console.log(chalk.green('  ✓ YouTube: Active')); }
      catch (e) { console.log(chalk.red(`  ✗ YouTube: ${e.message}`)); }
    } else { console.log(chalk.yellow('  ⚠ YouTube: No channels (skipped)')); }

    console.log(chalk.green('\n  ✓ Sniper active! Ctrl+C to stop\n'));
    setInterval(() => {
      const s = this.keyDetector.getStats();
      console.log(chalk.gray(`  [Status] Keys: ${s.totalDetected} | Uptime: ${Math.floor((Date.now()-this.startTime)/60000)}m`));
    }, 60000);

    process.on('SIGINT', () => {
      this.discord.stop(); this.youtube.stop();
      console.log(chalk.yellow('\n  Goodbye! 🔑\n'));
      process.exit(0);
    });
  }
}

new PropFirmSniper().start().catch(e => { console.error(e.message); process.exit(1); });

const config = require('./config');
const { exec } = require('child_process');

class AlertSystem {
  constructor() {
    this.alertHistory = [];
  }

  async fireKeyAlert(keyData) {
    const { keys, metadata, priority } = keyData;

    console.log('\n');
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║  🔑  VAULT KEY DETECTED!  🔑                                ║');
    console.log('╠══════════════════════════════════════════════════════════════╣');
    keys.forEach(key => {
      console.log(`║  KEY: ${key.padEnd(52)} ║`);
    });
    console.log(`║  Source: ${(metadata.source || 'unknown').padEnd(49)} ║`);
    console.log(`║  Priority: ${(priority || 'MEDIUM').padEnd(47)} ║`);
    if (metadata.author) console.log(`║  From: ${metadata.author.substring(0, 50).padEnd(51)} ║`);
    if (metadata.url) console.log(`║  URL: ${metadata.url.substring(0, 52).padEnd(52)} ║`);
    console.log('╚══════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('  ➤ Key copied to clipboard! Paste it on your Vault Keys page NOW!');
    console.log('\n');

    const actions = [];
    if (config.alerts.autoCopyClipboard && keys.length > 0) actions.push(this.copyToClipboard(keys[0]));
    if (config.alerts.sound) actions.push(this.playSound(priority));
    actions.push(this.sendDesktopNotification(keys, metadata, priority));
    if (config.alerts.webhookUrl) actions.push(this.sendWebhook(keyData));

    await Promise.allSettled(actions);
    this.alertHistory.unshift({ type: 'key_found', keys, metadata, priority, timestamp: Date.now() });
  }

  async fireGiveawayAlert(data) {
    const { metadata, triggerWords } = data;
    console.log('\n');
    console.log('┌──────────────────────────────────────────────────────────────┐');
    console.log('│  ⚡ GIVEAWAY DETECTED - VAULT KEY INCOMING!                   │');
    console.log('├──────────────────────────────────────────────────────────────┤');
    console.log(`│  Source: ${(metadata.source || 'unknown').padEnd(49)} │`);
    if (metadata.author) console.log(`│  From: ${metadata.author.substring(0, 50).padEnd(51)} │`);
    console.log(`│  Triggers: ${triggerWords.join(', ').substring(0, 46).padEnd(46)} │`);
    if (metadata.url) console.log(`│  URL: ${metadata.url.substring(0, 52).padEnd(52)} │`);
    console.log('└──────────────────────────────────────────────────────────────┘');
    console.log('\n');
  }

  async copyToClipboard(key) {
    try {
      const p = process.platform;
      if (p === 'darwin') exec(`echo -n "${key}" | pbcopy`);
      else if (p === 'win32') exec(`echo|set /p="${key}" | clip`);
      else exec(`echo -n "${key}" | xclip -selection clipboard 2>/dev/null || echo -n "${key}" | xsel --clipboard 2>/dev/null || echo -n "${key}" | wl-copy 2>/dev/null`);
      console.log(`  📋 Key copied to clipboard: ${key}`);
      return true;
    } catch (err) {
      try { const c = require('clipboardy'); await c.write(key); return true; }
      catch (e) { return false; }
    }
  }

  async playSound(priority) {
    try {
      const p = process.platform;
      if (p === 'darwin') exec(`afplay /System/Library/Sounds/${priority === 'HIGH' ? 'Funk' : 'Ping'}.aiff`);
      else if (p === 'win32') exec(`powershell -c "[console]::beep(${priority === 'HIGH' ? 1000 : 750},500)"`);
      else exec(`paplay /usr/share/sounds/freedesktop/stereo/complete.oga 2>/dev/null || echo -e "\\a"`);
    } catch (err) {}
  }

  async sendDesktopNotification(keys, metadata, priority) {
    try {
      const notifier = require('node-notifier');
      notifier.notify({
        title: keys.length > 0 ? `🔑 VAULT KEY! [${priority}]` : '⚡ Giveaway Alert!',
        message: keys.length > 0 ? `Key: ${keys[0]}\nPASTE NOW!` : `${metadata.source}: ${metadata.url || ''}`,
        sound: true, urgency: priority === 'HIGH' ? 'critical' : 'normal',
      });
    } catch (err) {}
  }

  async sendWebhook(keyData) {
    try {
      const axios = require('axios');
      const { keys, metadata, priority } = keyData;
      await axios.post(config.alerts.webhookUrl, {
        content: `🔑 **VAULT KEY** [${priority}]\n\`\`\`\n${keys.join('\n')}\n\`\`\`\nFrom: ${metadata.author || '?'}\nURL: ${metadata.url || 'N/A'}\n**PASTE NOW!**`,
        username: 'Vault Key Sniper',
      }, { timeout: 5000 });
    } catch (err) {}
  }

  getStats() {
    return {
      totalAlerts: this.alertHistory.length,
      keyAlerts: this.alertHistory.filter(a => a.type === 'key_found').length,
    };
  }
}

module.exports = AlertSystem;

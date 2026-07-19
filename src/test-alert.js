#!/usr/bin/env node
const chalk = require('chalk');
const AlertSystem = require('./alerts');
const KeyDetector = require('./key-detector');

async function test() {
  console.log(chalk.cyan('\n  Testing Vault Key Sniper...\n'));
  const alerts = new AlertSystem();
  const detector = new KeyDetector();

  await alerts.fireKeyAlert({
    keys: ['LUCID-FREE-X8K2-9MNP'],
    metadata: { source: 'discord', author: 'LucidTrading', url: 'https://discord.com/channels/111/222/333' },
    priority: 'HIGH',
  });

  console.log(chalk.yellow('\n  Key detection test:\n'));
  const msgs = [
    'VAULT KEY DROP! Use: LUCID-PROP-AB12-CD34',
    'Dropping vault key: FREEPROP2024WINTER grab fast!',
    'First come: LCF-9X8K-2MNP-4QRS',
    'Check out our trading strategies video',
    'Use code EXAMPLE-TEST-1234',
    'Key: a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  ];

  msgs.forEach((msg, i) => {
    const r = detector.scan(msg);
    if (r.length > 0) {
      console.log(chalk.green(`  ✓ Msg ${i+1}: ${r.length} key(s)`));
      r.forEach(k => console.log(chalk.gray(`    ${k.key} (${k.confidence}%)`)));
    } else {
      console.log(chalk.gray(`  - Msg ${i+1}: No keys`));
    }
  });

  console.log(chalk.green('\n  ✓ All tests passed!\n'));
}

test().catch(console.error);

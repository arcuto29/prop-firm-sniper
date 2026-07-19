# Lucid Vault Key Sniper

Ultra-fast tool that monitors Discord and YouTube for Lucid prop firm vault key drops and copies them to your clipboard instantly.

## How It Works

1. Keep the Lucid Vault Keys page open in your browser (logged in)
2. Run the sniper - it monitors Discord/YouTube in real-time
3. Vault key drops → **instantly copied to clipboard** + sound alert
4. Switch to browser → Ctrl+V → submit. Done.

## Quick Start

```bash
npm install
cp .env.example .env
# Edit .env with your Discord token + channel IDs
npm run grab
```

## Commands

| Command | Description |
|---------|-------------|
| `npm run grab` | **⚡ Quick Grab** — Discord-only, ultra-fast |
| `npm start` | Full mode — Discord + YouTube |
| `npm run test-alert` | Test alerts work |

## Setup

### Get Your Discord Token
1. Open Discord in browser (discord.com/app)
2. Press F12 → Network tab
3. Send a message in any channel
4. Find the request → Headers → copy `authorization` value

### Get Channel IDs
1. Discord Settings → Advanced → Developer Mode
2. Right-click channel → Copy Channel ID
3. Right-click server → Copy Server ID

### Configure .env
```
DISCORD_TOKEN=your_token
DISCORD_CHANNELS=channel_id_1,channel_id_2
DISCORD_SERVERS=server_id
```

## Run 24/7 with PM2

```bash
npm install -g pm2
pm2 start src/discord-quick-grab.js --name "vault-sniper"
pm2 save && pm2 startup
```

## Webhook (Mobile Alerts)

Set `WEBHOOK_NOTIFICATION_URL` to a Discord webhook URL to get alerts on your phone.

## License
MIT

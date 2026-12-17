const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const express = require('express');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'bot-panel')));

const ADMIN_NUMBER = '94773228284@c.us';

let botStatus = { connected: false, qr: '', lastMessage: '' };

const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './bot-session' }),
    puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] }
});

client.on('qr', (qr) => {
    botStatus.qr = qr; botStatus.connected = false;
    console.log('📱 Scan QR:');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    botStatus.connected = true; botStatus.qr = '';
    console.log('✅ WhatsApp Bot (History with Avishka) is Ready!');
});

client.on('message', async (message) => {
    const msg = message.body.trim();
    botStatus.lastMessage = `${message.from}: ${msg}`;
    
    if(msg.toLowerCase().startsWith('otp ')) {
        const contact = msg.split(' ')[1];
        if(!/^\d{10}$/.test(contact)) { message.reply('❌ Invalid number. Use: otp 0712345678'); return; }
        try {
            const res = await axios.post('https://history-with-f80e6967741d.herokuapp.com/api/otp/generate', { contact });
            message.reply(`🔐 *History with Avishka* OTP: *${res.data.otp}*\n\nවිනාඩි 5ක් ඇතුලත ඇතුලත් කරන්න.`);
        } catch(e) { message.reply('❌ Error generating OTP.'); }
    }
    
    if(msg.toLowerCase().startsWith('verify ')) {
        const parts = msg.split(' ');
        const contact = parts[1], otp = parts[2];
        try {
            const res = await axios.post('https://history-with-f80e6967741d.herokuapp.com/api/otp/verify', { contact, otp });
            if(res.data.verified) message.reply('✅ OTP Verified! ඔබට දැන් Register විය හැක.');
            else message.reply('❌ Invalid OTP!');
        } catch(e) { message.reply('❌ Verification failed.'); }
    }
});

// Bot Web Panel API
app.get('/api/bot/status', (req, res) => res.json(botStatus));

app.post('/send-admin-alert', async (req, res) => {
    const { message } = req.body;
    try {
        if(botStatus.connected) {
            await client.sendMessage(ADMIN_NUMBER, `📢 *History with Avishka Admin Alert*\n\n${message}`);
            res.json({ sent: true });
        } else { res.status(503).json({ sent: false, message: "Bot not connected" }); }
    } catch(e) { res.status(500).json({ sent: false, error: e.message }); }
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'bot-panel', 'index.html')));

app.listen(5001, () => console.log('🚀 Bot Panel running on http://localhost:5001'));
client.initialize();

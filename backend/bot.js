const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'bot-panel')));

const ADMIN_NUMBER = '94773228284@c.us'; // ඔයාගේ WhatsApp Number

// Bot Status
let botStatus = { connected: false, qr: '', lastMessage: '', otpLogs: [], alertLogs: [] };

const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './bot-session' }),
    puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] }
});

client.on('qr', (qr) => {
    botStatus.qr = qr;
    botStatus.connected = false;
    console.log('📱 Scan QR with WhatsApp:');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    botStatus.connected = true;
    botStatus.qr = '';
    console.log('✅ WhatsApp Bot (History with Avishka) is Ready!');
});

client.on('message', async (message) => {
    const msg = message.body.trim();
    botStatus.lastMessage = `${message.from}: ${msg}`;
    
    // OTP Request: "otp 0712345678"
    if(msg.toLowerCase().startsWith('otp ')) {
        const contact = msg.split(' ')[1];
        if(!/^\d{10}$/.test(contact)) { message.reply('❌ Invalid number. Use: otp 0712345678'); return; }
        try {
            const res = await axios.post('http://localhost:5000/api/otp/generate', { contact });
            botStatus.otpLogs.push({ contact, otp: res.data.otp, time: new Date() });
            message.reply(`🔐 *History with Avishka* OTP: *${res.data.otp}*\n\nවිනාඩි 5ක් ඇතුලත ඇතුලත් කරන්න.`);
        } catch(e) { message.reply('❌ Error generating OTP.'); }
    }
    
    // Verify: "verify 0712345678 123456"
    if(msg.toLowerCase().startsWith('verify ')) {
        const parts = msg.split(' ');
        const contact = parts[1], otp = parts[2];
        try {
            const res = await axios.post('http://localhost:5000/api/otp/verify', { contact, otp });
            if(res.data.verified) message.reply('✅ OTP Verified! ඔබට දැන් Register විය හැක.');
            else message.reply('❌ Invalid OTP!');
        } catch(e) { message.reply('❌ Verification failed.'); }
    }
    
    // Help
    if(msg.toLowerCase() === 'help') {
        message.reply(`📚 *History with Avishka Bot*\n\n• otp <number> - OTP ලබාගන්න\n• verify <number> <otp> - OTP Verify කරන්න\n• help - මෙම පණිවිඩය`);
    }
});

// ===== Bot Dashboard API =====
app.get('/api/bot/status', (req, res) => res.json(botStatus));

app.post('/send-admin-alert', async (req, res) => {
    const { message } = req.body;
    try {
        if(botStatus.connected) {
            await client.sendMessage(ADMIN_NUMBER, `📢 *History with Avishka Admin Alert*\n\n${message}`);
            botStatus.alertLogs.push({ message, time: new Date() });
            res.json({ sent: true });
        } else { res.status(503).json({ sent: false, message: "Bot not connected" }); }
    } catch(e) { res.status(500).json({ sent: false, error: e.message }); }
});

// Bot Dashboard Website
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'bot-panel', 'index.html')));

app.listen(5001, () => console.log('🚀 Bot Panel running on http://localhost:5001'));
client.initialize();

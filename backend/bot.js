const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const express = require('express');

const app = express();
app.use(express.json());

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { headless: true, args: ['--no-sandbox'] }
});

client.on('qr', (qr) => {
    console.log('📱 Scan this QR with WhatsApp:');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('✅ WhatsApp Bot (History with Avishka) is Ready!');
});

client.on('message', async (message) => {
    const msg = message.body.trim();
    
    // OTP Request: "otp 0712345678"
    if(msg.toLowerCase().startsWith('otp ')) {
        const contact = msg.split(' ')[1];
        if(!/^\d{10}$/.test(contact)) { message.reply('❌ Invalid number. Use: otp 0712345678'); return; }
        try {
            const res = await axios.post('http://localhost:5000/api/otp/generate', { contact });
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
});

// Admin Alert Webhook
app.post('/send-admin-alert', async (req, res) => {
    const { message } = req.body;
    const adminNumber = '94773228284@c.us'; // ඔයාගේ WhatsApp Number
    try {
        await client.sendMessage(adminNumber, `📢 *History with Avishka Admin Alert*\n\n${message}`);
        res.json({ sent: true });
    } catch(e) { res.status(500).json({ sent: false, error: e.message }); }
});

app.listen(5001, () => console.log('🚀 Bot Webhook running on port 5001'));
client.initialize();

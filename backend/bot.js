const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const axios = require('axios');

const BASE_URL = process.env.BASE_URL || 'https://history-with-f80e6967741d.herokuapp.com';
const ADMIN_NUMBER = '94773228284@c.us';

const client = new Client({
    authStrategy: new LocalAuth({ dataPath: './bot-session' }),
    puppeteer: { 
        headless: true, 
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote'] 
    }
});

client.on('qr', (qr) => {
    console.log('📱 QR Generated');
    qrcode.generate(qr, { small: true });
    axios.post(`${BASE_URL}/api/bot/qr`, { qr }).catch(() => console.log('QR send failed'));
});

client.on('ready', () => {
    console.log('✅ WhatsApp Bot (History with Avishka) is Ready!');
    axios.post(`${BASE_URL}/api/bot/ready`).catch(() => console.log('Ready send failed'));
});

client.on('message', async (message) => {
    const msg = message.body.trim();
    
    if(msg.toLowerCase().startsWith('otp ')) {
        const contact = msg.split(' ')[1];
        if(!/^\d{10}$/.test(contact)) { message.reply('❌ Invalid number. Use: otp 0712345678'); return; }
        try {
            const res = await axios.post(`${BASE_URL}/api/otp/generate`, { contact });
            message.reply(`🔐 *History with Avishka* OTP: *${res.data.otp}*\n\nවිනාඩි 5ක් ඇතුලත ඇතුලත් කරන්න.`);
        } catch(e) { message.reply('❌ Error generating OTP.'); }
    }
    
    if(msg.toLowerCase().startsWith('verify ')) {
        const parts = msg.split(' ');
        const contact = parts[1], otp = parts[2];
        try {
            const res = await axios.post(`${BASE_URL}/api/otp/verify`, { contact, otp });
            if(res.data.verified) message.reply('✅ OTP Verified! ඔබට දැන් Register විය හැක.');
            else message.reply('❌ Invalid OTP!');
        } catch(e) { message.reply('❌ Verification failed.'); }
    }
    
    if(msg.toLowerCase() === 'help') {
        message.reply(`📚 *History with Avishka Bot*\n\n• otp <number> - OTP ලබාගන්න\n• verify <number> <otp> - OTP Verify කරන්න\n• help - මෙම පණිවිඩය`);
    }
});

client.initialize();

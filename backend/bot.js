const makeWASocket = require('supunfernando-vip-baileys').default;
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('supunfernando-vip-baileys');
const pino = require('pino');
const axios = require('axios');
const fs = require('fs');
const express = require('express');

const BASE_URL = process.env.BASE_URL || 'https://history-with-f80e6967741d.herokuapp.com';
const ADMIN_NUMBER = '94773228284';

let sock = null;
let botConnected = false;
let currentPairCode = '';

async function connectToWhatsApp(phoneNumber) {
    const { state, saveCreds } = await useMultiFileAuthState('./bot-session');
    const { version } = await fetchLatestBaileysVersion();
    
    sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        auth: state,
        browser: ['History with Avishka', 'Chrome', '1.0.0']
    });

    // Pair Code Request
    if (!sock.authState.creds.registered && phoneNumber) {
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(phoneNumber);
                currentPairCode = code;
                console.log(`🔐 Pair Code: ${code}`);
                axios.post(`${BASE_URL}/api/bot/qr`, { qr: code, type: 'pair' }).catch(() => {});
            } catch(e) { console.log('Pair code error:', e.message); }
        }, 3000);
    }

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if(connection === 'close') {
            botConnected = false;
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if(shouldReconnect) connectToWhatsApp(phoneNumber);
        } else if(connection === 'open') {
            botConnected = true;
            console.log('✅ Bot Connected!');
            axios.post(`${BASE_URL}/api/bot/ready`).catch(() => {});
            sock.sendMessage(`${ADMIN_NUMBER}@s.whatsapp.net`, { text: '✅ *History with Avishka Bot* Connected!' }).catch(()=>{});
        }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if(type !== 'notify') return;
        const msg = messages[0];
        if(!msg.message || msg.key.fromMe) return;
        const from = msg.key.remoteJid;
        const body = (msg.message.conversation || msg.message.extendedTextMessage?.text || '').trim();

        if(body.toLowerCase().startsWith('otp ')) {
            const contact = body.split(' ')[1];
            if(!/^\d{10}$/.test(contact)) { await sock.sendMessage(from, { text: '❌ Invalid number. Use: otp 0712345678' }); return; }
            try {
                const res = await axios.post(`${BASE_URL}/api/otp/generate`, { contact });
                await sock.sendMessage(from, { text: `🔐 *History with Avishka* OTP: *${res.data.otp}*\n\nවිනාඩි 5ක් ඇතුලත ඇතුලත් කරන්න.` });
            } catch(e) { await sock.sendMessage(from, { text: '❌ Error generating OTP.' }); }
        }

        if(body.toLowerCase().startsWith('verify ')) {
            const parts = body.split(' ');
            const contact = parts[1], otp = parts[2];
            try {
                const res = await axios.post(`${BASE_URL}/api/otp/verify`, { contact, otp });
                if(res.data.verified) await sock.sendMessage(from, { text: '✅ OTP Verified!' });
                else await sock.sendMessage(from, { text: '❌ Invalid OTP!' });
            } catch(e) { await sock.sendMessage(from, { text: '❌ Verification failed.' }); }
        }

        if(body.toLowerCase() === 'help') {
            await sock.sendMessage(from, { text: `📚 *History with Avishka Bot*\n\n• otp <number> - OTP ලබාගන්න\n• verify <number> <otp> - OTP Verify කරන්න\n• help - මෙම පණිවිඩය` });
        }
    });
}

// HTTP Server
const app = express();
app.use(express.json());

app.post('/pair', async (req, res) => {
    const { phone } = req.body;
    if(!/^\d{10,15}$/.test(phone)) return res.status(400).json({ error: 'Invalid phone number' });
    try {
        const phoneFormatted = phone.startsWith('94') ? phone : '94' + phone.slice(1);
        await connectToWhatsApp(phoneFormatted);
        setTimeout(() => res.json({ code: currentPairCode }), 4000);
    } catch(e) { res.status(500).json({ error: e.message }); }
});

app.post('/send-admin-alert', async (req, res) => {
    const { message } = req.body;
    try {
        if(botConnected && sock) {
            await sock.sendMessage(`${ADMIN_NUMBER}@s.whatsapp.net`, { text: `📢 *History with Avishka Admin Alert*\n\n${message}` });
            res.json({ sent: true });
        } else { res.status(503).json({ sent: false }); }
    } catch(e) { res.status(500).json({ sent: false }); }
});

const PORT = process.env.BOT_PORT || 5001;
app.listen(PORT, () => console.log(`🚀 Bot Server running on port ${PORT}`));

if(fs.existsSync('./bot-session/creds.json')) connectToWhatsApp();

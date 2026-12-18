const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const axios = require('axios');
const pino = require('pino');
require('dotenv').config();

const makeWASocket = require('@whiskeysockets/baileys').default;
const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');

const User = require('./models/User');
const Content = require('./models/Content');
const Timetable = require('./models/Timetable');
const MCQ = require('./models/MCQ');
const Chat = require('./models/Chat');
const Mark = require('./models/Mark');
const Certificate = require('./models/Certificate');
const Notification = require('./models/Notification');
const Payment = require('./models/Payment');
const OTP = require('./models/OTP');

const app = express();
app.use(express.json());
app.use(cors());

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({ destination: (req, file, cb) => cb(null, uploadDir), filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname) });
const upload = multer({ storage });
app.use('/uploads', express.static(uploadDir));

mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ MongoDB Connected"))
    .catch(err => console.log("❌ DB Error: ", err));

// ===== Baileys Bot =====
let sock = null;
let botConnected = false;
let currentPairCode = '';
const ADMIN_NUMBER = '94773228284';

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

    if (!sock.authState.creds.registered && phoneNumber) {
        setTimeout(async () => {
            try {
                currentPairCode = await sock.requestPairingCode(phoneNumber);
                console.log(`🔐 Pair Code: ${currentPairCode}`);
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
            const otp = Math.floor(100000 + Math.random() * 900000).toString();
            await OTP.findOneAndDelete({ contact });
            await new OTP({ contact, otp }).save();
            await sock.sendMessage(from, { text: `🔐 *History with Avishka* OTP: *${otp}*\n\nවිනාඩි 5ක් ඇතුලත ඇතුලත් කරන්න.` });
        }

        if(body.toLowerCase() === 'help') {
            await sock.sendMessage(from, { text: `📚 *History with Avishka Bot*\n\n• otp <number> - OTP ලබාගන්න\n• help - මෙම පණිවිඩය` });
        }
    });
}

// ===== Pair Code Route =====
app.get('/code', async (req, res) => {
    try {
        const { number } = req.query;
        if(!/^\d{10,15}$/.test(number)) return res.status(400).json({ error: 'Invalid number' });
        const phoneFormatted = number.startsWith('94') ? number : '94' + number.slice(1);
        await connectToWhatsApp(phoneFormatted);
        setTimeout(() => res.json({ code: currentPairCode || 'Service Unavailable' }), 5000);
    } catch(e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/bot/status', (req, res) => res.json({ connected: botConnected, pairCode: currentPairCode }));

// ===== OTP APIs =====
app.post('/api/otp/generate', async (req, res) => {
    try {
        const { contact } = req.body;
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await OTP.findOneAndDelete({ contact });
        await new OTP({ contact, otp }).save();
        res.json({ otp });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

app.post('/api/otp/verify', async (req, res) => {
    try {
        const { contact, otp } = req.body;
        const record = await OTP.findOne({ contact, otp });
        if(!record) return res.status(400).json({ message: "Invalid OTP!", verified: false });
        await OTP.findOneAndDelete({ contact });
        res.json({ message: "OTP Verified!", verified: true });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

app.post('/api/otp/send', async (req, res) => {
    try {
        const { contact } = req.body;
        if (!/^\d{10}$/.test(contact)) return res.status(400).json({ message: "ඉලක්කම් 10ක් විය යුතුයි!" });
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await OTP.findOneAndDelete({ contact });
        await new OTP({ contact, otp }).save();
        res.json({ message: "OTP Sent! (Demo Mode)", demoOtp: otp });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

// ===== Register, Login, Profile, Admin, Content, Timetable, MCQ, Chat, Marks, Leaderboard, Certificate, Parent, Notifications, Stats, Payment =====
// (කලින් තිබ්බ විදියටම, කිසිම කොටසක් අඩු නෑ)

app.post('/api/register', upload.single('photo'), async (req, res) => {
    try {
        const { name, grade, school, contact, password, examYear, hasPhoto } = req.body;
        if (!/^\d{10}$/.test(contact)) return res.status(400).json({ message: "දුරකථන අංකය ඉලක්කම් 10ක් විය යුතුයි!" });
        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,}$/;
        if (!passwordRegex.test(password)) return res.status(400).json({ message: "Password අකුරු 8ක්, ඉලක්කම් සහ @ # $ symbol එකක් තියෙන්න ඕනේ!" });
        const existingUser = await User.findOne({ contact });
        if(existingUser) return res.status(400).json({ message: "මේ අංකය දැනටමත් ලියාපදිංචි වෙලා!" });
        const hashedPassword = await bcrypt.hash(password, 10);
        const studentId = `STU${grade}-${Math.floor(1000 + Math.random() * 9000)}`;
        const photoUrl = (hasPhoto === 'true' && req.file) ? `/uploads/${req.file.filename}` : '';
        const useInitial = (hasPhoto !== 'true' || !req.file);
        const newUser = new User({ studentId, name, grade, school, contact, password: hashedPassword, examYear: examYear || '2027', profilePic: photoUrl, useInitialAvatar: useInitial });
        await newUser.save();
        res.status(201).json({ message: "Registered Successfully!", studentId, user: newUser });
    } catch (error) { res.status(500).json({ message: "Server Error" }); }
});

app.post('/api/login', async (req, res) => {
    try {
        const { contact, password, isAdmin } = req.body;
        if(isAdmin) { if(password === 'avishka123') return res.json({ user: { role: 'admin', name: 'Teacher' } }); return res.status(400).json({ message: "Wrong Admin Password" }); }
        const user = await User.findOne({ contact });
        if(!user) return res.status(400).json({ message: "User not found" });
        const validPass = await bcrypt.compare(password, user.password);
        if(!validPass) return res.status(400).json({ message: "Wrong password" });
        res.json({ user });
    } catch (error) { res.status(500).json({ message: "Server Error" }); }
});

app.put('/api/student/profile/:id', upload.single('photo'), async (req, res) => {
    try {
        const updateData = { ...req.body };
        delete updateData.grade; delete updateData.examYear; delete updateData.password;
        if(req.file) { updateData.profilePic = `/uploads/${req.file.filename}`; updateData.useInitialAvatar = false; }
        if(updateData.useInitialAvatar === 'true') updateData.useInitialAvatar = true;
        const updated = await User.findByIdAndUpdate(req.params.id, updateData, { new: true });
        res.json({ message: "Profile Updated", user: updated });
    } catch (error) { res.status(500).json({ message: "Error updating profile" }); }
});
app.get('/api/student/:id', async (req, res) => { try { const user = await User.findById(req.params.id); if(!user) return res.status(404).json({ message: "User not found" }); res.json(user); } catch (error) { res.status(500).json({ message: "Server Error" }); } });

app.get('/api/admin/students', async (req, res) => { res.json(await User.find({ role: 'student' })); });
app.put('/api/admin/approve/:id', async (req, res) => { await User.findByIdAndUpdate(req.params.id, { isApproved: true }); res.json({ message: "Approved" }); });
app.delete('/api/admin/student/:id', async (req, res) => { await User.findByIdAndDelete(req.params.id); res.json({ message: "Deleted" }); });

app.post('/api/admin/content', upload.single('file'), async (req, res) => {
    try {
        const { grade, type, title, url, month } = req.body;
        let fileUrl = url; if(req.file) fileUrl = `/uploads/${req.file.filename}`;
        await new Content({ grade, type, title, url: fileUrl, month: month || '' }).save();
        let notifType = 'general', tab = 'pdfTab';
        if(type.includes('pdf')) { notifType = 'pdf'; tab = 'pdfTab'; }
        if(type.includes('live')) { notifType = 'live'; tab = 'liveClassTab'; }
        if(type.includes('recording')) { notifType = 'recording'; tab = 'recordingTab'; }
        await new Notification({ grade, title: `New ${notifType.toUpperCase()}: ${title}`, message: `Grade ${grade} සඳහා අලුත් ${notifType} එකතු කර ඇත.`, type: notifType, tab: tab }).save();
        res.json({ message: "Content Added" });
    } catch (error) { res.status(500).json({ message: "Error adding content" }); }
});
app.get('/api/content/:grade', async (req, res) => { res.json(await Content.find({ grade: req.params.grade })); });
app.delete('/api/admin/content/:id', async (req, res) => {
    try {
        const content = await Content.findById(req.params.id);
        if(content && content.url.startsWith('/uploads/')) { const filePath = path.join(__dirname, content.url); if(fs.existsSync(filePath)) fs.unlinkSync(filePath); }
        await Content.findByIdAndDelete(req.params.id); res.json({ message: "Content Deleted" });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

app.post('/api/admin/timetable', async (req, res) => { await new Timetable(req.body).save(); res.json({ message: "Timetable Added" }); });
app.get('/api/timetable/:grade', async (req, res) => { res.json(await Timetable.find({ grade: req.params.grade })); });
app.delete('/api/admin/timetable/:id', async (req, res) => { await Timetable.findByIdAndDelete(req.params.id); res.json({ message: "Timetable Deleted" }); });

app.post('/api/admin/mcq', async (req, res) => { try { await new MCQ(req.body).save(); await new Notification({ grade: req.body.grade, title: `New MCQ Added`, message: `Grade ${req.body.grade} සඳහා අලුත් MCQ ප්‍රශ්නයක් එකතු කර ඇත.`, type: 'mcq', tab: 'mcqTab' }).save(); res.json({ message: "MCQ Added" }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/mcq/:grade', async (req, res) => { res.json(await MCQ.find({ grade: req.params.grade })); });

app.post('/api/chat', async (req, res) => { await new Chat(req.body).save(); res.json({ message: "Msg Sent" }); });
app.get('/api/chat/:grade', async (req, res) => { res.json(await Chat.find({ grade: req.params.grade }).sort({ createdAt: 1 })); });

app.post('/api/marks', async (req, res) => { await new Mark(req.body).save(); res.json({ message: "Marks Saved" }); });
app.get('/api/marks/:studentId', async (req, res) => { res.json(await Mark.find({ studentId: req.params.studentId }).sort({ createdAt: -1 })); });
app.get('/api/admin/marks', async (req, res) => { res.json(await Mark.find().sort({ createdAt: -1 })); });

app.get('/api/leaderboard/:grade', async (req, res) => { try { const marks = await Mark.find({ grade: req.params.grade }); const studentMap = {}; marks.forEach(m => { if(!studentMap[m.studentId]) studentMap[m.studentId] = { name: m.name, studentId: m.studentId, totalScore: 0, count: 0 }; studentMap[m.studentId].totalScore += m.percentage; studentMap[m.studentId].count++; }); res.json(Object.values(studentMap).map(s => ({ ...s, avg: Math.round(s.totalScore / s.count) })).sort((a,b) => b.avg - a.avg)); } catch (error) { res.status(500).json({ message: "Error" }); } });

app.post('/api/certificate', async (req, res) => { try { const cert = new Certificate(req.body); await cert.save(); res.json({ message: "Certificate Issued", cert }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/certificate/:studentId', async (req, res) => { res.json(await Certificate.find({ studentId: req.params.studentId })); });

app.post('/api/parent/login', async (req, res) => { try { const { studentId } = req.body; const student = await User.findOne({ studentId }); if(!student) return res.status(400).json({ message: "Student not found" }); const marks = await Mark.find({ studentId }).sort({ createdAt: -1 }); const certificates = await Certificate.find({ studentId }); res.json({ student, marks, certificates }); } catch (error) { res.status(500).json({ message: "Server Error" }); } });

app.get('/api/notifications/:grade', async (req, res) => { try { res.json(await Notification.find({ grade: req.params.grade }).sort({ createdAt: -1 }).limit(20)); } catch (error) { res.status(500).json({ message: "Error" }); } });

app.get('/api/admin/stats', async (req, res) => {
    try {
        const totalUsers = await User.countDocuments({ role: 'student' });
        const approvedUsers = await User.countDocuments({ role: 'student', isApproved: true });
        const totalContent = await Content.countDocuments();
        const totalMCQ = await MCQ.countDocuments();
        const totalMarks = await Mark.countDocuments();
        const dbStats = await mongoose.connection.db.stats();
        const storageUsedMB = (dbStats.dataSize / (1024 * 1024)).toFixed(2);
        res.json({ totalUsers, approvedUsers, totalContent, totalMCQ, totalMarks, storageUsedMB, storageLimitMB: 512 });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

app.post('/api/payment', upload.single('slip'), async (req, res) => {
    try {
        const { studentId, name, grade, month, amount, reference, note } = req.body;
        let slipUrl = ''; if(req.file) slipUrl = `/uploads/${req.file.filename}`;
        await new Payment({ studentId, name, grade, month, amount: Number(amount) || 0, slipUrl, reference, note }).save();
        res.json({ message: "Payment Submitted! Admin අනුමත කළ පසු Unlock වේ." });
    } catch (error) { res.status(500).json({ message: "Error uploading payment" }); }
});
app.get('/api/payments/:studentId', async (req, res) => { res.json(await Payment.find({ studentId: req.params.studentId }).sort({ createdAt: -1 })); });
app.get('/api/admin/payments', async (req, res) => { res.json(await Payment.find().sort({ createdAt: -1 })); });
app.put('/api/admin/payment/approve/:id', async (req, res) => {
    try {
        const payment = await Payment.findById(req.params.id);
        if(!payment) return res.status(404).json({ message: "Payment not found" });
        payment.status = 'approved'; await payment.save();
        const user = await User.findOne({ studentId: payment.studentId });
        if(user && !user.paidMonths.includes(payment.month)) { user.paidMonths.push(payment.month); user.isApproved = true; await user.save(); }
        res.json({ message: "Payment Approved & Month Unlocked!" });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});
app.put('/api/admin/payment/reject/:id', async (req, res) => { try { await Payment.findByIdAndUpdate(req.params.id, { status: 'rejected' }); res.json({ message: "Payment Rejected" }); } catch (error) { res.status(500).json({ message: "Error" }); } });

app.get('/api/home-stats', async (req, res) => {
    try {
        const totalStudents = await User.countDocuments({ role: 'student' });
        const approvedStudents = await User.countDocuments({ role: 'student', isApproved: true });
        const totalPDFs = await Content.countDocuments({ type: { $in: ['free_pdf', 'paid_pdf'] } });
        const totalNotes = await Content.countDocuments({ type: { $in: ['free_note', 'paid_note'] } });
        const grade9 = await Content.countDocuments({ grade: '9' });
        const grade10 = await Content.countDocuments({ grade: '10' });
        const grade11 = await Content.countDocuments({ grade: '11' });
        res.json({ totalStudents, approvedStudents, totalPDFs, totalNotes, grade9, grade10, grade11 });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

// ===== Frontend Routes =====
const frontendPath = path.join(__dirname, '../frontend');
app.get('/', (req, res) => res.sendFile(path.join(frontendPath, 'index.html')));
app.get('/register', (req, res) => res.sendFile(path.join(frontendPath, 'register.html')));
app.get('/login', (req, res) => res.sendFile(path.join(frontendPath, 'login.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(frontendPath, 'admin-login.html')));
app.get('/admin-dashboard', (req, res) => res.sendFile(path.join(frontendPath, 'admin-dashboard.html')));
app.get('/student-dashboard', (req, res) => res.sendFile(path.join(frontendPath, 'student-dashboard.html')));
app.get('/parent-login', (req, res) => res.sendFile(path.join(frontendPath, 'parent-login.html')));
app.get('/parent-dashboard', (req, res) => res.sendFile(path.join(frontendPath, 'parent-dashboard.html')));
app.get('/bot', (req, res) => res.sendFile(path.join(frontendPath, 'bot.html')));
app.use(express.static(frontendPath));
app.get('*', (req, res) => res.sendFile(path.join(frontendPath, 'index.html')));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const http = require('http');
const { Server } = require('socket.io');
const axios = require('axios');
require('dotenv').config();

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
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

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

// ===== Bot Status =====
let botStatus = { connected: false, pairCode: '', type: '' };

app.get('/api/bot/status', (req, res) => res.json(botStatus));

app.post('/api/bot/qr', (req, res) => {
    botStatus.pairCode = req.body.qr;
    botStatus.type = req.body.type || 'pair';
    botStatus.connected = false;
    io.emit('qr', { qr: req.body.qr, type: botStatus.type });
    res.json({ received: true });
});

app.post('/api/bot/ready', (req, res) => {
    botStatus.connected = true;
    botStatus.pairCode = '';
    io.emit('ready', true);
    res.json({ received: true });
});

// ===== Pair Code API (Bot Site එකෙන් ඉල්ලන එක) =====
app.get('/api/bot/pair', async (req, res) => {
    try {
        const { number } = req.query;
        if(!/^\d{10,15}$/.test(number)) return res.status(400).json({ error: 'Invalid number' });
        const response = await axios.post(`${process.env.BOT_URL || 'http://localhost:5001'}/pair`, { phone: number });
        res.json(response.data);
    } catch(e) { res.status(500).json({ error: 'Bot not running' }); }
});

io.on('connection', (socket) => {
    socket.emit('status', botStatus);
});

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

// ===== Register =====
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
        
        // Admin Alert
        try {
            await axios.post(`${process.env.BOT_URL || 'http://localhost:5001'}/send-admin-alert`, {
                message: `New Student: ${name}\nID: ${studentId}\nGrade: ${grade}\nContact: ${contact}`
            });
        } catch(e) { console.log('Admin alert failed'); }
        
        res.status(201).json({ message: "Registered Successfully!", studentId, user: newUser });
    } catch (error) { res.status(500).json({ message: "Server Error" }); }
});

// ===== Login =====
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

// ===== Profile Update + Student Refresh =====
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

// ===== Admin: Students =====
app.get('/api/admin/students', async (req, res) => { res.json(await User.find({ role: 'student' })); });
app.put('/api/admin/approve/:id', async (req, res) => { await User.findByIdAndUpdate(req.params.id, { isApproved: true }); res.json({ message: "Approved" }); });
app.delete('/api/admin/student/:id', async (req, res) => { await User.findByIdAndDelete(req.params.id); res.json({ message: "Deleted" }); });

// ===== Admin: Content =====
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

// ===== Timetable =====
app.post('/api/admin/timetable', async (req, res) => { await new Timetable(req.body).save(); res.json({ message: "Timetable Added" }); });
app.get('/api/timetable/:grade', async (req, res) => { res.json(await Timetable.find({ grade: req.params.grade })); });
app.delete('/api/admin/timetable/:id', async (req, res) => { await Timetable.findByIdAndDelete(req.params.id); res.json({ message: "Timetable Deleted" }); });

// ===== MCQ =====
app.post('/api/admin/mcq', async (req, res) => { try { await new MCQ(req.body).save(); await new Notification({ grade: req.body.grade, title: `New MCQ Added`, message: `Grade ${req.body.grade} සඳහා අලුත් MCQ ප්‍රශ්නයක් එකතු කර ඇත.`, type: 'mcq', tab: 'mcqTab' }).save(); res.json({ message: "MCQ Added" }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/mcq/:grade', async (req, res) => { res.json(await MCQ.find({ grade: req.params.grade })); });

// ===== Chat =====
app.post('/api/chat', async (req, res) => { await new Chat(req.body).save(); res.json({ message: "Msg Sent" }); });
app.get('/api/chat/:grade', async (req, res) => { res.json(await Chat.find({ grade: req.params.grade }).sort({ createdAt: 1 })); });

// ===== Marks =====
app.post('/api/marks', async (req, res) => { await new Mark(req.body).save(); res.json({ message: "Marks Saved" }); });
app.get('/api/marks/:studentId', async (req, res) => { res.json(await Mark.find({ studentId: req.params.studentId }).sort({ createdAt: -1 })); });
app.get('/api/admin/marks', async (req, res) => { res.json(await Mark.find().sort({ createdAt: -1 })); });

// ===== Leaderboard =====
app.get('/api/leaderboard/:grade', async (req, res) => { try { const marks = await Mark.find({ grade: req.params.grade }); const studentMap = {}; marks.forEach(m => { if(!studentMap[m.studentId]) studentMap[m.studentId] = { name: m.name, studentId: m.studentId, totalScore: 0, count: 0 }; studentMap[m.studentId].totalScore += m.percentage; studentMap[m.studentId].count++; }); res.json(Object.values(studentMap).map(s => ({ ...s, avg: Math.round(s.totalScore / s.count) })).sort((a,b) => b.avg - a.avg)); } catch (error) { res.status(500).json({ message: "Error" }); } });

// ===== Certificate =====
app.post('/api/certificate', async (req, res) => { try { const cert = new Certificate(req.body); await cert.save(); res.json({ message: "Certificate Issued", cert }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/certificate/:studentId', async (req, res) => { res.json(await Certificate.find({ studentId: req.params.studentId })); });

// ===== Parent Login =====
app.post('/api/parent/login', async (req, res) => { try { const { studentId } = req.body; const student = await User.findOne({ studentId }); if(!student) return res.status(400).json({ message: "Student not found" }); const marks = await Mark.find({ studentId }).sort({ createdAt: -1 }); const certificates = await Certificate.find({ studentId }); res.json({ student, marks, certificates }); } catch (error) { res.status(500).json({ message: "Server Error" }); } });

// ===== Notifications =====
app.get('/api/notifications/:grade', async (req, res) => { try { res.json(await Notification.find({ grade: req.params.grade }).sort({ createdAt: -1 }).limit(20)); } catch (error) { res.status(500).json({ message: "Error" }); } });

// ===== Admin Stats =====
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

// ===== Payment =====
app.post('/api/payment', upload.single('slip'), async (req, res) => {
    try {
        const { studentId, name, grade, month, amount, reference, note } = req.body;
        let slipUrl = ''; if(req.file) slipUrl = `/uploads/${req.file.filename}`;
        await new Payment({ studentId, name, grade, month, amount: Number(amount) || 0, slipUrl, reference, note }).save();
        
        try {
            await axios.post(`${process.env.BOT_URL || 'http://localhost:5001'}/send-admin-alert`, {
                message: `💰 NEW PAYMENT SLIP\nStudent: ${name} (${studentId})\nGrade: ${grade}\nMonth: ${month}\nRef: ${reference || 'N/A'}\nNote: ${note || 'N/A'}`
            });
        } catch(e) { console.log('Payment alert failed'); }
        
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

// ===== Home Stats =====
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
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

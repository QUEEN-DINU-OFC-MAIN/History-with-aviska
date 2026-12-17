import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import path from 'path';
import multer from 'multer';
import fs from 'fs';
import axios from 'axios';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

import User from './models/User.js';
import Content from './models/Content.js';
import Timetable from './models/Timetable.js';
import MCQ from './models/MCQ.js';
import Chat from './models/Chat.js';
import Mark from './models/Mark.js';
import Certificate from './models/Certificate.js';
import Notification from './models/Notification.js';
import Payment from './models/Payment.js';
import OTP from './models/OTP.js';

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

// ===== Bot Status =====
let botStatus = { connected: false, pairCode: '' };

app.get('/api/bot/status', (req, res) => res.json(botStatus));

app.post('/api/bot/qr', (req, res) => {
    botStatus.pairCode = req.body.qr;
    botStatus.connected = false;
    res.json({ received: true });
});

app.post('/api/bot/ready', (req, res) => {
    botStatus.connected = true;
    botStatus.pairCode = '';
    res.json({ received: true });
});

// ===== Pair Code API =====
app.get('/api/bot/pair', async (req, res) => {
    try {
        const { number } = req.query;
        if(!/^\d{10,15}$/.test(number)) return res.status(400).json({ error: 'Invalid number' });
        const response = await axios.post(`${process.env.BOT_URL || 'http://localhost:5001'}/pair`, { phone: number });
        res.json(response.data);
    } catch(e) { res.status(500).json({ error: 'Bot not running' }); }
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
        const existingUser = await User.findOne({ contact });
        if(existingUser) return res.status(400).json({ message: "මේ අංකය දැනටමත් ලියාපදිංචි වෙලා!" });
        
        const hashedPassword = await bcrypt.hash(password, 10);
        const studentId = `STU${grade}-${Math.floor(1000 + Math.random() * 9000)}`;
        const photoUrl = (hasPhoto === 'true' && req.file) ? `/uploads/${req.file.filename}` : '';
        const newUser = new User({ studentId, name, grade, school, contact, password: hashedPassword, examYear: examYear || '2027', profilePic: photoUrl });
        await newUser.save();
        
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

// ===== Profile, Students, Content, Timetable, MCQ, Chat, Marks, Leaderboard, Certificate, Parent, Notifications, Stats, Payment =====
// (කලින් තිබ්බ විදියටම, ඒත් import/export වලට)

app.put('/api/student/profile/:id', upload.single('photo'), async (req, res) => {
    try {
        const updateData = { ...req.body };
        delete updateData.grade; delete updateData.examYear; delete updateData.password;
        if(req.file) updateData.profilePic = `/uploads/${req.file.filename}`;
        const updated = await User.findByIdAndUpdate(req.params.id, updateData, { new: true });
        res.json({ message: "Profile Updated", user: updated });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});
app.get('/api/student/:id', async (req, res) => { try { const user = await User.findById(req.params.id); res.json(user); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/admin/students', async (req, res) => { res.json(await User.find({ role: 'student' })); });
app.put('/api/admin/approve/:id', async (req, res) => { await User.findByIdAndUpdate(req.params.id, { isApproved: true }); res.json({ message: "Approved" }); });
app.delete('/api/admin/student/:id', async (req, res) => { await User.findByIdAndDelete(req.params.id); res.json({ message: "Deleted" }); });

app.post('/api/admin/content', upload.single('file'), async (req, res) => {
    try {
        const { grade, type, title, url, month } = req.body;
        let fileUrl = url; if(req.file) fileUrl = `/uploads/${req.file.filename}`;
        await new Content({ grade, type, title, url: fileUrl, month: month || '' }).save();
        res.json({ message: "Content Added" });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});
app.get('/api/content/:grade', async (req, res) => { res.json(await Content.find({ grade: req.params.grade })); });
app.delete('/api/admin/content/:id', async (req, res) => { try { await Content.findByIdAndDelete(req.params.id); res.json({ message: "Deleted" }); } catch (error) { res.status(500).json({ message: "Error" }); } });

app.post('/api/admin/timetable', async (req, res) => { await new Timetable(req.body).save(); res.json({ message: "Timetable Added" }); });
app.get('/api/timetable/:grade', async (req, res) => { res.json(await Timetable.find({ grade: req.params.grade })); });
app.post('/api/admin/mcq', async (req, res) => { await new MCQ(req.body).save(); res.json({ message: "MCQ Added" }); });
app.get('/api/mcq/:grade', async (req, res) => { res.json(await MCQ.find({ grade: req.params.grade })); });
app.post('/api/chat', async (req, res) => { await new Chat(req.body).save(); res.json({ message: "Msg Sent" }); });
app.get('/api/chat/:grade', async (req, res) => { res.json(await Chat.find({ grade: req.params.grade }).sort({ createdAt: 1 })); });
app.post('/api/marks', async (req, res) => { await new Mark(req.body).save(); res.json({ message: "Marks Saved" }); });
app.get('/api/marks/:studentId', async (req, res) => { res.json(await Mark.find({ studentId: req.params.studentId }).sort({ createdAt: -1 })); });
app.get('/api/admin/marks', async (req, res) => { res.json(await Mark.find().sort({ createdAt: -1 })); });
app.get('/api/leaderboard/:grade', async (req, res) => { try { const marks = await Mark.find({ grade: req.params.grade }); const studentMap = {}; marks.forEach(m => { if(!studentMap[m.studentId]) studentMap[m.studentId] = { name: m.name, studentId: m.studentId, totalScore: 0, count: 0 }; studentMap[m.studentId].totalScore += m.percentage; studentMap[m.studentId].count++; }); res.json(Object.values(studentMap).map(s => ({ ...s, avg: Math.round(s.totalScore / s.count) })).sort((a,b) => b.avg - a.avg)); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.post('/api/certificate', async (req, res) => { const cert = new Certificate(req.body); await cert.save(); res.json({ message: "Certificate Issued", cert }); });
app.get('/api/certificate/:studentId', async (req, res) => { res.json(await Certificate.find({ studentId: req.params.studentId })); });
app.post('/api/parent/login', async (req, res) => { try { const { studentId } = req.body; const student = await User.findOne({ studentId }); if(!student) return res.status(400).json({ message: "Not found" }); const marks = await Mark.find({ studentId }).sort({ createdAt: -1 }); const certificates = await Certificate.find({ studentId }); res.json({ student, marks, certificates }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/notifications/:grade', async (req, res) => { res.json(await Notification.find({ grade: req.params.grade }).sort({ createdAt: -1 }).limit(20)); });
app.get('/api/admin/stats', async (req, res) => { try { const totalUsers = await User.countDocuments({ role: 'student' }); const approvedUsers = await User.countDocuments({ role: 'student', isApproved: true }); const totalContent = await Content.countDocuments(); const totalMCQ = await MCQ.countDocuments(); const totalMarks = await Mark.countDocuments(); const dbStats = await mongoose.connection.db.stats(); const storageUsedMB = (dbStats.dataSize / (1024 * 1024)).toFixed(2); res.json({ totalUsers, approvedUsers, totalContent, totalMCQ, totalMarks, storageUsedMB, storageLimitMB: 512 }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.post('/api/payment', upload.single('slip'), async (req, res) => { try { const { studentId, name, grade, month, amount, reference, note } = req.body; let slipUrl = ''; if(req.file) slipUrl = `/uploads/${req.file.filename}`; await new Payment({ studentId, name, grade, month, amount: Number(amount) || 0, slipUrl, reference, note }).save(); res.json({ message: "Payment Submitted!" }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/payments/:studentId', async (req, res) => { res.json(await Payment.find({ studentId: req.params.studentId }).sort({ createdAt: -1 })); });
app.get('/api/admin/payments', async (req, res) => { res.json(await Payment.find().sort({ createdAt: -1 })); });
app.put('/api/admin/payment/approve/:id', async (req, res) => { try { const payment = await Payment.findById(req.params.id); payment.status = 'approved'; await payment.save(); const user = await User.findOne({ studentId: payment.studentId }); if(user && !user.paidMonths.includes(payment.month)) { user.paidMonths.push(payment.month); user.isApproved = true; await user.save(); } res.json({ message: "Approved!" }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.put('/api/admin/payment/reject/:id', async (req, res) => { await Payment.findByIdAndUpdate(req.params.id, { status: 'rejected' }); res.json({ message: "Rejected" }); });
app.get('/api/home-stats', async (req, res) => { try { const totalStudents = await User.countDocuments({ role: 'student' }); const approvedStudents = await User.countDocuments({ role: 'student', isApproved: true }); const totalPDFs = await Content.countDocuments({ type: { $in: ['free_pdf', 'paid_pdf'] } }); const totalNotes = await Content.countDocuments({ type: { $in: ['free_note', 'paid_note'] } }); res.json({ totalStudents, approvedStudents, totalPDFs, totalNotes }); } catch (error) { res.status(500).json({ message: "Error" }); } });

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

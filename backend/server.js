const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
require('dotenv').config();

const User = require('./models/User');
const Content = require('./models/Content');
const Timetable = require('./models/Timetable');
const MCQ = require('./models/MCQ');
const Chat = require('./models/Chat');
const Mark = require('./models/Mark');
const Certificate = require('./models/Certificate');
const Notification = require('./models/Notification');

const app = express();
app.use(express.json());
app.use(cors());

// ===== Uploads Folder =====
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });
app.use('/uploads', express.static(uploadDir));

// ===== MongoDB Connect =====
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ MongoDB Connected"))
    .catch(err => console.log("❌ DB Error: ", err));

// 1. Register
app.post('/api/register', async (req, res) => {
    try {
        const { name, grade, school, contact, password, examYear } = req.body;
        if (!/^\d{10}$/.test(contact)) return res.status(400).json({ message: "දුරකථන අංකය ඉලක්කම් 10ක් විය යුතුයි!" });
        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,}$/;
        if (!passwordRegex.test(password)) return res.status(400).json({ message: "Password අකුරු 8ක්, ඉලක්කම් සහ @ # $ symbol එකක් තියෙන්න ඕනේ!" });
        const existingUser = await User.findOne({ contact });
        if(existingUser) return res.status(400).json({ message: "මේ අංකය දැනටමත් ලියාපදිංචි වෙලා!" });
        const hashedPassword = await bcrypt.hash(password, 10);
        const studentId = `STU${grade}-${Math.floor(1000 + Math.random() * 9000)}`;
        const newUser = new User({ studentId, name, grade, school, contact, password: hashedPassword, examYear: examYear || 'O/L ' + new Date().getFullYear() });
        await newUser.save();
        res.status(201).json({ message: "Registered Successfully!", studentId, user: newUser });
    } catch (error) { res.status(500).json({ message: "Server Error" }); }
});

// 2. Login
app.post('/api/login', async (req, res) => {
    try {
        const { contact, password, isAdmin } = req.body;
        if(isAdmin) {
            if(password === 'avishka123') return res.json({ user: { role: 'admin', name: 'Teacher' } });
            return res.status(400).json({ message: "Wrong Admin Password" });
        }
        const user = await User.findOne({ contact });
        if(!user) return res.status(400).json({ message: "User not found" });
        const validPass = await bcrypt.compare(password, user.password);
        if(!validPass) return res.status(400).json({ message: "Wrong password" });
        res.json({ user });
    } catch (error) { res.status(500).json({ message: "Server Error" }); }
});

// 3. Profile Update + Student Status Refresh
app.put('/api/student/profile/:id', async (req, res) => {
    try { const updated = await User.findByIdAndUpdate(req.params.id, req.body, { new: true }); res.json({ message: "Profile Updated", user: updated }); }
    catch (error) { res.status(500).json({ message: "Error updating profile" }); }
});
app.get('/api/student/:id', async (req, res) => {
    try { const user = await User.findById(req.params.id); if(!user) return res.status(404).json({ message: "User not found" }); res.json(user); }
    catch (error) { res.status(500).json({ message: "Server Error" }); }
});

// 4. Admin: Students
app.get('/api/admin/students', async (req, res) => { res.json(await User.find({ role: 'student' })); });
app.put('/api/admin/approve/:id', async (req, res) => { await User.findByIdAndUpdate(req.params.id, { isApproved: true }); res.json({ message: "Approved" }); });
app.delete('/api/admin/student/:id', async (req, res) => { await User.findByIdAndDelete(req.params.id); res.json({ message: "Deleted" }); });

// 5. Admin: Content (Add + Delete)
app.post('/api/admin/content', upload.single('file'), async (req, res) => {
    try {
        const { grade, type, title, url } = req.body;
        let fileUrl = url;
        if(req.file) fileUrl = `/uploads/${req.file.filename}`;
        await new Content({ grade, type, title, url: fileUrl }).save();

        let notifType = 'general', tab = 'pdfTab';
        if(type === 'free_pdf' || type === 'paid_pdf') { notifType = 'pdf'; tab = 'pdfTab'; }
        if(type === 'free_note' || type === 'paid_note') { notifType = 'note'; tab = 'shortNoteTab'; }
        if(type === 'live' || type === 'free_live' || type === 'paid_live') { notifType = 'live'; tab = 'liveClassTab'; }
        await new Notification({ grade, title: `New ${notifType.toUpperCase()}: ${title}`, message: `Grade ${grade} සඳහා අලුත් ${notifType} එකතු කර ඇත.`, type: notifType, tab: tab }).save();

        res.json({ message: "Content Added" });
    } catch (error) { res.status(500).json({ message: "Error adding content" }); }
});
app.get('/api/content/:grade', async (req, res) => { res.json(await Content.find({ grade: req.params.grade })); });
app.delete('/api/admin/content/:id', async (req, res) => {
    try {
        const content = await Content.findById(req.params.id);
        if(content && content.url.startsWith('/uploads/')) {
            const filePath = path.join(__dirname, content.url);
            if(fs.existsSync(filePath)) fs.unlinkSync(filePath); // File එකත් Delete කරනවා
        }
        await Content.findByIdAndDelete(req.params.id);
        res.json({ message: "Content Deleted" });
    } catch (error) { res.status(500).json({ message: "Error deleting content" }); }
});

// 6. Admin: Timetable
app.post('/api/admin/timetable', async (req, res) => { await new Timetable(req.body).save(); res.json({ message: "Timetable Added" }); });
app.get('/api/timetable/:grade', async (req, res) => { res.json(await Timetable.find({ grade: req.params.grade })); });
app.delete('/api/admin/timetable/:id', async (req, res) => { await Timetable.findByIdAndDelete(req.params.id); res.json({ message: "Timetable Deleted" }); });

// 7. Admin: MCQ
app.post('/api/admin/mcq', async (req, res) => { 
    try {
        await new MCQ(req.body).save();
        await new Notification({ grade: req.body.grade, title: `New MCQ Added`, message: `Grade ${req.body.grade} සඳහා අලුත් MCQ ප්‍රශ්නයක් එකතු කර ඇත.`, type: 'mcq', tab: 'mcqTab' }).save();
        res.json({ message: "MCQ Added" }); 
    } catch (error) { res.status(500).json({ message: "Error" }); }
});
app.get('/api/mcq/:grade', async (req, res) => { res.json(await MCQ.find({ grade: req.params.grade })); });

// 8. Chat
app.post('/api/chat', async (req, res) => { await new Chat(req.body).save(); res.json({ message: "Msg Sent" }); });
app.get('/api/chat/:grade', async (req, res) => { res.json(await Chat.find({ grade: req.params.grade }).sort({ createdAt: 1 })); });

// 9. Marks
app.post('/api/marks', async (req, res) => { await new Mark(req.body).save(); res.json({ message: "Marks Saved" }); });
app.get('/api/marks/:studentId', async (req, res) => { res.json(await Mark.find({ studentId: req.params.studentId }).sort({ createdAt: -1 })); });
app.get('/api/admin/marks', async (req, res) => { res.json(await Mark.find().sort({ createdAt: -1 })); });

// 10. Leaderboard
app.get('/api/leaderboard/:grade', async (req, res) => {
    try {
        const marks = await Mark.find({ grade: req.params.grade });
        const studentMap = {};
        marks.forEach(m => {
            if(!studentMap[m.studentId]) studentMap[m.studentId] = { name: m.name, studentId: m.studentId, totalScore: 0, count: 0 };
            studentMap[m.studentId].totalScore += m.percentage;
            studentMap[m.studentId].count++;
        });
        const leaderboard = Object.values(studentMap).map(s => ({ ...s, avg: Math.round(s.totalScore / s.count) })).sort((a,b) => b.avg - a.avg);
        res.json(leaderboard);
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

// 11. Certificate
app.post('/api/certificate', async (req, res) => { try { const cert = new Certificate(req.body); await cert.save(); res.json({ message: "Certificate Issued", cert }); } catch (error) { res.status(500).json({ message: "Error" }); } });
app.get('/api/certificate/:studentId', async (req, res) => { res.json(await Certificate.find({ studentId: req.params.studentId })); });

// 12. Parent Login
app.post('/api/parent/login', async (req, res) => {
    try {
        const { studentId } = req.body;
        const student = await User.findOne({ studentId });
        if(!student) return res.status(400).json({ message: "Student not found" });
        const marks = await Mark.find({ studentId }).sort({ createdAt: -1 });
        const certificates = await Certificate.find({ studentId });
        res.json({ student, marks, certificates });
    } catch (error) { res.status(500).json({ message: "Server Error" }); }
});

// 13. Notifications
app.get('/api/notifications/:grade', async (req, res) => {
    try { const notifs = await Notification.find({ grade: req.params.grade }).sort({ createdAt: -1 }).limit(20); res.json(notifs); }
    catch (error) { res.status(500).json({ message: "Error fetching notifications" }); }
});

// 14. Admin: DB Stats
app.get('/api/admin/stats', async (req, res) => {
    try {
        const totalUsers = await User.countDocuments({ role: 'student' });
        const totalContent = await Content.countDocuments();
        const totalMCQ = await MCQ.countDocuments();
        const totalTimetable = await Timetable.countDocuments();
        const totalMarks = await Mark.countDocuments();
        const totalCertificates = await Certificate.countDocuments();
        
        // Database Storage Size
        const dbStats = await mongoose.connection.db.stats();
        const storageUsedMB = (dbStats.dataSize / (1024 * 1024)).toFixed(2); // MB වලින්
        const storageLimitMB = 512; // Free Tier Limit
        
        res.json({ 
            totalUsers, totalContent, totalMCQ, totalTimetable, totalMarks, totalCertificates,
            storageUsedMB, storageLimitMB
        });
    } catch (error) { res.status(500).json({ message: "Error fetching stats" }); }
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
app.use(express.static(frontendPath));
app.get('*', (req, res) => res.sendFile(path.join(frontendPath, 'index.html')));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

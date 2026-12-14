const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config();

const User = require('./models/User');
const Content = require('./models/Content');
const Timetable = require('./models/Timetable');
const MCQ = require('./models/MCQ');
const Chat = require('./models/Chat');
const Mark = require('./models/Mark');

const app = express();
app.use(express.json());
app.use(cors());

mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ MongoDB Connected"))
    .catch(err => console.log("❌ DB Error: ", err));

// 1. Register
app.post('/api/register', async (req, res) => {
    try {
        const { name, grade, school, contact, password } = req.body;
        if (!/^\d{10}$/.test(contact)) return res.status(400).json({ message: "දුරකථන අංකය ඉලක්කම් 10ක් විය යුතුයි!" });
        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,}$/;
        if (!passwordRegex.test(password)) return res.status(400).json({ message: "Password අකුරු 8ක්, ඉලක්කම් සහ @ # $ symbol එකක් තියෙන්න ඕනේ!" });

        const existingUser = await User.findOne({ contact });
        if(existingUser) return res.status(400).json({ message: "මේ අංකය දැනටමත් ලියාපදිංචි වෙලා!" });

        const hashedPassword = await bcrypt.hash(password, 10);
        const studentId = `STU${grade}-${Math.floor(1000 + Math.random() * 9000)}`;
        const newUser = new User({ studentId, name, grade, school, contact, password: hashedPassword });
        await newUser.save();
        res.status(201).json({ message: "Registered Successfully!", studentId, user: { studentId, name, grade, school, contact, isApproved: false, role: 'student' } });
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

// 3. Admin: Students
app.get('/api/admin/students', async (req, res) => { res.json(await User.find({ role: 'student' })); });
app.put('/api/admin/approve/:id', async (req, res) => { await User.findByIdAndUpdate(req.params.id, { isApproved: true }); res.json({ message: "Approved" }); });
app.delete('/api/admin/student/:id', async (req, res) => { await User.findByIdAndDelete(req.params.id); res.json({ message: "Deleted" }); });

// 4. Admin: Content
app.post('/api/admin/content', async (req, res) => { await new Content(req.body).save(); res.json({ message: "Content Added" }); });
app.get('/api/content/:grade', async (req, res) => { res.json(await Content.find({ grade: req.params.grade })); });

// 5. Admin: Timetable
app.post('/api/admin/timetable', async (req, res) => { await new Timetable(req.body).save(); res.json({ message: "Timetable Added" }); });
app.get('/api/timetable/:grade', async (req, res) => { res.json(await Timetable.find({ grade: req.params.grade })); });

// 6. Admin: MCQ
app.post('/api/admin/mcq', async (req, res) => { await new MCQ(req.body).save(); res.json({ message: "MCQ Added" }); });
app.get('/api/mcq/:grade', async (req, res) => { res.json(await MCQ.find({ grade: req.params.grade })); });

// 7. Chat
app.post('/api/chat', async (req, res) => { await new Chat(req.body).save(); res.json({ message: "Msg Sent" }); });
app.get('/api/chat/:grade', async (req, res) => { res.json(await Chat.find({ grade: req.params.grade }).sort({ createdAt: 1 })); });

// 8. MCQ Marks (Save + Get)
app.post('/api/marks', async (req, res) => {
    try {
        await new Mark(req.body).save();
        res.json({ message: "Marks Saved" });
    } catch (error) { res.status(500).json({ message: "Error saving marks" }); }
});
app.get('/api/marks/:studentId', async (req, res) => {
    try {
        res.json(await Mark.find({ studentId: req.params.studentId }).sort({ createdAt: -1 }));
    } catch (error) { res.status(500).json({ message: "Error fetching marks" }); }
});
app.get('/api/admin/marks', async (req, res) => {
    try {
        res.json(await Mark.find().sort({ createdAt: -1 }));
    } catch (error) { res.status(500).json({ message: "Error fetching marks" }); }
});

// ===== Frontend Routes =====
const frontendPath = path.join(__dirname, '../frontend');
app.get('/', (req, res) => res.sendFile(path.join(frontendPath, 'index.html')));
app.get('/register', (req, res) => res.sendFile(path.join(frontendPath, 'register.html')));
app.get('/login', (req, res) => res.sendFile(path.join(frontendPath, 'login.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(frontendPath, 'admin-login.html')));
app.get('/admin-dashboard', (req, res) => res.sendFile(path.join(frontendPath, 'admin-dashboard.html')));
app.get('/student-dashboard', (req, res) => res.sendFile(path.join(frontendPath, 'student-dashboard.html')));
app.use(express.static(frontendPath));
app.get('*', (req, res) => res.sendFile(path.join(frontendPath, 'index.html')));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

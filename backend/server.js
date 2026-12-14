const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config();

const User = require('./models/User');
const Content = require('./models/Content');

const app = express();
app.use(express.json());
app.use(cors());

mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ MongoDB Connected"))
    .catch(err => console.log("❌ DB Error: ", err));

// 1. Register (Phone 10 digits + Password 8+ with letters, numbers, symbols)
app.post('/api/register', async (req, res) => {
    try {
        const { name, grade, school, contact, password } = req.body;
        
        // Phone number 10 digits check
        if (!/^\d{10}$/.test(contact)) {
            return res.status(400).json({ message: "දුරකථන අංකය ඉලක්කම් 10ක් විය යුතුයි!" });
        }

        // Password check: අඩුම තරමේ අකුරු 8ක්, අකුරු, ඉලක්කම් සහ symbol එකක් තියෙන්න ඕනේ
        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,}$/;
        if (!passwordRegex.test(password)) {
            return res.status(400).json({ 
                message: "Password එක අඩුම තරමේ අකුරු 8ක් විය යුතු අතර අකුරු, ඉලක්කම් සහ @ # $ වගේ symbol එකක් තියෙන්න ඕනේ!" 
            });
        }

        const existingUser = await User.findOne({ contact });
        if(existingUser) return res.status(400).json({ message: "මේ අංකය දැනටමත් ලියාපදිංචි වෙලා!" });

        const hashedPassword = await bcrypt.hash(password, 10);
        const studentId = `STU${grade}-${Math.floor(1000 + Math.random() * 9000)}`;

        const newUser = new User({ studentId, name, grade, school, contact, password: hashedPassword });
        await newUser.save();
        
        res.status(201).json({ 
            message: "Registered Successfully!", 
            studentId,
            user: { studentId, name, grade, school, contact, isApproved: false, role: 'student' }
        });
    } catch (error) {
        res.status(500).json({ message: "Server Error" });
    }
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
    } catch (error) {
        res.status(500).json({ message: "Server Error" });
    }
});

// 3. Admin: Students
app.get('/api/admin/students', async (req, res) => {
    const students = await User.find({ role: 'student' });
    res.json(students);
});

// 4. Admin: Approve
app.put('/api/admin/approve/:id', async (req, res) => {
    await User.findByIdAndUpdate(req.params.id, { isApproved: true });
    res.json({ message: "Approved" });
});

// 5. Admin: Add Content
app.post('/api/admin/content', async (req, res) => {
    const newContent = new Content(req.body);
    await newContent.save();
    res.json({ message: "Content Added" });
});

// 6. Content by Grade
app.get('/api/content/:grade', async (req, res) => {
    const contents = await Content.find({ grade: req.params.grade });
    res.json(contents);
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

app.get('*', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

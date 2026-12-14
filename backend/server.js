const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path'); // <-- අලුතින් එකතු කළා
require('dotenv').config();

const User = require('./models/User');
const Content = require('./models/Content');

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
        const existingUser = await User.findOne({ contact });
        if(existingUser) return res.status(400).json({ message: "Contact already exists!" });

        const hashedPassword = await bcrypt.hash(password, 10);
        const studentId = `STU${grade}-${Math.floor(1000 + Math.random() * 9000)}`;

        const newUser = new User({ studentId, name, grade, school, contact, password: hashedPassword });
        await newUser.save();
        res.status(201).json({ message: "Registered Successfully!", studentId });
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

// ===== අලුතින් එකතු කළ Frontend Serve කරන කොටස =====
app.use(express.static(path.join(__dirname, '../frontend')));

// ඕනෑම අනිත් route එකකට ගියාම index.html එක පෙන්නන්න
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});
// =================================================

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));

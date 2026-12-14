const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    studentId: { type: String, unique: true },
    name: { type: String, required: true },
    firstName: { type: String, default: '' },
    lastName: { type: String, default: '' },
    grade: { type: String, required: true },
    school: { type: String, required: true },
    contact: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: 'student' },
    isApproved: { type: Boolean, default: false },
    
    // අලුත් Profile Fields
    birthday: { type: String, default: '' },
    gender: { type: String, default: 'Male' },
    whatsapp: { type: String, default: '' },
    district: { type: String, default: '' },
    address: { type: String, default: '' },
    guardianName: { type: String, default: '' },
    guardianPhone: { type: String, default: '' },
    medium: { type: String, default: 'Sinhala' },
    examYear: { type: String, default: '' }, // O/L Exam Year
    institute: { type: String, default: '' },
    profilePic: { type: String, default: 'https://i.ibb.co/xS7mpZbc/IMG-20261211-WA0023.jpg' }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);

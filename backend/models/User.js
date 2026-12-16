const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    studentId: { type: String, unique: true },
    name: { type: String, required: true },
    firstName: { type: String, default: '' },
    lastName: { type: String, default: '' },
    grade: { type: String, required: true, immutable: true }, // Grade වෙනස් කරන්න බෑ!
    school: { type: String, required: true },
    contact: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: 'student' },
    isApproved: { type: Boolean, default: false },
    profilePic: { type: String, default: '' }, // Photo URL
    useInitialAvatar: { type: Boolean, default: false }, // Photo නැත්නම් First Name මුල් අකුර
    birthday: { type: String, default: '' },
    gender: { type: String, default: 'Male' },
    whatsapp: { type: String, default: '' },
    district: { type: String, default: '' },
    address: { type: String, default: '' },
    guardianName: { type: String, default: '' },
    guardianPhone: { type: String, default: '' },
    medium: { type: String, default: 'Sinhala' },
    examYear: { type: String, default: '2027', immutable: true }, // 2027, 2028, 2029 - වෙනස් කරන්න බෑ!
    institute: { type: String, default: '' },
    paidMonths: [{ type: String }] // Unlock කරපු මාස: ['2026-01', '2026-02']
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);

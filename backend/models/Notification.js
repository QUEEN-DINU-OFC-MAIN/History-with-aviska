const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    grade: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, required: true }, // pdf, note, live, mcq, general
    tab: { type: String, required: true },  // pdfTab, shortNoteTab, liveClassTab, mcqTab
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Notification', notificationSchema);

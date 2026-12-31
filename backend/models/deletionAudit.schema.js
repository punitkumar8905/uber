const mongoose = require('mongoose')

module.exports = new mongoose.Schema({
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    recordType: { type: String, enum: ['Ride', 'User', 'Captain'], required: true },
    recordId: { type: mongoose.Schema.Types.ObjectId, required: true },
    action: { type: String, enum: ['delete'], required: true },
    reason: { type: String, required: true, maxlength: 500 },
    timestamp: { type: Date, required: true }
}, { _id: false })

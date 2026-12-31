const mongoose = require('mongoose')

module.exports = mongoose.model('AdminAudit', new mongoose.Schema({
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    action: { type: String, required: true },
    targetModel: { type: String, required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: String,
    metadata: mongoose.Schema.Types.Mixed
}, { timestamps: true }))

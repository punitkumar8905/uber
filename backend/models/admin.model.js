const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')

const adminSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'superadmin'], default: 'admin' },
    permissions: {
        deleteRecords: { type: Boolean, default: false }
    },
    active: { type: Boolean, default: true },
    passwordChangedAt: { type: Date },
    tokenVersion: { type: Number, default: 0 }
}, { timestamps: true })

adminSchema.methods.generateAuthToken = function () {
    return jwt.sign(
        { _id: this._id, role: 'admin', tokenVersion: this.tokenVersion },
        process.env.JWT_SECRET,
        { expiresIn: '8h' }
    )
}

adminSchema.methods.comparePassword = function (password) {
    return bcrypt.compare(password, this.password)
}

adminSchema.statics.hashPassword = function (password) {
    return bcrypt.hash(password, 10)
}

module.exports = mongoose.model('Admin', adminSchema)

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const deletionAuditSchema = require('./deletionAudit.schema')

const userSchema = new mongoose.Schema({
    fullname: {
        firstname: {
            type: String,
            required: true,
            minlength: [3, 'first name must be at least 3 characters long'],
        },
        lastname: {
            type: String,
            minlength: [3, 'last name must be at least 3 characters long'],
        },
    },
    email: {
        type: String,
        required: true,
        unique: true,
        minlength: [5, 'Email must be at least 5 characters long'],
    },
    password: {
        type: String,
        required: true,
        select: false,
    },
    socketId: {
        type: String,
    },
    accountStatus: {
        type: String,
        enum: ['active', 'blocked'],
        default: 'active',
    },
    statusReason: String,
    statusChangedAt: Date,
    statusChangedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin'
    },
    deletedAt: Date,
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', select: false },
    deletionAudit: { type: deletionAuditSchema, select: false },
    activityLockToken: { type: String, select: false },
    activityLockExpiresAt: { type: Date, select: false },
});


userSchema.methods.generateAuthToken = function () {
    const token = jwt.sign({ _id: this._id}, process.env.JWT_SECRET, { expiresIn: '24h' })
    return token;
};

userSchema.methods.comparePassword = async function (password) {
    return await bcrypt.compare(password,this.password);
};

userSchema.statics.hashPassword = async function (password) {
    return await bcrypt.hash(password, 10);   
}

userSchema.index({ accountStatus: 1, createdAt: -1 })
userSchema.index({ deletedAt: 1 })

const userModel = mongoose.model('user', userSchema);

module.exports = userModel;
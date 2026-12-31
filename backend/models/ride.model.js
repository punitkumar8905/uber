const mongoose = require('mongoose')
const deletionAuditSchema = require('./deletionAudit.schema')

const rideSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true
    },
    captain: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Captain'
    },
    pickup: {
        type: String,
        required: true
    },
    destination: {
        type: String,
        required: true
    },
    fare: {
        type: Number,
        required: true
    },
    vehicleType: {
        type: String,
        enum: ['car', 'moto', 'auto'],
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'accepted', 'ongoing', 'completed', 'cancelled'],
        default: 'pending'
    },
    otp: {
        type: String,
        select: false,
        required: true
    },
    paymentID: {
        type: String    
    },
    orderID: {
        type: String
    },
    signature: {
        type: String
    },
    acceptedAt: Date,
    startedAt: Date,
    completedAt: Date,
    cancelledAt: Date,
    cancellationReason: String,
    deletedAt: Date,
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', select: false },
    deletionAudit: { type: deletionAuditSchema, select: false },

}, { timestamps: true })

rideSchema.index({ status: 1, createdAt: -1 })
rideSchema.index({ captain: 1, createdAt: -1 })
rideSchema.index({ user: 1, createdAt: -1 })
rideSchema.index({ cancelledAt: -1 })
rideSchema.index({ deletedAt: 1 })

module.exports = mongoose.model('ride', rideSchema)

const crypto = require('crypto')
const rideModel = require('../models/ride.model')
const mapService = require('./map.service')
const captainModel = require('../models/captain.model')
const { sendMessageToSocketId, emitAdminUpdate } = require('../socket')
const userModel = require('../models/user.model')
const { acquireAccountLock, releaseAccountLock } = require('./accountLock.service')

// Frontend vehicle ids differ from the captain schema (`moto` vs `motorcycle`).
const captainVehicleType = {
    car: 'car',
    moto: 'motorcycle',
    auto: 'auto'
}

function getOtp(num){
    function generateOtp(num){
        const otp = crypto.randomInt(Math.pow(10, num - 1 ), Math.pow(10, num)).toString()
        return otp;
    }
    return generateOtp(num);
}

function fareFromKm(km) {
    const distance = Math.max(Number(km) || 1, 1)
    return {
        car: Math.round(50 + distance * 15),
        moto: Math.round(20 + distance * 8),
        auto: Math.round(30 + distance * 10)
    }
}

module.exports.getFare = async (pickup, destination) => {
    const distance = await mapService.getDistanceKm(pickup, destination)
    return fareFromKm(distance)
}

module.exports.createRide = async ({ user, pickup, destination, vehicleType }) => {
    const fares = await module.exports.getFare(pickup, destination)
    const fare = fares[vehicleType]
    if (!fare) {
        const error = new Error('Invalid vehicle type')
        error.status = 400
        throw error
    }

    const lockToken = await acquireAccountLock(userModel, user._id, { accountStatus: { $ne: 'blocked' } })
    if (!lockToken) {
        const currentUser = await userModel.findById(user._id)
        const error = new Error(currentUser?.deletedAt ? 'User account has been deleted' : 'User account is unavailable or busy')
        error.status = currentUser?.deletedAt ? 403 : 409
        throw error
    }

    let ride
    try {
        ride = await rideModel.create({
            user: user._id,
            pickup,
            destination,
            fare,
            vehicleType,
            otp: getOtp(4),
            status: 'pending'
        })
    } finally {
        await releaseAccountLock(userModel, user._id, lockToken)
    }

    const populated = await rideModel.findById(ride._id).populate('user')
    const payload = populated.toObject()
    delete payload.otp

    const captains = await captainModel.find({
        deletedAt: { $exists: false },
        socketId: { $exists: true, $nin: [ null, '' ] },
        'vehicle.vehicleType': captainVehicleType[vehicleType]
    })

    captains.forEach((captain) => {
        sendMessageToSocketId(captain.socketId, {
            event: 'new-ride',
            data: payload
        })
    })
    emitAdminUpdate('admin:ride-updated', { id: ride._id, status: 'pending' })

    return populated
}

module.exports.confirmRide = async ({ rideId, captain }) => {
    const lockToken = await acquireAccountLock(captainModel, captain._id)
    if (!lockToken) {
        const currentCaptain = await captainModel.findById(captain._id)
        const error = new Error(currentCaptain?.deletedAt ? 'Captain account has been deleted' : 'Captain account is unavailable or busy')
        error.status = currentCaptain?.deletedAt ? 401 : 409
        throw error
    }
    let ride
    try {
        ride = await rideModel.findOneAndUpdate(
            { _id: rideId, status: 'pending', deletedAt: { $exists: false } },
            { $set: { status: 'accepted', captain: captain._id, acceptedAt: new Date() } },
            { returnDocument: 'after' }
        )
    } finally {
        await releaseAccountLock(captainModel, captain._id, lockToken)
    }
    if (ride) {
        ride = await rideModel.findById(ride._id).select('+otp').populate('user').populate('captain')
    }
    if (!ride) {
        const exists = await rideModel.exists({ _id: rideId })
        const error = new Error(exists ? 'Ride is no longer available' : 'Ride not found')
        error.status = exists ? 400 : 404
        throw error
    }
    const rideData = ride.toObject()
    if (rideData.user?.socketId) {
        sendMessageToSocketId(rideData.user.socketId, {
            event: 'ride-confirmed',
            data: rideData
        })
    }
    delete rideData.otp
    emitAdminUpdate('admin:ride-updated', { id: rideData._id, status: 'accepted' })
    return rideData
}

module.exports.startRide = async ({ rideId, otp, captain }) => {
    const ride = await rideModel.findById(rideId).select('+otp').populate('user').populate('captain')
    if (!ride) {
        const error = new Error('Ride not found')
        error.status = 404
        throw error
    }
    if (String(ride.captain?._id) !== String(captain._id)) {
        const error = new Error('Captain is not assigned to this ride')
        error.status = 401
        throw error
    }
    if (ride.status !== 'accepted') {
        const error = new Error('Ride is not ready to start')
        error.status = 400
        throw error
    }
    if (ride.otp !== String(otp)) {
        const error = new Error('Invalid OTP')
        error.status = 400
        throw error
    }

    ride.status = 'ongoing'
    ride.startedAt = new Date()
    await ride.save()

    const rideData = ride.toObject()
    delete rideData.otp
    emitAdminUpdate('admin:ride-updated', { id: rideData._id, status: 'ongoing' })
    if (ride.user?.socketId) {
        sendMessageToSocketId(ride.user.socketId, {
            event: 'ride-started',
            data: rideData
        })
    }
    return rideData
}

module.exports.endRide = async ({ rideId, captain }) => {
    const ride = await rideModel.findById(rideId).populate('user').populate('captain')
    if (!ride) {
        const error = new Error('Ride not found')
        error.status = 404
        throw error
    }
    if (String(ride.captain?._id) !== String(captain._id)) {
        const error = new Error('Captain is not assigned to this ride')
        error.status = 401
        throw error
    }
    if (ride.status !== 'ongoing') {
        const error = new Error('Ride is not in progress')
        error.status = 400
        throw error
    }

    ride.status = 'completed'
    ride.completedAt = new Date()
    await ride.save()

    if (ride.user?.socketId) {
        sendMessageToSocketId(ride.user.socketId, {
            event: 'ride-ended',
            data: ride
        })
    }
    emitAdminUpdate('admin:ride-updated', { id: ride._id, status: 'completed' })
    return ride
}

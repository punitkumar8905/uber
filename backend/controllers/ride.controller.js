const { validationResult } = require('express-validator')
const rideService = require('../services/ride.service')

function sendError(res, error) {
    return res.status(error.status || 500).json({ message: error.message || 'Ride request failed' })
}

module.exports.getFare = async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
    }

    try {
        const fare = await rideService.getFare(req.query.pickup, req.query.destination)
        return res.status(200).json(fare)
    } catch (error) {
        return sendError(res, error)
    }
}

module.exports.createRide = async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
    }

    try {
        const ride = await rideService.createRide({
            user: req.user,
            pickup: req.body.pickup,
            destination: req.body.destination,
            vehicleType: req.body.vehicleType
        })
        return res.status(201).json(ride)
    } catch (error) {
        return sendError(res, error)
    }
}

module.exports.confirmRide = async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
    }

    try {
        const ride = await rideService.confirmRide({
            rideId: req.body.rideId,
            captain: req.captain
        })
        return res.status(200).json(ride)
    } catch (error) {
        return sendError(res, error)
    }
}

module.exports.startRide = async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
    }

    try {
        const ride = await rideService.startRide({
            rideId: req.query.rideId,
            otp: req.query.otp,
            captain: req.captain
        })
        return res.status(200).json(ride)
    } catch (error) {
        return sendError(res, error)
    }
}

module.exports.endRide = async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
    }

    try {
        const ride = await rideService.endRide({
            rideId: req.body.rideId,
            captain: req.captain
        })
        return res.status(200).json(ride)
    } catch (error) {
        return sendError(res, error)
    }
}

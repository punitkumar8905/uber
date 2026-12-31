const express = require('express')
const router = express.Router()
const { body, query } = require('express-validator')
const rideController = require('../controllers/ride.controller')
const authMiddleware = require('../middlewares/auth.middleware')

router.get('/get-fare',
    authMiddleware.authUser,
    query('pickup').isLength({ min: 3 }).withMessage('pickup is required'),
    query('destination').isLength({ min: 3 }).withMessage('destination is required'),
    rideController.getFare
)

router.post('/create',
    authMiddleware.authUser,
    body('pickup').isLength({ min: 3 }).withMessage('pickup is required'),
    body('destination').isLength({ min: 3 }).withMessage('destination is required'),
    body('vehicleType').isIn([ 'car', 'moto', 'auto' ]).withMessage('vehicle type must be car, moto or auto'),
    rideController.createRide
)

router.post('/confirm',
    authMiddleware.authCaptain,
    body('rideId').isMongoId().withMessage('valid ride id is required'),
    rideController.confirmRide
)

router.get('/start-ride',
    authMiddleware.authCaptain,
    query('rideId').isMongoId().withMessage('valid ride id is required'),
    query('otp').matches(/^\d{4}$/).withMessage('a valid 4-digit OTP is required'),
    rideController.startRide
)

router.post('/end-ride',
    authMiddleware.authCaptain,
    body('rideId').isMongoId().withMessage('valid ride id is required'),
    rideController.endRide
)

module.exports = router

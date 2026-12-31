const express = require('express')
const { body, param, query } = require('express-validator')
const adminController = require('../controllers/admin.controller')
const { authAdmin, requireAdminPermission, protectCookieWrite } = require('../middlewares/admin.middleware')

const router = express.Router()
const mongoId = param('id').isMongoId()

router.post('/auth/login',
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }).isString(),
    adminController.login
)
router.post('/auth/logout', authAdmin, adminController.logout)
router.get('/auth/me', authAdmin, adminController.me)
router.patch('/auth/password', authAdmin,
    body('currentPassword').isLength({ min: 6 }),
    body('newPassword').isLength({ min: 8 }),
    adminController.changePassword
)

router.get('/dashboard/overview', authAdmin, adminController.overview)
router.get('/dashboard/alerts', authAdmin, adminController.alerts)

router.get('/rides', authAdmin, adminController.rides)
router.get('/rides/:id', authAdmin, mongoId, adminController.rideDetail)
router.delete('/rides/:id', authAdmin, requireAdminPermission('deleteRecords'), protectCookieWrite,
    param('id').isMongoId(),
    body('reason').isString().trim().isLength({ min: 3, max: 500 }),
    adminController.deleteRide
)

router.get('/captains/live-locations', authAdmin, adminController.liveLocations)
router.get('/captains', authAdmin, adminController.captains)
router.get('/captains/:id', authAdmin, mongoId, adminController.captainDetail)
router.get('/captains/:id/rides', authAdmin, mongoId, adminController.captainRides)
router.delete('/captains/:id', authAdmin, requireAdminPermission('deleteRecords'), protectCookieWrite,
    param('id').isMongoId(),
    body('reason').isString().trim().isLength({ min: 3, max: 500 }),
    adminController.deleteCaptain
)

router.get('/users', authAdmin, adminController.users)
router.get('/users/:id', authAdmin, mongoId, adminController.userDetail)
router.get('/users/:id/rides', authAdmin, mongoId, adminController.userRides)
router.delete('/users/:id', authAdmin, requireAdminPermission('deleteRecords'), protectCookieWrite,
    param('id').isMongoId(),
    body('reason').isString().trim().isLength({ min: 3, max: 500 }),
    adminController.deleteUser
)
router.patch('/users/:id/status', authAdmin,
    mongoId,
    body('status').isIn(['active', 'blocked']),
    body('reason').isLength({ min: 3 }).trim(),
    adminController.updateUserStatus
)

module.exports = router

const express = require('express')
const router = express.Router()
const mapController = require('../controllers/map.controller')
const authMiddleware = require('../middlewares/auth.middleware')

router.get('/get-suggestions', authMiddleware.authUser, mapController.getSuggestions)

module.exports = router

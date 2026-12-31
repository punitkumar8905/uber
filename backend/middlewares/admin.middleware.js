const jwt = require('jsonwebtoken')
const Admin = require('../models/admin.model')

async function authAdmin(req, res, next) {
    const bearerToken = req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7)
        : null
    const token = bearerToken || req.cookies?.admin_token

    if (!token) return res.status(401).json({ message: 'Unauthorized' })

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        if (decoded.role !== 'admin') return res.status(403).json({ message: 'Forbidden' })

        const admin = await Admin.findById(decoded._id).select('+password')
        if (!admin || !admin.active) return res.status(401).json({ message: 'Unauthorized' })
        if (decoded.tokenVersion !== admin.tokenVersion) return res.status(401).json({ message: 'Session expired' })

        req.admin = admin
        next()
    } catch {
        return res.status(401).json({ message: 'Unauthorized' })
    }
}

function requireAdminPermission(permission) {
    return (req, res, next) => {
        if (req.admin.role === 'superadmin' || req.admin.permissions?.[permission] === true) {
            return next()
        }
        return res.status(403).json({ message: 'You do not have permission to delete records' })
    }
}

function protectCookieWrite(req, res, next) {
    const hasBearer = req.headers.authorization?.startsWith('Bearer ')
    if (hasBearer || !req.cookies?.admin_token) return next()

    const allowedOrigins = (process.env.ADMIN_CORS_ORIGINS || 'http://localhost:5173')
        .split(',').map(origin => origin.trim())
    if (!allowedOrigins.includes(req.get('origin')) || req.get('x-admin-csrf') !== '1') {
        return res.status(403).json({ message: 'CSRF validation failed' })
    }
    return next()
}

module.exports = { authAdmin, requireAdminPermission, protectCookieWrite }

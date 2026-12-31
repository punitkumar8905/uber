const mongoose = require('mongoose')
const { validationResult } = require('express-validator')
const Admin = require('../models/admin.model')
const AdminAudit = require('../models/adminAudit.model')
const User = require('../models/user.model')
const Captain = require('../models/captain.model')
const Ride = require('../models/ride.model')
const { RIDE_STATUS_MAP, normalizeRideStatus } = require('../utils/rideStatus')
const presence = require('../services/presence.service')
const { emitAdminUpdate, disconnectAccountSockets } = require('../socket')
const { acquireAccountLock, releaseAccountLock } = require('../services/accountLock.service')

const timezone = process.env.ADMIN_TIMEZONE || 'Asia/Kolkata'

function sendValidation(req, res) {
    const errors = validationResult(req)
    if (errors.isEmpty()) return false
    res.status(400).json({ message: 'Invalid request', errors: errors.array() })
    return true
}

function fullName(fullname) {
    if (!fullname) return 'Unavailable'
    const name = [fullname.firstname, fullname.lastname].filter(Boolean).join(' ').trim()
    return name || 'Unavailable'
}

function paged(page, limit, total) {
    return { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
}

function httpError(status, message) {
    const error = new Error(message)
    error.status = status
    return error
}

function zoneOffsetMs(date, zone) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(date).reduce((acc, part) => {
        if (part.type !== 'literal') acc[part.type] = Number(part.value)
        return acc
    }, {})
    const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
    return wall - date.getTime()
}

function zonedDayStart(input, zone) {
    const d = input ? new Date(`${input}T12:00:00Z`) : new Date()
    if (Number.isNaN(d.getTime())) throw new Error('Invalid date')
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(d).reduce((acc, part) => {
        if (part.type !== 'literal') acc[part.type] = part.value
        return acc
    }, {})
    if (input) {
        const wall = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day))
        const probe = new Date(wall)
        return new Date(wall - zoneOffsetMs(probe, zone))
    }
    const wall = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day))
    const probe = new Date(wall)
    return new Date(wall - zoneOffsetMs(probe, zone))
}

function periodBounds(req) {
    const preset = req.query.preset || 'today'
    let start
    let end = new Date(zonedDayStart(null, timezone).getTime() + 86400000)
    if (preset === 'today') start = zonedDayStart(null, timezone)
    else if (preset === 'yesterday') {
        end = zonedDayStart(null, timezone)
        start = new Date(end.getTime() - 86400000)
    } else if (preset === '7days') start = new Date(zonedDayStart(null, timezone).getTime() - 6 * 86400000)
    else if (preset === 'custom') {
        if (!req.query.start || !req.query.end) throw new Error('start and end are required')
        start = zonedDayStart(req.query.start, timezone)
        end = new Date(zonedDayStart(req.query.end, timezone).getTime() + 86400000)
    } else throw new Error('Invalid date preset')
    if (end <= start) throw new Error('Invalid date range')
    return { start, end }
}

async function login(req, res) {
    if (sendValidation(req, res)) return
    const attempts = loginAttempts.get(req.ip) || { count: 0, until: 0 }
    if (attempts.until > Date.now()) return res.status(429).json({ message: 'Too many login attempts' })
    const admin = await Admin.findOne({ email: req.body.email }).select('+password')
    if (!admin || !admin.active || !(await admin.comparePassword(req.body.password))) {
        const count = attempts.count + 1
        loginAttempts.set(req.ip, { count, until: count >= 5 ? Date.now() + 15 * 60 * 1000 : 0 })
        return res.status(401).json({ message: 'Invalid email or password' })
    }
    loginAttempts.delete(req.ip)
    const token = admin.generateAuthToken()
    res.cookie('admin_token', token, {
        httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
        maxAge: 8 * 60 * 60 * 1000
    })
    res.json({
        token,
        admin: {
            id: admin._id, name: admin.name, email: admin.email, role: admin.role,
            permissions: admin.permissions || {}
        }
    })
}
const loginAttempts = new Map()

async function logout(req, res) {
    res.clearCookie('admin_token')
    res.json({ message: 'Logged out' })
}

async function me(req, res) {
    res.json({ admin: {
        id: req.admin._id, name: req.admin.name, email: req.admin.email, role: req.admin.role,
        permissions: req.admin.permissions || {}
    } })
}

async function changePassword(req, res) {
    if (sendValidation(req, res)) return
    const admin = await Admin.findById(req.admin._id).select('+password')
    if (!(await admin.comparePassword(req.body.currentPassword))) return res.status(400).json({ message: 'Current password is incorrect' })
    admin.password = await Admin.hashPassword(req.body.newPassword)
    admin.passwordChangedAt = new Date()
    admin.tokenVersion += 1
    await admin.save()
    res.clearCookie('admin_token')
    res.json({ message: 'Password changed. Please log in again.' })
}

function rideResponse(ride) {
    const obj = ride.toObject ? ride.toObject() : ride
    return {
        id: obj._id,
        rider: obj.user ? {
            id: obj.user._id,
            name: obj.user.deletedAt ? 'Deleted user' : fullName(obj.user.fullname),
            email: obj.user.deletedAt ? null : obj.user.email
        } : null,
        captain: obj.captain ? {
            id: obj.captain._id,
            name: obj.captain.deletedAt ? 'Deleted captain' : fullName(obj.captain.fullname),
            vehicle: obj.captain.deletedAt ? null : obj.captain.vehicle
        } : null,
        pickup: obj.pickup || 'Unavailable',
        destination: obj.destination || 'Unavailable',
        fare: typeof obj.fare === 'number' ? obj.fare : null,
        vehicleType: obj.vehicleType || null,
        status: obj.status || null,
        displayStatus: normalizeRideStatus(obj.status),
        createdAt: obj.createdAt || null,
        acceptedAt: obj.acceptedAt || null,
        startedAt: obj.startedAt || null,
        completedAt: obj.completedAt || null,
        cancelledAt: obj.cancelledAt || null,
        cancellationReason: obj.cancellationReason || null,
        deletedAt: obj.deletedAt || null
    }
}

async function overview(req, res) {
    try {
        const { start, end } = periodBounds(req)
        const [periodRides, activeRides, cancelledRides, recentRides, captains] = await Promise.all([
            Ride.countDocuments({ createdAt: { $gte: start, $lt: end } }),
            Ride.countDocuments({ status: { $in: RIDE_STATUS_MAP['In Progress'] }, deletedAt: { $exists: false } }),
            Ride.countDocuments({ status: 'cancelled', cancelledAt: { $exists: true, $gte: start, $lt: end } }),
            Ride.find({ deletedAt: { $exists: false } }).sort({ createdAt: -1 }).limit(8).populate('user', 'fullname email deletedAt').populate('captain', 'fullname vehicle deletedAt'),
            Captain.find({ deletedAt: { $exists: false } })
        ])
        const onlineIds = new Set(presence.getOnlineIds())
        const captainsOnline = captains.filter(c => onlineIds.has(String(c._id))).length
        res.json({
            timezone,
            historicalCountsIncludeArchivedRides: true,
            period: { start, end },
            counts: { periodRides, activeRides, captainsOnline, cancelledRides },
            recentRides: recentRides.map(rideResponse)
        })
    } catch (error) {
        res.status(400).json({ message: error.message })
    }
}

async function alerts(req, res) {
    const thresholdMinutes = Math.max(5, Number(req.query.thresholdMinutes) || 15)
    const cutoff = new Date(Date.now() - thresholdMinutes * 60 * 1000)
    const [waiting, cancelled, activeRides] = await Promise.all([
        Ride.find({ status: 'pending', createdAt: { $lte: cutoff }, deletedAt: { $exists: false } }).sort({ createdAt: 1 }).populate('user', 'fullname').populate('captain', 'fullname').limit(20),
        Ride.find({ status: 'cancelled', cancelledAt: { $exists: true }, deletedAt: { $exists: false } }).sort({ cancelledAt: -1 }).limit(20),
        Ride.find({ status: { $in: ['accepted', 'ongoing'] }, captain: { $exists: true }, deletedAt: { $exists: false } }).populate('captain', 'fullname lastSeenAt')
    ])
    const offlineThreshold = new Date(Date.now() - 90000)
    const alerts = []
    waiting.forEach(r => alerts.push({ type: 'unassigned_waiting', rideId: r._id, message: 'Ride waiting for assignment', createdAt: r.createdAt }))
    activeRides.forEach(r => {
        const captain = r.captain
        if (!captain || !presence.isOnline(captain._id) || (captain.lastSeenAt && captain.lastSeenAt < offlineThreshold)) {
            alerts.push({ type: 'captain_offline', rideId: r._id, message: 'Captain offline during active ride', createdAt: r.updatedAt })
        }
    })
    cancelled.forEach(r => alerts.push({ type: 'cancellation', rideId: r._id, message: 'Ride cancelled', createdAt: r.cancelledAt }))
    res.json({ alerts })
}

async function rides(req, res) {
    if (sendValidation(req, res)) return
    const page = Math.min(100, Math.max(1, Number(req.query.page) || 1))
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    const filter = { deletedAt: { $exists: false } }
    const tab = req.query.status || 'All'
    if (!Object.prototype.hasOwnProperty.call(RIDE_STATUS_MAP, tab)) {
        return res.status(400).json({ message: 'Invalid status filter' })
    }
    const statuses = RIDE_STATUS_MAP[tab]
    if (statuses) filter.status = { $in: statuses }
    if (req.query.captainId) filter.captain = req.query.captainId
    if (req.query.search) {
        const value = req.query.search.trim().slice(0, 100)
        const userIds = await User.find({ deletedAt: { $exists: false }, $or: [{ 'fullname.firstname': new RegExp(value, 'i') }, { 'fullname.lastname': new RegExp(value, 'i') }, { email: new RegExp(value, 'i') }] }).distinct('_id')
        const captainIds = await Captain.find({ deletedAt: { $exists: false }, $or: [{ 'fullname.firstname': new RegExp(value, 'i') }, { 'fullname.lastname': new RegExp(value, 'i') }] }).distinct('_id')
        const clauses = [{ pickup: new RegExp(value, 'i') }, { destination: new RegExp(value, 'i') }, { user: { $in: userIds } }, { captain: { $in: captainIds } }]
        if (/^[a-f\d]{24}$/i.test(value)) clauses.push({ _id: value })
        filter.$or = clauses
    }
    if (req.query.start || req.query.end) {
        if (!req.query.start || !req.query.end) return res.status(400).json({ message: 'Both start and end are required' })
        filter.createdAt = { $gte: zonedDayStart(req.query.start, timezone), $lt: new Date(zonedDayStart(req.query.end, timezone).getTime() + 86400000) }
    }
    const [rows, total] = await Promise.all([
        Ride.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'fullname email deletedAt').populate('captain', 'fullname vehicle deletedAt'),
        Ride.countDocuments(filter)
    ])
    res.json({ data: rows.map(rideResponse), pagination: paged(page, limit, total), timezone })
}

async function rideDetail(req, res) {
    const ride = await Ride.findById(req.params.id).populate('user', 'fullname email deletedAt').populate('captain', 'fullname email vehicle deletedAt')
    if (!ride) return res.status(404).json({ message: 'Ride not found' })
    res.json({ ride: rideResponse(ride) })
}

async function captains(req, res) {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    const filter = { deletedAt: { $exists: false } }
    if (req.query.search) {
        const value = req.query.search.trim().slice(0, 100)
        filter.$or = [
            { 'fullname.firstname': new RegExp(value, 'i') },
            { 'fullname.lastname': new RegExp(value, 'i') },
            { 'vehicle.plate': new RegExp(value, 'i') }
        ]
    }
    if (req.query.vehicle) filter['vehicle.vehicleType'] = req.query.vehicle
    if (req.query.online === 'true') {
        filter._id = { $in: presence.getOnlineIds().map(id => new mongoose.Types.ObjectId(id)).filter(Boolean) }
    }
    const [rows, total] = await Promise.all([
        Captain.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
        Captain.countDocuments(filter)
    ])
    const onlineIds = new Set(presence.getOnlineIds())
    res.json({
        data: rows.map(c => ({
            id: c._id, name: fullName(c.fullname), email: c.email,
            vehicle: c.vehicle || null, vehicleType: c.vehicle?.vehicleType || null,
            plate: c.vehicle?.plate || null, availability: c.status || 'inactive',
            online: onlineIds.has(String(c._id)), lastSeenAt: c.lastSeenAt || null,
            location: c.location?.lat != null && c.location?.lng != null ? c.location : null,
            lastLocationAt: c.lastLocationAt || null
        })),
        pagination: paged(page, limit, total)
    })
}

async function captainDetail(req, res) {
    const captain = await Captain.findOne({ _id: req.params.id, deletedAt: { $exists: false } })
    if (!captain) return res.status(404).json({ message: 'Captain not found' })
    res.json({ captain: {
        id: captain._id, name: fullName(captain.fullname), email: captain.email,
        vehicle: captain.vehicle || null, availability: captain.status || 'inactive',
        online: presence.isOnline(captain._id), lastSeenAt: captain.lastSeenAt || null,
        location: captain.location?.lat != null ? captain.location : null,
        lastLocationAt: captain.lastLocationAt || null
    } })
}

async function captainRides(req, res) {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    const filter = { captain: req.params.id, deletedAt: { $exists: false } }
    const [rows, total] = await Promise.all([
        Ride.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'fullname email deletedAt'),
        Ride.countDocuments(filter)
    ])
    res.json({ data: rows.map(rideResponse), pagination: paged(page, limit, total) })
}

async function liveLocations(req, res) {
    const staleBefore = new Date(Date.now() - (Math.max(30, Number(req.query.maxAgeSeconds) || 90) * 1000))
    const captains = await Captain.find({
        deletedAt: { $exists: false },
        lastLocationAt: { $gte: staleBefore },
        'location.lat': { $type: 'number' }, 'location.lng': { $type: 'number' }
    })
    const onlineIds = new Set(presence.getOnlineIds())
    res.json({ data: captains.map(c => ({
        id: c._id, name: fullName(c.fullname), vehicle: c.vehicle || null,
        online: onlineIds.has(String(c._id)), lat: c.location.lat, lng: c.location.lng,
        lastLocationAt: c.lastLocationAt
    })) })
}

async function users(req, res) {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    const filter = { deletedAt: { $exists: false } }
    if (req.query.search) {
        const value = req.query.search.trim().slice(0, 100)
        filter.$or = [
            { 'fullname.firstname': new RegExp(value, 'i') },
            { 'fullname.lastname': new RegExp(value, 'i') },
            { email: new RegExp(value, 'i') }
        ]
    }
    if (req.query.status) {
        if (!['active', 'blocked'].includes(req.query.status)) return res.status(400).json({ message: 'Invalid status' })
        filter.accountStatus = req.query.status
    }
    const [rows, total] = await Promise.all([
        User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
        User.countDocuments(filter)
    ])
    const ids = rows.map(u => u._id)
    const rideCounts = await Ride.aggregate([{ $match: { user: { $in: ids } } }, { $group: { _id: '$user', count: { $sum: 1 } } }])
    const counts = new Map(rideCounts.map(r => [String(r._id), r.count]))
    res.json({ data: rows.map(u => ({
        id: u._id, name: fullName(u.fullname), email: u.email,
        accountStatus: u.accountStatus || 'active', createdAt: u.createdAt,
        rideCount: counts.get(String(u._id)) || 0
    })), pagination: paged(page, limit, total) })
}

async function userDetail(req, res) {
    const user = await User.findOne({ _id: req.params.id, deletedAt: { $exists: false } })
    if (!user) return res.status(404).json({ message: 'User not found' })
    const rideCount = await Ride.countDocuments({ user: user._id })
    res.json({ user: {
        id: user._id, name: fullName(user.fullname), email: user.email,
        accountStatus: user.accountStatus || 'active', createdAt: user.createdAt,
        statusReason: user.statusReason || null, statusChangedAt: user.statusChangedAt || null,
        rideCount
    } })
}

async function userRides(req, res) {
    const page = Math.max(1, Number(req.query.page) || 1)
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
    const filter = { user: req.params.id, deletedAt: { $exists: false } }
    const [rows, total] = await Promise.all([
        Ride.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('captain', 'fullname vehicle deletedAt'),
        Ride.countDocuments(filter)
    ])
    res.json({ data: rows.map(rideResponse), pagination: paged(page, limit, total) })
}

async function updateUserStatus(req, res) {
    if (sendValidation(req, res)) return
    const user = await User.findOne({ _id: req.params.id, deletedAt: { $exists: false } })
    if (!user) return res.status(404).json({ message: 'User not found' })
    user.accountStatus = req.body.status
    user.statusReason = req.body.reason
    user.statusChangedAt = new Date()
    user.statusChangedBy = req.admin._id
    await user.save()
    await AdminAudit.create({
        admin: req.admin._id, action: req.body.status === 'blocked' ? 'block_user' : 'unblock_user',
        targetModel: 'User', targetId: user._id, reason: req.body.reason
    })
    emitAdminUpdate('admin:user-status', { id: user._id, accountStatus: user.accountStatus })
    res.json({ user: { id: user._id, accountStatus: user.accountStatus, statusReason: user.statusReason, statusChangedAt: user.statusChangedAt } })
}

function deletionAudit(adminId, recordType, recordId, reason, timestamp) {
    return {
        admin: adminId,
        recordType,
        recordId,
        action: 'delete',
        reason,
        timestamp
    }
}

function respondDeleteError(res, error) {
    if (!error.status) console.error('Admin record deletion failed:', error)
    return res.status(error.status || 500).json({
        message: error.status ? error.message : 'Unable to delete record'
    })
}

async function deleteRide(req, res) {
    if (sendValidation(req, res)) return
    try {
        const ride = await Ride.findById(req.params.id)
        if (!ride) return res.status(404).json({ message: 'Ride not found' })
        if (ride.deletedAt) return res.json({ deleted: true, alreadyDeleted: true })
        if (!['completed', 'cancelled'].includes(ride.status)) {
            return res.status(409).json({ message: `Ride cannot be deleted while its status is ${ride.status || 'unknown'}; only completed or cancelled rides can be deleted.` })
        }

        const timestamp = new Date()
        const result = await Ride.updateOne({
            _id: ride._id,
            deletedAt: { $exists: false },
            status: { $in: ['completed', 'cancelled'] }
        }, {
            $set: {
                deletedAt: timestamp,
                deletedBy: req.admin._id,
                deletionAudit: deletionAudit(req.admin._id, 'Ride', ride._id, req.body.reason, timestamp)
            }
        })

        if (result.modifiedCount !== 1) {
            const latest = await Ride.findById(ride._id)
            if (latest?.deletedAt) return res.json({ deleted: true, alreadyDeleted: true })
            if (!latest) return res.status(404).json({ message: 'Ride not found' })
            return res.status(409).json({ message: `Ride cannot be deleted while its status is ${latest.status || 'unknown'}.` })
        }

        emitAdminUpdate('admin:record-deleted', { entityType: 'ride', id: String(ride._id) })
        return res.json({ deleted: true, id: String(ride._id) })
    } catch (error) {
        return respondDeleteError(res, error)
    }
}

async function deleteAccountRecord({ req, res, Model, recordType, activeRideFilter }) {
    if (sendValidation(req, res)) return
    const id = req.params.id
    let record
    let lockToken
    try {
        record = await Model.findById(id)
        if (!record) return res.status(404).json({ message: `${recordType} not found` })
        if (record.deletedAt) return res.json({ deleted: true, alreadyDeleted: true })

        lockToken = await acquireAccountLock(Model, id)
        if (!lockToken) {
            const latest = await Model.findById(id)
            if (!latest) return res.status(404).json({ message: `${recordType} not found` })
            if (latest.deletedAt) return res.json({ deleted: true, alreadyDeleted: true })
            return res.status(409).json({ message: `${recordType} is handling another operation. Retry the deletion shortly.` })
        }

        const activeRide = await Ride.findOne({
            ...activeRideFilter,
            deletedAt: { $exists: false }
        }).select('_id status')
        if (activeRide) {
            return res.status(409).json({
                message: `Cannot delete ${recordType.toLowerCase()} while active ride ${activeRide._id} is ${activeRide.status}.`
            })
        }

        const timestamp = new Date()
        const updated = await Model.updateOne({
            _id: id,
            deletedAt: { $exists: false },
            activityLockToken: lockToken
        }, {
            $set: {
                deletedAt: timestamp,
                deletedBy: req.admin._id,
                deletionAudit: deletionAudit(req.admin._id, recordType, id, req.body.reason, timestamp)
            },
            $unset: { activityLockToken: 1, activityLockExpiresAt: 1 }
        })
        if (updated.modifiedCount !== 1) {
            return res.status(409).json({ message: `${recordType} changed during deletion. Please retry.` })
        }

        if (recordType === 'User') disconnectAccountSockets('user', id)
        if (recordType === 'Captain') disconnectAccountSockets('captain', id)
        emitAdminUpdate('admin:record-deleted', { entityType: recordType.toLowerCase(), id: String(id) })
        return res.json({ deleted: true, id: String(id) })
    } catch (error) {
        return respondDeleteError(res, error)
    } finally {
        if (lockToken) await releaseAccountLock(Model, id, lockToken)
    }
}

async function deleteUser(req, res) {
    return deleteAccountRecord({
        req, res, Model: User, recordType: 'User',
        activeRideFilter: { user: req.params.id, status: { $in: ['pending', 'accepted', 'ongoing'] } }
    })
}

async function deleteCaptain(req, res) {
    return deleteAccountRecord({
        req, res, Model: Captain, recordType: 'Captain',
        activeRideFilter: { captain: req.params.id, status: { $in: ['pending', 'accepted', 'ongoing'] } }
    })
}

module.exports = {
    login, logout, me, changePassword, overview, alerts, rides, rideDetail,
    captains, captainDetail, captainRides, liveLocations, users, userDetail, userRides, updateUserStatus,
    deleteRide, deleteUser, deleteCaptain
}

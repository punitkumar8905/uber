const socketIo = require('socket.io');
const userModel = require('./models/user.model');
const captainModel = require('./models/captain.model');
const jwt = require('jsonwebtoken');
const presence = require('./services/presence.service');

let io;

function initializeSocket(server) {
    io = socketIo(server, {
        cors: {
            origin: (process.env.ADMIN_CORS_ORIGINS || 'http://localhost:5173').split(',').map(v => v.trim()),
            methods: [ 'GET', 'POST' ],
            credentials: true
        }
    });

    io.on('connection', (socket) => {
        let authenticatedCaptainId = null
        let authenticatedUserId = null
        let authenticatedAdmin = false

        const token = socket.handshake.auth?.token ||
            (socket.handshake.headers.cookie || '').match(/(?:^|;\s*)(?:token|admin_token)=([^;]+)/)?.[1]

        socket.on('join', async (data) => {
            if (!token) return socket.emit('error', { message: 'Unauthorized' })
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET)
                if (data.userType === 'captain') {
                    const captain = await captainModel.findOne({ _id: decoded._id, deletedAt: { $exists: false } })
                    if (!captain) return socket.emit('error', { message: 'Unauthorized captain' })
                    socket.data.account = { type: 'captain', id: String(captain._id) }
                    const joinedCaptain = await captainModel.findOneAndUpdate(
                        { _id: captain._id, deletedAt: { $exists: false } },
                        { $set: { socketId: socket.id, lastSeenAt: new Date(), status: 'active' } }
                    )
                    if (!joinedCaptain || !socket.connected) return socket.disconnect(true)
                    authenticatedCaptainId = String(captain._id)
                    presence.addConnection(authenticatedCaptainId, socket.id)
                } else if (data.userType === 'user') {
                    const user = await userModel.findOne({ _id: decoded._id, deletedAt: { $exists: false } })
                    if (!user) return socket.emit('error', { message: 'Unauthorized user' })
                    if (user.accountStatus === 'blocked') return socket.emit('error', { message: 'Account blocked' })
                    socket.data.account = { type: 'user', id: String(user._id) }
                    const joinedUser = await userModel.findOneAndUpdate(
                        { _id: user._id, deletedAt: { $exists: false }, accountStatus: { $ne: 'blocked' } },
                        { $set: { socketId: socket.id } }
                    )
                    if (!joinedUser || !socket.connected) return socket.disconnect(true)
                    authenticatedUserId = String(user._id)
                }
            } catch {
                socket.emit('error', { message: 'Unauthorized' })
            }
        })

        socket.on('admin:join', async () => {
            if (!token) return socket.emit('error', { message: 'Unauthorized' })
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET)
                if (decoded.role !== 'admin') return socket.emit('error', { message: 'Forbidden' })
                const Admin = require('./models/admin.model')
                const admin = await Admin.findById(decoded._id)
                if (!admin || !admin.active) return socket.emit('error', { message: 'Unauthorized' })
                if (decoded.tokenVersion !== admin.tokenVersion) return socket.emit('error', { message: 'Session expired' })
                authenticatedAdmin = true
                socket.join('admin-feed')
                socket.emit('admin:connected')
            } catch {
                socket.emit('error', { message: 'Unauthorized' })
            }
        })

        socket.on('update-location-captain', async (data) => {
            if (!authenticatedCaptainId) return socket.emit('error', { message: 'Unauthorized' })
            const location = data?.location
            const lat = location?.lat ?? location?.ltd
            const lng = location?.lng
            if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng)) ||
                Math.abs(Number(lat)) > 90 || Math.abs(Number(lng)) > 180) {
                return socket.emit('error', { message: 'Invalid location data' });
            }
            const now = new Date()
            const updatedCaptain = await captainModel.findOneAndUpdate({
                _id: authenticatedCaptainId, deletedAt: { $exists: false }
            }, {
                location: { lat: Number(lat), lng: Number(lng) },
                lastSeenAt: now,
                lastLocationAt: now,
                status: 'active'
            })
            if (!updatedCaptain) {
                socket.disconnect(true)
                return
            }
            emitAdminUpdate('admin:captain-location', {
                id: authenticatedCaptainId, lat: Number(lat), lng: Number(lng), lastLocationAt: now
            })
        });

        socket.on('disconnect', () => {
            userModel.updateOne({ socketId: socket.id }, { $unset: { socketId: 1 } }).catch(console.error);
            captainModel.updateOne({ socketId: socket.id }, { $unset: { socketId: 1 } }).catch(console.error);
            if (authenticatedCaptainId) presence.removeConnection(authenticatedCaptainId, socket.id)
        });
    });
}

const sendMessageToSocketId = (socketId, messageObject) => {

console.log(messageObject);

    if (io) {
        io.to(socketId).emit(messageObject.event, messageObject.data);
    } else {
        console.log('Socket.io not initialized.');
    }
}

function emitAdminUpdate(event, data) {
    if (io) io.to('admin-feed').emit(event, data)
}

function disconnectAccountSockets(type, id) {
    if (!io) return
    for (const socket of io.sockets.sockets.values()) {
        if (socket.data.account?.type === type && socket.data.account.id === String(id)) {
            socket.disconnect(true)
        }
    }
}

module.exports = { initializeSocket, sendMessageToSocketId, emitAdminUpdate, disconnectAccountSockets };
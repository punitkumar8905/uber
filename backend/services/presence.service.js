const connections = new Map()

function addConnection(captainId, socketId) {
    if (!captainId) return
    const key = String(captainId)
    const set = connections.get(key) || new Set()
    set.add(socketId)
    connections.set(key, set)
}

function removeConnection(captainId, socketId) {
    if (!captainId) return
    const key = String(captainId)
    const set = connections.get(key)
    if (!set) return
    set.delete(socketId)
    if (!set.size) connections.delete(key)
}

function isOnline(captainId, timeoutMs = 90000) {
    return connections.has(String(captainId))
}

function getOnlineIds(timeoutMs = 90000) {
    return [...connections.keys()]
}

module.exports = { addConnection, removeConnection, isOnline, getOnlineIds }

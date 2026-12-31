import { useEffect, useRef } from 'react'
import { io } from 'socket.io-client'

const base = import.meta.env.VITE_BASE_URL
let socket
const listeners = new Set()

function connect() {
    if (socket) return
    socket = io(base, {
        withCredentials: true,
        transports: ['websocket', 'polling'],
        auth: callback => callback({ token: sessionStorage.getItem('rideopsAdminToken') })
    })
    socket.on('connect', () => socket.emit('admin:join'))
    socket.on('admin:connected', () => listeners.forEach(listener => listener({ type: 'connected' })))
    socket.on('admin:record-deleted', event => listeners.forEach(listener => listener(event)))
}

function subscribe(listener) {
    listeners.add(listener)
    connect()
    return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && socket) {
            socket.disconnect()
            socket = undefined
        }
    }
}

export default function useAdminRealtimeRefresh(callback) {
    const callbackRef = useRef(callback)

    useEffect(() => {
        callbackRef.current = callback
    }, [callback])

    useEffect(() => subscribe(event => callbackRef.current(event)), [])
}

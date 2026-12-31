const RIDE_STATUS_MAP = Object.freeze({
    All: null,
    Waiting: ['pending'],
    'In Progress': ['accepted', 'ongoing'],
    Completed: ['completed'],
    Cancelled: ['cancelled']
})

const DISPLAY_STATUS = Object.freeze({
    pending: 'Waiting',
    accepted: 'In Progress',
    ongoing: 'In Progress',
    completed: 'Completed',
    cancelled: 'Cancelled'
})

function normalizeRideStatus(status) {
    return DISPLAY_STATUS[status] || 'Unknown'
}

module.exports = { RIDE_STATUS_MAP, normalizeRideStatus }

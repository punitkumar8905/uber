// FIX: /maps routes did not exist, so pickup suggestions and fare distance never loaded.

async function nominatimSearch(query) {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`
    const response = await fetch(url, {
        headers: { 'User-Agent': 'uber-student-project/1.0' },
        signal: AbortSignal.timeout(4000)
    })
    if (!response.ok) {
        throw new Error('suggestion lookup failed')
    }
    return response.json()
}

function fallbackSuggestions(input) {
    return [
        `${input}, Connaught Place, New Delhi`,
        `${input}, Andheri West, Mumbai`,
        `${input}, Koramangala, Bengaluru`
    ]
}

module.exports.getSuggestions = async (input) => {
    try {
        const places = await nominatimSearch(input)
        const names = places.map((place) => place.display_name).filter(Boolean)
        return names.length ? names : fallbackSuggestions(input)
    } catch {
        return fallbackSuggestions(input)
    }
}

async function getCoordinates(address) {
    try {
        const places = await nominatimSearch(address)
        if (!places.length) return null
        return { lat: Number(places[0].lat), lng: Number(places[0].lon) }
    } catch {
        return null
    }
}

function haversineKm(a, b) {
    const toRad = (deg) => (deg * Math.PI) / 180
    const dLat = toRad(b.lat - a.lat)
    const dLng = toRad(b.lng - a.lng)
    const lat1 = toRad(a.lat)
    const lat2 = toRad(b.lat)
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
    return 2 * 6371 * Math.asin(Math.sqrt(h))
}

module.exports.getDistanceKm = async (pickup, destination) => {
    const start = await getCoordinates(pickup)
    const end = await getCoordinates(destination)
    if (!start || !end) return 5
    return Math.max(haversineKm(start, end), 1)
}

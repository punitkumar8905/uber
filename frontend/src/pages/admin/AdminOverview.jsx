import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { io } from 'socket.io-client'

const base = import.meta.env.VITE_BASE_URL

function Status({ value }) {
    const styles = {
        Waiting: 'bg-amber-50 text-amber-700',
        'In Progress': 'bg-blue-50 text-blue-700',
        Completed: 'bg-emerald-50 text-emerald-700',
        Cancelled: 'bg-red-50 text-red-700',
        Unknown: 'bg-slate-100 text-slate-600'
    }
    return <span className={`rounded-full px-2 py-1 text-xs font-medium ${styles[value] || styles.Unknown}`}>{value || 'Unknown'}</span>
}

export default function AdminOverview() {
    const [preset, setPreset] = useState('today')
    const [custom, setCustom] = useState({ start: '', end: '' })
    const [data, setData] = useState(null)
    const [alerts, setAlerts] = useState([])
    const [locations, setLocations] = useState([])
    const [error, setError] = useState('')
    const [socketState, setSocketState] = useState('Reconnecting')
    const [synced, setSynced] = useState(false)
    const customStart = custom.start
    const customEnd = custom.end

    const load = useCallback(async () => {
        setError('')
        try {
            const params = preset === 'custom' ? { preset, start: customStart, end: customEnd } : { preset }
            const [overview, alertData, locationData] = await Promise.all([
                axios.get(`${base}/api/admin/dashboard/overview`, { params, withCredentials: true }),
                axios.get(`${base}/api/admin/dashboard/alerts`, { withCredentials: true }),
                axios.get(`${base}/api/admin/captains/live-locations`, { params: { maxAgeSeconds: 90 }, withCredentials: true })
            ])
            setData(overview.data)
            setAlerts(alertData.data.alerts)
            setLocations(locationData.data.data)
            setSynced(true)
        } catch (err) {
            setError(err.response?.data?.message || 'Unable to load overview')
        }
    }, [preset, customStart, customEnd])

    useEffect(() => {
        const timer = setTimeout(() => load(), 0)
        const socket = io(base, {
            withCredentials: true,
            transports: ['websocket', 'polling'],
            auth: callback => callback({ token: sessionStorage.getItem('rideopsAdminToken') })
        })
        const refresh = () => load()
        socket.on('connect', () => {
            socket.emit('admin:join')
        })
        socket.on('admin:connected', () => {
            setSocketState('Live')
            refresh()
        })
        socket.on('disconnect', () => setSocketState('Reconnecting'))
        socket.on('admin:ride-updated', refresh)
        socket.on('admin:captain-location', refresh)
        socket.on('admin:user-status', refresh)
        socket.on('admin:record-deleted', refresh)
        return () => {
            clearTimeout(timer)
            socket.disconnect()
        }
    }, [load])

    if (error) return <div className="rounded-xl border border-red-200 bg-white p-6">
        <p className="text-red-700">{error}</p><button onClick={load} className="mt-3 rounded-lg border px-3 py-2">Retry</button>
    </div>
    if (!data) return <div className="text-slate-500">Loading dashboard...</div>

    const cards = [
        ['Rides in period', data.counts.periodRides, 'ri-road-map-line'],
        ['Active rides', data.counts.activeRides, 'ri-direction-line'],
        ['Captains online', data.counts.captainsOnline, 'ri-steering-2-line'],
        ['Cancelled rides', data.counts.cancelledRides, 'ri-close-circle-line']
    ]

    return (
        <div>
            <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div><h1 className="text-2xl font-semibold text-slate-900">Overview</h1><p className="mt-1 text-sm text-slate-500">{data.timezone}</p></div>
                <div className="flex flex-wrap gap-2">
                    {['today', 'yesterday', '7days', 'custom'].map(value =>
                        <button key={value} onClick={() => setPreset(value)} className={`rounded-lg border px-3 py-2 text-sm ${preset === value ? 'border-[#10243e] bg-[#10243e] text-white' : 'bg-white text-slate-600'}`}>
                            {value === 'today' ? 'Today' : value === 'yesterday' ? 'Yesterday' : value === '7days' ? 'Last 7 Days' : 'Custom'}
                        </button>)}
                </div>
            </header>
            {preset === 'custom' && <div className="mb-5 flex gap-3 rounded-xl border bg-white p-3">
                <input type="date" aria-label="Start date" value={custom.start} onChange={e => setCustom(v => ({ ...v, start: e.target.value }))} className="rounded-lg border px-3 py-2" />
                <input type="date" aria-label="End date" value={custom.end} onChange={e => setCustom(v => ({ ...v, end: e.target.value }))} className="rounded-lg border px-3 py-2" />
            </div>}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {cards.map(([label, count, icon]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between"><span className="text-sm text-slate-500">{label}</span><i className={`${icon} text-xl text-[#19a974]`}></i></div>
                    <strong className="mt-4 block text-3xl text-slate-900">{count ?? 0}</strong>
                </article>)}
            </section>
            {data.historicalCountsIncludeArchivedRides && <p className="mt-3 text-xs text-slate-500">
                Ride totals include archived rides; operational lists omit them.
            </p>}
            <section className="mt-5 grid gap-5 xl:grid-cols-[2fr_1fr]">
                <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="flex items-center justify-between border-b px-5 py-4"><h2 className="font-semibold">Live captain map</h2><span className={`text-xs ${socketState === 'Live' && synced ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {socketState === 'Live' && synced ? 'Live' : socketState}
                    </span></div>
                    <div className="relative h-72 bg-slate-100">
                        {locations.length ? <iframe title="Captain locations" className="h-full w-full border-0" src="https://www.openstreetmap.org/export/embed.html?bbox=77.05%2C28.45%2C77.35%2C28.75%2Clayer=mapnik" /> :
                            <div className="grid h-full place-items-center px-6 text-center text-sm text-slate-500">
                                No captains have a fresh recorded location.
                            </div>}
                        {locations.length > 0 && <div className="absolute bottom-3 left-3 max-h-20 max-w-[70%] overflow-auto rounded-lg bg-white/95 p-2 text-xs shadow">
                            {locations.map(c => <div key={c.id}>{c.name}: {c.lat}, {c.lng}</div>)}
                        </div>}
                    </div>
                </article>
                <article className="rounded-xl border border-slate-200 bg-white">
                    <div className="border-b px-5 py-4 font-semibold">Attention Required</div>
                    <div className="divide-y">
                        {alerts.length === 0 ? <p className="p-5 text-sm text-slate-500">No alerts</p> : alerts.slice(0, 6).map((alert, index) =>
                            <Link key={`${alert.rideId}-${index}`} to={`/admin/rides?ride=${alert.rideId}`} className="block px-5 py-4 text-sm hover:bg-slate-50">
                                <div className="font-medium text-slate-800">{alert.message}</div>
                                <div className="mt-1 text-xs text-slate-500">{alert.createdAt ? new Date(alert.createdAt).toLocaleString() : 'Unavailable'}</div>
                            </Link>)}
                    </div>
                </article>
            </section>
            <section className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b px-5 py-4"><h2 className="font-semibold">Recent Rides</h2><Link to="/admin/rides" className="text-sm font-medium text-[#12834b]">View all</Link></div>
                <div className="overflow-x-auto">
                    <table className="min-w-[900px] w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Ride', 'Rider', 'Captain', 'Pickup', 'Destination', 'Fare', 'Status', 'Time'].map(h => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
                        <tbody className="divide-y">
                            {data.recentRides.length ? data.recentRides.map(r => <tr key={r.id}>
                                <td className="px-4 py-3 font-mono text-xs">{r.id}</td><td className="px-4 py-3">{r.rider?.name || 'Unavailable'}</td><td className="px-4 py-3">{r.captain?.name || 'Unassigned'}</td>
                                <td className="px-4 py-3">{r.pickup}</td><td className="px-4 py-3">{r.destination}</td><td className="px-4 py-3">{r.fare == null ? 'Unavailable' : `₹${r.fare}`}</td><td className="px-4 py-3"><Status value={r.displayStatus}/></td>
                                <td className="px-4 py-3">{r.createdAt ? new Date(r.createdAt).toLocaleString() : 'Unavailable'}</td>
                            </tr>) : <tr><td colSpan="8" className="px-4 py-10 text-center text-slate-500">No rides</td></tr>}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    )
}

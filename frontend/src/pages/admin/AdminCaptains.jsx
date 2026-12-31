import { useCallback, useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import axios from 'axios'
import DeleteRecordDialog from '../../components/admin/DeleteRecordDialog'
import useAdminRealtimeRefresh from '../../utils/adminRealtime'

const base = import.meta.env.VITE_BASE_URL

export default function AdminCaptains() {
    const [search, setSearch] = useState('')
    const [vehicle, setVehicle] = useState('')
    const [online, setOnline] = useState(false)
    const [page, setPage] = useState(1)
    const [data, setData] = useState(null)
    const [detail, setDetail] = useState(null)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [error, setError] = useState('')
    const { admin } = useOutletContext()
    const canDelete = admin?.role === 'superadmin' || admin?.permissions?.deleteRecords === true

    const load = useCallback(async () => {
        setError('')
        try {
            const response = await axios.get(`${base}/api/admin/captains`, {
                params: { search, vehicle, online, page, limit: 20 },
                withCredentials: true
            })
            setData(response.data)
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to load captains')
        }
    }, [search, vehicle, online, page])

    const loadRef = useRef(load)
    useEffect(() => { loadRef.current = load }, [load])
    useEffect(() => {
        const timer = setTimeout(() => loadRef.current(), 0)
        return () => clearTimeout(timer)
    }, [vehicle, online, page])

    async function open(id) {
        try {
            const response = await axios.get(`${base}/api/admin/captains/${id}`, { withCredentials: true })
            setDetail(response.data.captain)
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to load captain')
        }
    }

    function onDeleted(id) {
        setData(current => current ? {
            ...current,
            data: current.data.filter(captain => captain.id !== id),
            pagination: { ...current.pagination, total: Math.max(0, current.pagination.total - 1) }
        } : current)
        setDetail(null)
        load()
    }

    useAdminRealtimeRefresh(event => {
        if (!event || event.type === 'connected' || event.entityType === 'captain') load()
        if (event?.entityType === 'captain' && String(detail?.id) === String(event.id)) setDetail(null)
    })

    return <div>
        <h1 className="mb-5 text-2xl font-semibold">Captains</h1>
        <div className="mb-4 flex flex-wrap gap-3">
            <input value={search} onChange={event => setSearch(event.target.value)}
                onKeyDown={event => event.key === 'Enter' && load()} placeholder="Search name or plate"
                className="min-w-64 flex-1 rounded-lg border bg-white px-3 py-2" />
            <select value={vehicle} onChange={event => { setVehicle(event.target.value); setPage(1) }} className="rounded-lg border bg-white px-3 py-2">
                <option value="">All vehicles</option><option value="car">Car</option><option value="motorcycle">Motorcycle</option><option value="auto">Auto</option>
            </select>
            <label className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2">
                <input type="checkbox" checked={online} onChange={event => { setOnline(event.target.checked); setPage(1) }} />Online only
            </label>
            <button onClick={load} className="rounded-lg border bg-white px-4">Search</button>
        </div>
        {error && <div className="mb-4 rounded-lg border border-red-200 bg-white p-4 text-red-700">
            {error}<button onClick={load} className="ml-2 underline">Retry</button>
        </div>}
        <section className="overflow-hidden rounded-xl border bg-white">
            <div className="overflow-x-auto">
                <table className="min-w-[1000px] w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>
                        {['Captain', 'Vehicle', 'Plate', 'Presence', 'Availability', 'Area', 'Last active', ...(canDelete ? ['Actions'] : [])].map(label =>
                            <th key={label} className="px-4 py-3">{label}</th>)}
                    </tr></thead>
                    <tbody className="divide-y">
                        {data?.data?.length ? data.data.map(captain => <tr key={captain.id} onClick={() => open(captain.id)} className="cursor-pointer hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{captain.name}</td>
                            <td className="px-4 py-3">{captain.vehicleType || 'Unavailable'}</td>
                            <td className="px-4 py-3">{captain.plate || 'Unavailable'}</td>
                            <td className="px-4 py-3"><span className={captain.online ? 'text-emerald-600' : 'text-slate-500'}>{captain.online ? 'Online' : 'Offline'}</span></td>
                            <td className="px-4 py-3">{captain.availability || 'Unavailable'}</td>
                            <td className="px-4 py-3">{captain.location ? 'Recorded location' : 'Unavailable'}</td>
                            <td className="px-4 py-3">{captain.lastSeenAt ? new Date(captain.lastSeenAt).toLocaleString() : 'Unavailable'}</td>
                            {canDelete && <td className="px-4 py-3"><button onClick={event => {
                                event.stopPropagation()
                                setDeleteTarget(captain)
                            }} className="rounded border border-red-200 px-3 py-1 text-red-700 hover:bg-red-50">Delete</button></td>}
                        </tr>) : <tr><td colSpan={canDelete ? 8 : 7} className="px-4 py-12 text-center text-slate-500">No captains</td></tr>}
                    </tbody>
                </table>
            </div>
            {data && <div className="flex justify-between border-t px-4 py-3 text-sm">
                <span>{data.pagination.total} captains</span>
                <div>
                    <button disabled={page <= 1} onClick={() => setPage(current => current - 1)} className="mr-2 border px-3 py-1 disabled:opacity-40">Previous</button>
                    <button disabled={page >= data.pagination.pages} onClick={() => setPage(current => current + 1)} className="border px-3 py-1 disabled:opacity-40">Next</button>
                </div>
            </div>}
        </section>
        {detail && <>
            <button onClick={() => setDetail(null)} aria-label="Close captain details" className="fixed inset-0 z-40 bg-black/30" />
            <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-white p-6">
                <div className="mb-6 flex justify-between"><h2 className="text-xl font-semibold">Captain details</h2><button onClick={() => setDetail(null)} aria-label="Close"><i className="ri-close-line text-xl" /></button></div>
                <dl className="space-y-4 text-sm">
                    <div><dt className="text-slate-500">Name</dt><dd>{detail.name}</dd></div>
                    <div><dt className="text-slate-500">Email</dt><dd>{detail.email || 'Unavailable'}</dd></div>
                    <div><dt className="text-slate-500">Vehicle</dt><dd>{detail.vehicle?.vehicleType || 'Unavailable'} · {detail.vehicle?.color || 'Unavailable'}</dd></div>
                    <div><dt className="text-slate-500">Plate</dt><dd>{detail.vehicle?.plate || 'Unavailable'}</dd></div>
                    <div><dt className="text-slate-500">Presence</dt><dd>{detail.online ? 'Online' : 'Offline'}</dd></div>
                    <div><dt className="text-slate-500">Availability</dt><dd>{detail.availability || 'Unavailable'}</dd></div>
                    <div><dt className="text-slate-500">Last active</dt><dd>{detail.lastSeenAt ? new Date(detail.lastSeenAt).toLocaleString() : 'Unavailable'}</dd></div>
                </dl>
                {canDelete && <button onClick={() => setDeleteTarget(detail)} className="mt-6 w-full rounded-lg bg-red-600 px-4 py-3 font-semibold text-white">Delete captain</button>}
            </aside>
        </>}
        {canDelete && deleteTarget && <DeleteRecordDialog recordType="captains" recordId={deleteTarget.id}
            recordName={deleteTarget.name} explanation="The captain will lose access, be disconnected from live sessions, and be removed from matching and the map. Past rides are retained."
            onClose={() => setDeleteTarget(null)} onDeleted={onDeleted} />}
    </div>
}

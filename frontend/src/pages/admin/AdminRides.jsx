import { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import DeleteRecordDialog from '../../components/admin/DeleteRecordDialog'
import useAdminRealtimeRefresh from '../../utils/adminRealtime'

const base = import.meta.env.VITE_BASE_URL
const tabs = ['All', 'Waiting', 'In Progress', 'Completed', 'Cancelled']

function Status({ value }) {
    const styles = { Waiting:'bg-amber-50 text-amber-700','In Progress':'bg-blue-50 text-blue-700',Completed:'bg-emerald-50 text-emerald-700',Cancelled:'bg-red-50 text-red-700',Unknown:'bg-slate-100 text-slate-600' }
    return <span className={`rounded-full px-2 py-1 text-xs ${styles[value] || styles.Unknown}`}>{value}</span>
}

export default function AdminRides() {
    const [searchParams] = useSearchParams()
    const [tab, setTab] = useState('All')
    const [search, setSearch] = useState(searchParams.get('ride') || '')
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
            const res = await axios.get(`${base}/api/admin/rides`, { params: { status: tab, search, page, limit: 20 }, withCredentials: true })
            setData(res.data)
        } catch (err) { setError(err.response?.data?.message || 'Unable to load rides') }
    }, [tab, search, page])
    const loadRef = useRef(load)
    useEffect(() => { loadRef.current = load }, [load])
    useEffect(() => { const timer = setTimeout(() => loadRef.current(), 0); return () => clearTimeout(timer) }, [tab, page])

    async function openRide(id) {
        try {
            const res = await axios.get(`${base}/api/admin/rides/${id}`, { withCredentials: true })
            setDetail(res.data.ride)
        } catch (err) { setError(err.response?.data?.message || 'Unable to load ride') }
    }

    function onDeleted(id) {
        setData(current => current ? {
            ...current,
            data: current.data.filter(ride => ride.id !== id),
            pagination: { ...current.pagination, total: Math.max(0, current.pagination.total - 1) }
        } : current)
        setDetail(null)
        load()
    }

    useAdminRealtimeRefresh(event => {
        if (!event || event.type === 'connected' || ['ride', 'user', 'captain'].includes(event.entityType)) load()
        if (event?.entityType === 'ride' && String(detail?.id) === String(event.id)) setDetail(null)
        if (event?.entityType === 'user' && String(detail?.rider?.id) === String(event.id)) openRide(detail.id)
        if (event?.entityType === 'captain' && String(detail?.captain?.id) === String(event.id)) openRide(detail.id)
    })

    return <div>
        <h1 className="mb-5 text-2xl font-semibold">Rides</h1>
        <div className="mb-4 flex flex-wrap gap-2 border-b">
            {tabs.map(t => <button key={t} onClick={() => { setTab(t); setPage(1) }} className={`border-b-2 px-4 py-3 text-sm ${tab === t ? 'border-[#19a974] text-[#12834b]' : 'border-transparent text-slate-500'}`}>{t}</button>)}
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
            <input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} placeholder="Search ride, rider, or captain" className="min-w-64 flex-1 rounded-lg border bg-white px-3 py-2" />
            <button onClick={() => { setPage(1); load() }} className="rounded-lg border bg-white px-4 py-2 text-sm">Search</button>
        </div>
        {error && <div className="mb-4 rounded-lg border border-red-200 bg-white p-4 text-red-700">{error} <button onClick={load} className="ml-2 underline">Retry</button></div>}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
                <table className="min-w-[980px] w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Ride ID','Rider','Captain','Pickup','Destination','Fare','Status','Created',...(canDelete?['Actions']:[])].map(h => <th className="px-4 py-3" key={h}>{h}</th>)}</tr></thead>
                    <tbody className="divide-y">{data?.data?.length ? data.data.map(r => <tr key={r.id} onClick={() => openRide(r.id)} className="cursor-pointer hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs">{r.id}</td><td className="px-4 py-3">{r.rider?.name || 'Unavailable'}</td><td className="px-4 py-3">{r.captain?.name || 'Unassigned'}</td><td className="px-4 py-3">{r.pickup}</td><td className="px-4 py-3">{r.destination}</td><td className="px-4 py-3">{r.fare == null ? 'Unavailable' : `₹${r.fare}`}</td><td className="px-4 py-3"><Status value={r.displayStatus}/></td><td className="px-4 py-3">{r.createdAt ? new Date(r.createdAt).toLocaleString() : 'Unavailable'}</td>
                        {canDelete && <td className="px-4 py-3"><button onClick={event => { event.stopPropagation(); setDeleteTarget(r) }} className="rounded border border-red-200 px-3 py-1 text-red-700 hover:bg-red-50">Delete</button></td>}
                    </tr>) : <tr><td colSpan={canDelete ? "9" : "8"} className="px-4 py-12 text-center text-slate-500">No rides</td></tr>}</tbody>
                </table>
            </div>
            {data && <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
                <span>{data.pagination.total} rides</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="rounded border px-3 py-1 disabled:opacity-40">Previous</button><span className="px-2 py-1">{page} / {data.pagination.pages}</span><button disabled={page >= data.pagination.pages} onClick={() => setPage(p => p + 1)} className="rounded border px-3 py-1 disabled:opacity-40">Next</button></div>
            </div>}
        </section>
        {detail && <><button aria-label="Close ride details" onClick={() => setDetail(null)} className="fixed inset-0 z-40 bg-black/30"/><aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between"><h2 className="text-xl font-semibold">Ride details</h2><button onClick={() => setDetail(null)} aria-label="Close"><i className="ri-close-line text-xl"></i></button></div>
            <dl className="space-y-4 text-sm"><div><dt className="text-slate-500">Ride ID</dt><dd className="mt-1 break-all font-mono">{detail.id}</dd></div><div><dt className="text-slate-500">Rider</dt><dd>{detail.rider?.name || 'Unavailable'}</dd></div><div><dt className="text-slate-500">Captain</dt><dd>{detail.captain?.name || 'Unassigned'}</dd></div><div><dt className="text-slate-500">Pickup</dt><dd>{detail.pickup}</dd></div><div><dt className="text-slate-500">Destination</dt><dd>{detail.destination}</dd></div><div><dt className="text-slate-500">Fare</dt><dd>{detail.fare == null ? 'Unavailable' : `₹${detail.fare}`}</dd></div><div><dt className="text-slate-500">Status</dt><dd><Status value={detail.displayStatus}/></dd></div>
            {[['Created',detail.createdAt],['Accepted',detail.acceptedAt],['Started',detail.startedAt],['Completed',detail.completedAt],['Cancelled',detail.cancelledAt]].map(([label,value]) => <div key={label}><dt className="text-slate-500">{label}</dt><dd>{value ? new Date(value).toLocaleString() : 'Unavailable'}</dd></div>)}
            {detail.cancellationReason && <div><dt className="text-slate-500">Cancellation reason</dt><dd>{detail.cancellationReason}</dd></div>}</dl>
            {canDelete && <button onClick={() => setDeleteTarget(detail)} className="mt-6 w-full rounded-lg bg-red-600 px-4 py-3 font-semibold text-white">Delete ride</button>}
        </aside></>}
        {canDelete && deleteTarget && <DeleteRecordDialog recordType="rides" recordId={deleteTarget.id}
            recordName={deleteTarget.id} explanation="This hides the ride from operational lists and alerts. Its fare and lifecycle history are retained. Only completed or cancelled rides can be deleted."
            onClose={() => setDeleteTarget(null)} onDeleted={onDeleted} />}
    </div>
}

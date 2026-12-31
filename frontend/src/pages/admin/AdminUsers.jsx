import { useCallback, useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import axios from 'axios'
import DeleteRecordDialog from '../../components/admin/DeleteRecordDialog'
import useAdminRealtimeRefresh from '../../utils/adminRealtime'

const base = import.meta.env.VITE_BASE_URL

export default function AdminUsers() {
    const [search, setSearch] = useState('')
    const [status, setStatus] = useState('')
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
            const response = await axios.get(`${base}/api/admin/users`, {
                params: { search, status, page, limit: 20 },
                withCredentials: true
            })
            setData(response.data)
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to load users')
        }
    }, [search, status, page])

    const loadRef = useRef(load)
    useEffect(() => { loadRef.current = load }, [load])
    useEffect(() => {
        const timer = setTimeout(() => loadRef.current(), 0)
        return () => clearTimeout(timer)
    }, [status, page])

    async function open(id) {
        try {
            const response = await axios.get(`${base}/api/admin/users/${id}`, { withCredentials: true })
            setDetail(response.data.user)
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to load user')
        }
    }

    async function changeStatus(next) {
        const reason = window.prompt(`Reason for ${next === 'blocked' ? 'blocking' : 'unblocking'} this account`)
        if (!reason || reason.trim().length < 3) return
        try {
            await axios.patch(`${base}/api/admin/users/${detail.id}/status`, { status: next, reason }, { withCredentials: true })
            setDetail(current => ({ ...current, accountStatus: next, statusReason: reason, statusChangedAt: new Date() }))
            load()
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to update status')
        }
    }

    function onDeleted(id) {
        setData(current => current ? {
            ...current,
            data: current.data.filter(user => user.id !== id),
            pagination: { ...current.pagination, total: Math.max(0, current.pagination.total - 1) }
        } : current)
        setDetail(null)
        load()
    }

    useAdminRealtimeRefresh(event => {
        if (!event || event.type === 'connected' || event.entityType === 'user') load()
        if (event?.entityType === 'user' && String(detail?.id) === String(event.id)) setDetail(null)
    })

    return <div>
        <h1 className="mb-5 text-2xl font-semibold">Users</h1>
        <div className="mb-4 flex gap-3">
            <input value={search} onChange={event => setSearch(event.target.value)}
                onKeyDown={event => event.key === 'Enter' && load()} placeholder="Search name or email"
                className="min-w-64 flex-1 rounded-lg border bg-white px-3 py-2" />
            <select value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}
                className="rounded-lg border bg-white px-3 py-2">
                <option value="">All statuses</option><option value="active">Active</option><option value="blocked">Blocked</option>
            </select>
            <button onClick={load} className="rounded-lg border bg-white px-4">Search</button>
        </div>
        {error && <div className="mb-4 rounded-lg border border-red-200 bg-white p-4 text-red-700">
            {error}<button onClick={load} className="ml-2 underline">Retry</button>
        </div>}
        <section className="overflow-hidden rounded-xl border bg-white">
            <div className="overflow-x-auto">
                <table className="min-w-[850px] w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>
                        {['Name', 'Email', 'Status', 'Registered', 'Rides', ...(canDelete ? ['Actions'] : [])].map(label =>
                            <th key={label} className="px-4 py-3">{label}</th>)}
                    </tr></thead>
                    <tbody className="divide-y">
                        {data?.data?.length ? data.data.map(user => <tr key={user.id} onClick={() => open(user.id)} className="cursor-pointer hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{user.name}</td>
                            <td className="px-4 py-3">{user.email || 'Unavailable'}</td>
                            <td className="px-4 py-3"><span className={user.accountStatus === 'blocked' ? 'text-red-600' : 'text-emerald-600'}>{user.accountStatus || 'active'}</span></td>
                            <td className="px-4 py-3">{user.createdAt ? new Date(user.createdAt).toLocaleString() : 'Unavailable'}</td>
                            <td className="px-4 py-3">{user.rideCount}</td>
                            {canDelete && <td className="px-4 py-3"><button onClick={event => {
                                event.stopPropagation()
                                setDeleteTarget(user)
                            }} className="rounded border border-red-200 px-3 py-1 text-red-700 hover:bg-red-50">Delete</button></td>}
                        </tr>) : <tr><td colSpan={canDelete ? 6 : 5} className="px-4 py-12 text-center text-slate-500">No users</td></tr>}
                    </tbody>
                </table>
            </div>
            {data && <div className="flex justify-between border-t px-4 py-3 text-sm">
                <span>{data.pagination.total} users</span>
                <div>
                    <button disabled={page <= 1} onClick={() => setPage(current => current - 1)} className="mr-2 border px-3 py-1 disabled:opacity-40">Previous</button>
                    <button disabled={page >= data.pagination.pages} onClick={() => setPage(current => current + 1)} className="border px-3 py-1 disabled:opacity-40">Next</button>
                </div>
            </div>}
        </section>
        {detail && <>
            <button onClick={() => setDetail(null)} aria-label="Close user details" className="fixed inset-0 z-40 bg-black/30" />
            <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-white p-6">
                <div className="mb-6 flex justify-between"><h2 className="text-xl font-semibold">User details</h2><button onClick={() => setDetail(null)} aria-label="Close"><i className="ri-close-line text-xl" /></button></div>
                <dl className="space-y-4 text-sm">
                    <div><dt className="text-slate-500">Name</dt><dd>{detail.name}</dd></div>
                    <div><dt className="text-slate-500">Email</dt><dd>{detail.email || 'Unavailable'}</dd></div>
                    <div><dt className="text-slate-500">Account status</dt><dd>{detail.accountStatus || 'active'}</dd></div>
                    <div><dt className="text-slate-500">Registered</dt><dd>{detail.createdAt ? new Date(detail.createdAt).toLocaleString() : 'Unavailable'}</dd></div>
                    <div><dt className="text-slate-500">Ride count</dt><dd>{detail.rideCount}</dd></div>
                    {detail.statusReason && <div><dt className="text-slate-500">Status reason</dt><dd>{detail.statusReason}</dd></div>}
                </dl>
                <button onClick={() => changeStatus(detail.accountStatus === 'blocked' ? 'active' : 'blocked')}
                    className={`mt-6 w-full rounded-lg px-4 py-3 font-medium ${detail.accountStatus === 'blocked' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                    {detail.accountStatus === 'blocked' ? 'Unblock user' : 'Block user'}
                </button>
                {canDelete && <button onClick={() => setDeleteTarget(detail)} className="mt-3 w-full rounded-lg border border-red-300 px-4 py-3 font-semibold text-red-700">Delete user</button>}
            </aside>
        </>}
        {canDelete && deleteTarget && <DeleteRecordDialog recordType="users" recordId={deleteTarget.id}
            recordName={deleteTarget.name} explanation="The user will lose access to login and booking, and existing sockets will be disconnected. Past rides are retained."
            onClose={() => setDeleteTarget(null)} onDeleted={onDeleted} />}
    </div>
}

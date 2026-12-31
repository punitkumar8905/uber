import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import axios from 'axios'
import '../../utils/adminAuth'

const base = import.meta.env.VITE_BASE_URL

const nav = [
    ['Overview', '/admin', 'ri-dashboard-line'],
    ['Rides', '/admin/rides', 'ri-roadster-line'],
    ['Captains', '/admin/captains', 'ri-steering-2-line'],
    ['Users', '/admin/users', 'ri-user-line'],
    ['Admin Profile', '/admin/profile', 'ri-settings-3-line']
]

export default function AdminLayout() {
    const navigate = useNavigate()
    const [admin, setAdmin] = useState(null)
    const [drawer, setDrawer] = useState(false)

    useEffect(() => {
        let active = true
        axios.get(`${base}/api/admin/auth/me`, { withCredentials: true })
            .then(res => active && setAdmin(res.data.admin))
            .catch(() => active && navigate('/admin/login', { replace: true }))
        return () => { active = false }
    }, [navigate])

    if (!admin) return <main className="min-h-screen grid place-items-center bg-[#f3f5f7] text-slate-600">Loading...</main>

    const links = nav.map(([label, to, icon]) => (
        <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setDrawer(false)}
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${isActive ? 'bg-[#19a974] text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}>
            <i className={`${icon} text-lg`} aria-hidden="true"></i>{label}
        </NavLink>
    ))

    return (
        <div className="min-h-screen bg-[#f3f5f7] lg:flex">
            <button className="fixed left-4 top-4 z-40 rounded-lg bg-[#10243e] p-2 text-white lg:hidden" onClick={() => setDrawer(true)} aria-label="Open navigation">
                <i className="ri-menu-line"></i>
            </button>
            {drawer && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setDrawer(false)} />}
            <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#10243e] p-5 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${drawer ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="mb-8 flex items-center gap-2 px-2 text-lg font-bold text-white">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#19a974]">R</span> RideOps
                </div>
                <nav className="space-y-1">{links}</nav>
                <div className="absolute bottom-5 left-5 right-5 border-t border-white/10 pt-4 text-sm text-slate-300">
                    <div className="truncate font-medium text-white">{admin.name}</div>
                    <div className="mt-1 truncate text-xs">{admin.email}</div>
                </div>
            </aside>
            <main className="min-w-0 flex-1 px-4 pb-10 pt-16 lg:px-8 lg:pt-7">
                <Outlet context={{ admin }} />
            </main>
        </div>
    )
}

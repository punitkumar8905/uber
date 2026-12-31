import { useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { storeAdminToken } from '../../utils/adminAuth'

const base = import.meta.env.VITE_BASE_URL

export default function AdminLogin() {
    const navigate = useNavigate()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    async function submit(event) {
        event.preventDefault()
        setError('')
        setLoading(true)
        try {
            const response = await axios.post(`${base}/api/admin/auth/login`, { email, password }, { withCredentials: true })
            if (!response.data?.token) throw new Error('Login response did not include an admin session')
            storeAdminToken(response.data.token)
            navigate('/admin', { replace: true })
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'Unable to sign in')
        } finally {
            setLoading(false)
        }
    }

    return (
        <main className="min-h-screen bg-[#f3f5f7] flex items-center justify-center px-5">
            <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
                <div className="mb-8">
                    <div className="mb-3 flex items-center gap-2 text-xl font-bold text-[#10243e]">
                        <span className="h-8 w-8 rounded-lg bg-[#16a34a] flex items-center justify-center text-white">R</span>
                        RideOps
                    </div>
                    <h1 className="text-2xl font-semibold text-slate-900">Admin sign in</h1>
                </div>
                <label className="block text-sm font-medium text-slate-700">Email
                    <input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100"
                        type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
                </label>
                <label className="mt-4 block text-sm font-medium text-slate-700">Password
                    <input className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100"
                        type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" />
                </label>
                {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
                <button disabled={loading} className="mt-6 w-full rounded-lg bg-[#16a34a] px-4 py-3 font-semibold text-white disabled:opacity-60">
                    {loading ? 'Signing in...' : 'Sign in'}
                </button>
            </form>
        </main>
    )
}

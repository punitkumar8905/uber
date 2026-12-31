import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import axios from 'axios'
import { clearAdminToken } from '../../utils/adminAuth'

const base=import.meta.env.VITE_BASE_URL

export default function AdminProfile(){
 const navigate=useNavigate()
 const {admin}=useOutletContext()
 const [currentPassword,setCurrentPassword]=useState('')
 const [newPassword,setNewPassword]=useState('')
 const [message,setMessage]=useState('')
 const [error,setError]=useState('')
 async function logout(){try{await axios.post(`${base}/api/admin/auth/logout`,{}, {withCredentials:true});clearAdminToken();navigate('/admin/login',{replace:true})}catch(e){setError(e.response?.data?.message||'Unable to log out')}}
 async function changePassword(e){e.preventDefault();setError('');setMessage('');try{const r=await axios.patch(`${base}/api/admin/auth/password`,{currentPassword,newPassword},{withCredentials:true});clearAdminToken();navigate('/admin/login',{replace:true,state:{message:r.data.message}})}catch(e){setError(e.response?.data?.message||'Unable to change password')}}
 return <div><h1 className="mb-5 text-2xl font-semibold">Admin Profile</h1><div className="grid max-w-3xl gap-5 lg:grid-cols-2"><section className="rounded-xl border bg-white p-6"><h2 className="font-semibold">Account</h2><dl className="mt-5 space-y-4 text-sm"><div><dt className="text-slate-500">Name</dt><dd>{admin.name}</dd></div><div><dt className="text-slate-500">Email</dt><dd>{admin.email}</dd></div><div><dt className="text-slate-500">Role</dt><dd>{admin.role}</dd></div></dl><button onClick={logout} className="mt-6 rounded-lg border border-red-200 px-4 py-2 text-red-700">Log out</button></section><form onSubmit={changePassword} className="rounded-xl border bg-white p-6"><h2 className="font-semibold">Change password</h2><label className="mt-5 block text-sm text-slate-600">Current password<input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} className="mt-2 w-full rounded-lg border px-3 py-2" required/></label><label className="mt-4 block text-sm text-slate-600">New password<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="mt-2 w-full rounded-lg border px-3 py-2" required minLength="8"/></label>{message&&<p className="mt-4 text-sm text-emerald-700">{message}</p>}{error&&<p className="mt-4 text-sm text-red-700">{error}</p>}<button className="mt-5 rounded-lg bg-[#10243e] px-4 py-2 text-white">Change password</button></form></div></div>
}

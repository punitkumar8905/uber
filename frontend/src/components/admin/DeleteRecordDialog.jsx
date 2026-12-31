import { useState } from 'react'
import axios from 'axios'

const base = import.meta.env.VITE_BASE_URL

export default function DeleteRecordDialog({
    recordType,
    recordId,
    recordName,
    explanation,
    onClose,
    onDeleted
}) {
    const [reason, setReason] = useState('')
    const [error, setError] = useState('')
    const [pending, setPending] = useState(false)

    async function confirmDelete(event) {
        event.preventDefault()
        setError('')
        setPending(true)
        try {
            await axios.delete(`${base}/api/admin/${recordType}/${recordId}`, {
                data: { reason: reason.trim() },
                withCredentials: true
            })
            onDeleted(recordId)
            onClose()
        } catch (requestError) {
            setError(requestError.response?.data?.message || 'Unable to delete record. Please retry.')
        } finally {
            setPending(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4">
            <form onSubmit={confirmDelete} role="dialog" aria-modal="true" aria-labelledby="delete-title"
                className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
                <h2 id="delete-title" className="text-xl font-semibold text-slate-900">Confirm Delete</h2>
                <p className="mt-3 text-sm text-slate-700">
                    Delete <strong className="break-all">{recordName}</strong>?
                </p>
                <p className="mt-2 text-sm text-slate-500">{explanation}</p>
                <label className="mt-5 block text-sm font-medium text-slate-700">
                    Reason for deletion
                    <textarea value={reason} onChange={event => setReason(event.target.value)} required minLength={3}
                        maxLength={500} rows={3} disabled={pending}
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100" />
                </label>
                {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <div className="mt-6 flex justify-end gap-3">
                    <button type="button" onClick={onClose} disabled={pending} className="rounded-lg border px-4 py-2 disabled:opacity-50">Cancel</button>
                    <button type="submit" disabled={pending || reason.trim().length < 3}
                        className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
                        {pending ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                </div>
            </form>
        </div>
    )
}

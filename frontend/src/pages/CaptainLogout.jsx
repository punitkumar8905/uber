import { useEffect } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'

// FIX: captain home logout icon pointed at /captain-home, so it never logged out.
const CaptainLogout = () => {
    const token = localStorage.getItem('token')
    const navigate = useNavigate()

    useEffect(() => {
        axios.get(`${import.meta.env.VITE_BASE_URL}/captains/logout`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }).catch((error) => {
            console.error('Error logging out:', error)
        }).finally(() => {
            localStorage.removeItem('token')
            navigate('/captain-login')
        })
    }, [navigate, token])

    return (
        <div>Logging out...</div>
    )
}

export default CaptainLogout

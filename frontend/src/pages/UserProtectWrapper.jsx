
import { Navigate } from 'react-router-dom'
import { UserDataContext } from '../context/UserContext';
import axios from 'axios';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext, useEffect } from 'react';

const UserProtectWrapper = ({ children }) => {
    const token = localStorage.getItem('token')
        const navigate = useNavigate();
        const { setUser } = useContext(UserDataContext);
        const [ isLoading, setIsLoading ] = useState(true);

    useEffect(() => {
        if (!token) return

        let cancelled = false

        // FIX: this call used to run during render, so every setState fetched the profile again.
        // Profile is { user }. Reading it wrong set user to undefined and Home crashed on user._id.
        axios.get(`${import.meta.env.VITE_BASE_URL}/users/profile`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }).then( response => {
            if (cancelled) return
            const profile = response.data?.user || response.data
            if (response.status === 200 && profile?._id) {
                setUser(profile);
                setIsLoading(false);
                return
            }
            localStorage.removeItem('token')
            navigate('/login')
        }).catch(error => {
            console.error('Error fetching user profile:', error);
            localStorage.removeItem('token');
            if (!cancelled) navigate('/login');
        });

        return () => {
            cancelled = true
        }
    }, [ token, navigate, setUser ])

    if (!token) {
        return <Navigate to="/login" replace />
    }

    if(isLoading){
        return <div>Loading...</div>
    }

    return children
}

export default UserProtectWrapper


import { Navigate } from 'react-router-dom'
import { CaptainDataContext } from '../context/CaptainContext';
import axios from 'axios';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext, useEffect } from 'react';


const CaptainProtectWrapper = ({ children }) => {
    const token = localStorage.getItem('token')
    const navigate = useNavigate();
    const { setCaptain } = useContext(CaptainDataContext);
    const [ isLoading, setIsLoading ] = useState(true);

    useEffect(() => {
        if (!token) return

        let cancelled = false

        // FIX: profile was requested on every render. A null captain then crashed CaptainDetails.
        axios.get(`${import.meta.env.VITE_BASE_URL}/captains/profile`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }).then( response => {
            if (cancelled) return
            const profile = response.data?.captain
            if (response.status === 200 && profile?._id) {
                setCaptain(profile);
                setIsLoading(false);
                return
            }
            localStorage.removeItem('token')
            navigate('/captain-login')
        }).catch(error => {
            console.error('Error fetching captain profile:', error);
            localStorage.removeItem('token');
            if (!cancelled) navigate('/captain-login');
        });

        return () => {
            cancelled = true
        }
    }, [ token, navigate, setCaptain ])

    if (!token) {
        return <Navigate to="/captain-login" replace />
    }

    if(isLoading){
        return <div>Loading...</div>
    }


    return children
}

export default CaptainProtectWrapper

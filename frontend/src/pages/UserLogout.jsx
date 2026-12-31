import React, { useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

export const UserLogout = () => {

    const token = localStorage.getItem('token');
    const navigate = useNavigate();

    useEffect(() => {
        // FIX: logout request was in the render body, so it fired again on every update.
        axios.get(`${import.meta.env.VITE_BASE_URL}/users/logout`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
        .then((response) => {
            if(response.status === 200){
                 localStorage.removeItem('token');
            }
            localStorage.removeItem('userData');
            navigate('/login');
        })
        .catch((error) => {
            console.error('Error logging out:', error);
            localStorage.removeItem('token');
            navigate('/login');
        });
    }, [navigate, token])

    return (
        <div>UserLogout</div>
    )

}


export default UserLogout;

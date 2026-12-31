import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import CaptainDetails from '../components/CaptainDetails'
import RidePopUp from '../components/RidePopUp'
import { useGSAP } from '@gsap/react'
import ConfirmRidePopUp from '../components/ConfirmRidePopUp'
import { useEffect, useContext } from 'react'
import { SocketContext } from '../context/SocketContext'
import { CaptainDataContext } from '../context/CaptainContext'
import axios from 'axios'
import { slidePanel } from '../utils/slidePanel'
import LiveTracking from '../components/LiveTracking'

const CaptainHome = () => {

    const [ ridePopupPanel, setRidePopupPanel ] = useState(false)
    const [ confirmRidePopupPanel, setConfirmRidePopupPanel ] = useState(false)
    const [ isConfirmingRide, setIsConfirmingRide ] = useState(false)
    const [ rideError, setRideError ] = useState('')

    const ridePopupPanelRef = useRef(null)
    const confirmRidePopupPanelRef = useRef(null)
    const [ ride, setRide ] = useState(null)

    const { socket, authenticateSocket } = useContext(SocketContext)
    const { captain } = useContext(CaptainDataContext)

    useEffect(() => {
        // FIX: captain._id crashed when profile was null, and the new-ride listener stacked every render.
        if (!captain?._id) return

        const stopAuthentication = authenticateSocket('captain', captain._id)
        const updateLocation = () => {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(position => {

                    socket.emit('update-location-captain', {
                        userId: captain._id,
                        location: {
                            ltd: position.coords.latitude,
                            lng: position.coords.longitude
                        }
                    })
                })
            }
        }

        const locationInterval = setInterval(updateLocation, 10000)
        updateLocation()

        const onNewRide = (data) => {
            setRide(data)
            setRideError('')
            setRidePopupPanel(true)
        }
        socket.on('new-ride', onNewRide)

        return () => {
            clearInterval(locationInterval)
            stopAuthentication()
            socket.off('new-ride', onNewRide)
        }
    }, [ captain, socket, authenticateSocket ])

    async function confirmRide() {
        if (!ride?._id || isConfirmingRide) return
        setIsConfirmingRide(true)
        setRideError('')
        try {
            const response = await axios.post(`${import.meta.env.VITE_BASE_URL}/rides/confirm`, {
                rideId: ride._id,
            }, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`
                }
            })

            setRide(response.data)
            setRidePopupPanel(false)
            setConfirmRidePopupPanel(true)
        } catch (error) {
            setRideError(error.response?.data?.message || 'Unable to accept this ride. Please try again.')
        } finally {
            setIsConfirmingRide(false)
        }
    }


    // FIX: Tailwind v4 translate-y-full blocked GSAP, so the ride popup never slid up.
    useGSAP(function () {
        slidePanel(ridePopupPanelRef.current, ridePopupPanel)
    }, [ ridePopupPanel ])

    useGSAP(function () {
        slidePanel(confirmRidePopupPanelRef.current, confirmRidePopupPanel)
    }, [ confirmRidePopupPanel ])

    return (
        <div className='h-screen'>
            <div className='fixed p-6 top-0 flex items-center justify-between w-screen z-20'>
                <img className='w-16' src="https://upload.wikimedia.org/wikipedia/commons/c/cc/Uber_logo_2018.png" alt="" />
                {/* FIX: this icon linked back to captain-home, so logout did nothing. */}
                <Link to='/captain-logout' className=' h-10 w-10 bg-white flex items-center justify-center rounded-full'>
                    <i className="text-lg font-medium ri-logout-box-r-line"></i>
                </Link>
            </div>
            <div className='h-3/5'>
                {/* FIX: external gif often failed to load, leaving a blank map area. */}
                <LiveTracking />
            </div>
            <div className='h-2/5 p-6'>
                <CaptainDetails />
            </div>
            <div ref={ridePopupPanelRef} className='fixed w-full z-10 bottom-0 max-h-[85vh] overflow-y-auto translate-y-full bg-white px-3 py-10 pt-12'>
                <RidePopUp
                    ride={ride}
                    error={rideError}
                    isConfirming={isConfirmingRide}
                    setRidePopupPanel={setRidePopupPanel}
                    setConfirmRidePopupPanel={setConfirmRidePopupPanel}
                    confirmRide={confirmRide}
                />
            </div>
            <div ref={confirmRidePopupPanelRef} className='fixed w-full h-screen z-20 bottom-0 overflow-y-auto translate-y-full bg-white px-3 py-10 pt-12'>
                <ConfirmRidePopUp
                    ride={ride}
                    setConfirmRidePopupPanel={setConfirmRidePopupPanel} setRidePopupPanel={setRidePopupPanel} />
            </div>
        </div>
    )
}

export default CaptainHome
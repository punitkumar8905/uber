import React, { useEffect, useState } from "react";

const LiveTracking = () => {
    // FIX: this used to be an empty gray box. No Google Maps key is configured, so an OSM embed is used.
    const [ mapSrc, setMapSrc ] = useState('https://www.openstreetmap.org/export/embed.html?bbox=77.05%2C28.45%2C77.35%2C28.75&layer=mapnik')

    useEffect(() => {
        if (!navigator.geolocation) return

        navigator.geolocation.getCurrentPosition((position) => {
            const { latitude, longitude } = position.coords
            const delta = 0.05
            setMapSrc(`https://www.openstreetmap.org/export/embed.html?bbox=${longitude - delta}%2C${latitude - delta}%2C${longitude + delta}%2C${latitude + delta}&layer=mapnik&marker=${latitude}%2C${longitude}`)
        })
    }, [])

    return (
        <iframe
            title="Live Tracking Map"
            className="h-full w-full border-0"
            src={mapSrc}
        />
    );
};

export default LiveTracking;

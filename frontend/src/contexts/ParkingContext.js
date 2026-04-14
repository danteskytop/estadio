import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ParkingContext = createContext(null);

export const useParking = () => {
    const context = useContext(ParkingContext);
    if (!context) {
        throw new Error('useParking must be used within a ParkingProvider');
    }
    return context;
};

export const ParkingProvider = ({ children }) => {
    const [parkingStatus, setParkingStatus] = useState({
        capacity: 1500,
        occupied: 0,
        available: 1500,
        is_closed: false
    });
    const [loading, setLoading] = useState(true);

    const fetchParkingStatus = useCallback(async () => {
        try {
            const response = await axios.get(`${API}/parking/status`);
            setParkingStatus(response.data);
        } catch (error) {
            console.error('Error fetching parking status:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchParkingStatus();
        // Poll every 10 seconds for real-time updates
        const interval = setInterval(fetchParkingStatus, 10000);
        return () => clearInterval(interval);
    }, [fetchParkingStatus]);

    const refreshStatus = () => {
        fetchParkingStatus();
    };

    return (
        <ParkingContext.Provider value={{ parkingStatus, loading, refreshStatus }}>
            {children}
        </ParkingContext.Provider>
    );
};

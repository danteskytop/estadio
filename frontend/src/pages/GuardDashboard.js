import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Html5Qrcode } from 'html5-qrcode';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Input } from '../components/ui/input';
import { useAuth } from '../contexts/AuthContext';
import { useParking } from '../contexts/ParkingContext';
import { 
    QrCode, Camera, CheckCircle, XCircle, AlertTriangle, 
    Car, User, LogOut, Loader2, X, ParkingCircle 
} from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const GuardDashboard = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { parkingStatus, refreshStatus } = useParking();
    const [scanning, setScanning] = useState(false);
    const [scanResult, setScanResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [manualTicketId, setManualTicketId] = useState('');
    const scannerRef = useRef(null);
    const html5QrCodeRef = useRef(null);

    useEffect(() => {
        return () => {
            stopScanner();
        };
    }, []);

    const startScanner = async () => {
        try {
            setScanResult(null);
            setScanning(true);

            // Wait for DOM update
            await new Promise(resolve => setTimeout(resolve, 100));

            const html5QrCode = new Html5Qrcode("qr-reader");
            html5QrCodeRef.current = html5QrCode;

            await html5QrCode.start(
                { facingMode: "environment" },
                {
                    fps: 10,
                    qrbox: { width: 250, height: 250 },
                },
                (decodedText) => {
                    handleScan(decodedText);
                    stopScanner();
                },
                (errorMessage) => {
                    // Ignore scan errors (no QR found in frame)
                }
            );
        } catch (error) {
            console.error('Error starting scanner:', error);
            toast.error('Could not access camera. Try manual entry.');
            setScanning(false);
        }
    };

    const stopScanner = async () => {
        if (html5QrCodeRef.current) {
            try {
                await html5QrCodeRef.current.stop();
                html5QrCodeRef.current = null;
            } catch (error) {
                console.error('Error stopping scanner:', error);
            }
        }
        setScanning(false);
    };

    const handleScan = async (ticketId) => {
        setLoading(true);
        try {
            const response = await axios.post(
                `${API}/tickets/${ticketId}/verify`,
                {},
                { withCredentials: true }
            );
            setScanResult(response.data);
        } catch (error) {
            setScanResult({
                valid: false,
                status: 'error',
                message: error.response?.data?.detail || 'Error al verificar el ticket'
            });
        } finally {
            setLoading(false);
        }
    };

    const handleManualVerify = () => {
        if (manualTicketId.trim()) {
            handleScan(manualTicketId.trim());
        }
    };

    const handleAllowAccess = async () => {
        if (!scanResult?.ticket?.id) return;
        
        setLoading(true);
        try {
            await axios.post(
                `${API}/tickets/${scanResult.ticket.id}/allow-access`,
                {},
                { withCredentials: true }
            );
            toast.success('¡Acceso concedido!');
            refreshStatus();
            setScanResult({
                ...scanResult,
                accessGranted: true
            });
        } catch (error) {
            toast.error(error.response?.data?.detail || 'Error al conceder acceso');
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const resetScan = () => {
        setScanResult(null);
        setManualTicketId('');
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'valid': return 'bg-green-500';
            case 'already_used': return 'bg-orange-500';
            case 'unpaid': return 'bg-yellow-500';
            default: return 'bg-red-500';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'valid': return <CheckCircle className="w-16 h-16 text-white" />;
            case 'already_used': return <AlertTriangle className="w-16 h-16 text-white" />;
            default: return <XCircle className="w-16 h-16 text-white" />;
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 text-white page-transition" data-testid="guard-dashboard">
            {/* Header */}
            <header className="bg-slate-800 border-b border-slate-700 px-4 py-3">
                <div className="flex items-center justify-between max-w-lg mx-auto">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                            <QrCode className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="font-bold font-heading">Panel del Guardia</h1>
                            <p className="text-xs text-slate-400">{user?.name}</p>
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleLogout}
                        className="text-slate-400 hover:text-white hover:bg-slate-700"
                        data-testid="guard-logout-btn"
                    >
                        <LogOut className="w-5 h-5" />
                    </Button>
                </div>
            </header>

            <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
                {/* Parking Status */}
                <Card className="bg-slate-800 border-slate-700">
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <ParkingCircle className="w-8 h-8 text-blue-400" />
                                <div>
                                    <p className="text-sm text-slate-400">Espacios Disponibles</p>
                                    <p className="text-2xl font-bold text-white" data-testid="guard-available-spaces">
                                        {parkingStatus.available}
                                        <span className="text-sm text-slate-500 font-normal"> / {parkingStatus.capacity}</span>
                                    </p>
                                </div>
                            </div>
                            <Badge 
                                variant={parkingStatus.is_closed ? "destructive" : "default"}
                                className={parkingStatus.is_closed ? "bg-red-600" : "bg-green-600"}
                                data-testid="guard-parking-status-badge"
                            >
                                {parkingStatus.is_closed ? 'CERRADO' : 'ABIERTO'}
                            </Badge>
                        </div>
                    </CardContent>
                </Card>

                {/* Scanner Section */}
                {!scanResult && (
                    <Card className="bg-slate-800 border-slate-700 overflow-hidden">
                        <CardContent className="p-0">
                            {scanning ? (
                                <div className="relative">
                                    <div id="qr-reader" ref={scannerRef} className="w-full aspect-square bg-black" />
                                    
                                    {/* Scanner Overlay */}
                                    <div className="absolute inset-0 pointer-events-none">
                                        <div className="absolute inset-0 border-[60px] border-black/60" />
                                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64">
                                            {/* Corner Brackets */}
                                            <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-blue-500" />
                                            <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-blue-500" />
                                            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-blue-500" />
                                            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-blue-500" />
                                            
                                            {/* Scan Line Animation */}
                                            <div className="absolute inset-x-0 h-1 bg-blue-500 animate-scan shadow-[0_0_20px_rgba(59,130,246,0.8)]" />
                                        </div>
                                    </div>
                                    
                                    <Button
                                        onClick={stopScanner}
                                        className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-red-600 hover:bg-red-700"
                                        data-testid="stop-scanner-btn"
                                    >
                                        <X className="w-4 h-4 mr-2" />
                                        Detener Escáner
                                    </Button>
                                </div>
                            ) : (
                                <div className="p-6 space-y-4">
                                    <Button
                                        onClick={startScanner}
                                        className="w-full h-32 bg-blue-600 hover:bg-blue-700 flex-col gap-3"
                                        data-testid="start-scanner-btn"
                                    >
                                        <Camera className="w-12 h-12" />
                                        <span className="text-lg font-semibold">Escanear Código QR</span>
                                    </Button>

                                    <div className="relative">
                                        <div className="absolute inset-0 flex items-center">
                                            <div className="w-full border-t border-slate-600" />
                                        </div>
                                        <div className="relative flex justify-center text-sm">
                                            <span className="px-2 bg-slate-800 text-slate-400">o ingresar manualmente</span>
                                        </div>
                                    </div>

                                    <div className="flex gap-2">
                                        <Input
                                            placeholder="Ingresar ID del ticket"
                                            value={manualTicketId}
                                            onChange={(e) => setManualTicketId(e.target.value)}
                                            className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-400"
                                            data-testid="manual-ticket-input"
                                        />
                                        <Button
                                            onClick={handleManualVerify}
                                            disabled={!manualTicketId.trim() || loading}
                                            className="bg-slate-600 hover:bg-slate-500"
                                            data-testid="manual-verify-btn"
                                        >
                                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verificar'}
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Scan Result */}
                {scanResult && (
                    <Card className={`${getStatusColor(scanResult.status)} border-0 overflow-hidden`} data-testid="scan-result-card">
                        <CardContent className="p-6">
                            <div className="text-center mb-6">
                                <div className="w-24 h-24 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-4">
                                    {scanResult.accessGranted ? (
                                        <CheckCircle className="w-16 h-16 text-white" />
                                    ) : (
                                        getStatusIcon(scanResult.status)
                                    )}
                                </div>
                                <h2 className="text-2xl font-bold font-heading" data-testid="scan-status-title">
                                    {scanResult.accessGranted ? 'Acceso Concedido' : scanResult.message}
                                </h2>
                            </div>

                            {scanResult.ticket && (
                                <div className="bg-white/10 rounded-lg p-4 space-y-3 mb-6">
                                    <div className="flex items-center gap-3">
                                        <User className="w-5 h-5 opacity-70" />
                                        <div>
                                            <p className="text-xs opacity-70 uppercase">Nombre</p>
                                            <p className="font-semibold" data-testid="result-name">{scanResult.ticket.full_name}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <Car className="w-5 h-5 opacity-70" />
                                        <div>
                                            <p className="text-xs opacity-70 uppercase">Placa</p>
                                            <p className="font-mono text-xl font-bold tracking-widest" data-testid="result-plate">
                                                {scanResult.ticket.license_plate}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3">
                                {scanResult.valid && !scanResult.accessGranted && (
                                    <Button
                                        onClick={handleAllowAccess}
                                        disabled={loading}
                                        className="w-full h-14 bg-white text-green-700 hover:bg-white/90 font-bold text-lg"
                                        data-testid="allow-access-btn"
                                    >
                                        {loading ? (
                                            <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                        ) : (
                                            <CheckCircle className="w-5 h-5 mr-2" />
                                        )}
                                        Permitir Acceso
                                    </Button>
                                )}
                                
                                <Button
                                    onClick={resetScan}
                                    variant="outline"
                                    className="w-full border-white/30 text-white hover:bg-white/10"
                                    data-testid="scan-another-btn"
                                >
                                    <QrCode className="w-4 h-4 mr-2" />
                                    Escanear Otro
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
};

export default GuardDashboard;

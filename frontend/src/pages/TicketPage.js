import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Badge } from '../components/ui/badge';
import { Download, Car, User, CheckCircle, XCircle, ArrowLeft, Clock } from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const TicketPage = () => {
    const { ticketId } = useParams();
    const navigate = useNavigate();
    const qrRef = useRef(null);
    const [ticket, setTicket] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchTicket();
    }, [ticketId]);

    const fetchTicket = async () => {
        try {
            const response = await axios.get(`${API}/tickets/${ticketId}`);
            setTicket(response.data);
            
            // If payment not completed, redirect to payment page
            if (response.data.payment_status !== 'completed') {
                navigate(`/payment/${ticketId}`);
            }
        } catch (err) {
            setError('Ticket no encontrado');
            toast.error('Ticket no encontrado');
        } finally {
            setLoading(false);
        }
    };

    const downloadQR = () => {
        const svg = qrRef.current?.querySelector('svg');
        if (!svg) return;

        const svgData = new XMLSerializer().serializeToString(svg);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        img.onload = () => {
            canvas.width = img.width * 2;
            canvas.height = img.height * 2;
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            
            const link = document.createElement('a');
            link.download = `estacionamiento-qr-${ticket.license_plate}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        };
        
        img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
        toast.success('¡Código QR descargado!');
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-blue-800 to-slate-900">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
            </div>
        );
    }

    if (error || !ticket) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
                <Card className="max-w-md w-full border-slate-200">
                    <CardContent className="pt-6">
                        <Alert variant="destructive">
                            <XCircle className="h-4 w-4" />
                            <AlertDescription>{error || 'Ticket no encontrado'}</AlertDescription>
                        </Alert>
                        <Button
                            variant="outline"
                            className="w-full mt-4"
                            onClick={() => navigate('/')}
                        >
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Volver al Registro
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const isUsed = ticket.status === 'used';

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-slate-900 flex items-center justify-center p-6 page-transition">
            <div className="w-full max-w-md">
                {/* Success Header */}
                <div className="text-center mb-6">
                    <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle className="w-10 h-10 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-white font-heading">
                        {isUsed ? 'Ticket Utilizado' : '¡Pago Exitoso!'}
                    </h1>
                    <p className="text-blue-200 mt-1">
                        {isUsed ? 'Este código QR ya ha sido escaneado' : 'Su código QR está listo'}
                    </p>
                </div>

                {/* QR Ticket Card */}
                <Card className={`glass-card overflow-hidden ${isUsed ? 'opacity-75' : ''}`} data-testid="ticket-card">
                    <CardContent className="p-6">
                        {/* Status Badge */}
                        <div className="flex justify-between items-center mb-4">
                            <Badge 
                                variant={isUsed ? "secondary" : "default"}
                                className={isUsed ? "bg-slate-200 text-slate-600" : "bg-green-100 text-green-700"}
                                data-testid="ticket-status-badge"
                            >
                                {isUsed ? 'Usado' : 'Activo'}
                            </Badge>
                            <span className="text-xs text-slate-500 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                Un solo uso
                            </span>
                        </div>

                        {/* QR Code */}
                        <div 
                            ref={qrRef}
                            className={`flex justify-center p-4 bg-white rounded-lg mb-6 ${isUsed ? 'opacity-50 grayscale' : ''}`}
                            data-testid="qr-code-container"
                        >
                            <QRCodeSVG 
                                value={ticketId}
                                size={200}
                                level="H"
                                includeMargin={true}
                            />
                        </div>

                        {isUsed && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <div className="bg-red-500/90 text-white px-6 py-2 rounded-full font-bold text-lg transform -rotate-12">
                                    YA UTILIZADO
                                </div>
                            </div>
                        )}

                        {/* User Details */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                <User className="w-5 h-5 text-slate-500" />
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider">Nombre</p>
                                    <p className="font-semibold text-slate-900" data-testid="ticket-name">{ticket.full_name}</p>
                                </div>
                            </div>
                            
                            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                <Car className="w-5 h-5 text-slate-500" />
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider">Placa</p>
                                    <p className="font-mono text-xl font-bold tracking-widest text-slate-900" data-testid="ticket-plate">
                                        {ticket.license_plate}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Download Button */}
                        {!isUsed && (
                            <Button
                                data-testid="download-qr-btn"
                                onClick={downloadQR}
                                className="w-full mt-6 h-12 bg-blue-600 hover:bg-blue-700 font-semibold"
                            >
                                <Download className="mr-2 h-5 w-5" />
                                Descargar Código QR
                            </Button>
                        )}
                    </CardContent>
                </Card>

                {/* Instructions */}
                <div className="mt-6 text-center text-sm text-blue-200">
                    <p className="font-medium">Cómo usar:</p>
                    <p className="mt-1 text-blue-300">
                        Muestre este código QR al guardia de seguridad en la entrada del estacionamiento
                    </p>
                </div>

                <Button
                    variant="ghost"
                    className="w-full mt-6 text-blue-200 hover:text-white hover:bg-white/10"
                    onClick={() => navigate('/')}
                >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Registrar Otro Vehículo
                </Button>
            </div>
        </div>
    );
};

export default TicketPage;

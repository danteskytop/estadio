import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { CheckCircle, XCircle, Loader2, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const PaymentSuccessPage = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const sessionId = searchParams.get('session_id');
    const ticketId = searchParams.get('ticket_id');
    const [status, setStatus] = useState('checking'); // checking, success, failed, expired
    const [error, setError] = useState('');
    const pollingRef = useRef(0);
    const processedRef = useRef(false);

    useEffect(() => {
        if (!sessionId) {
            setStatus('failed');
            setError('Sesión de pago no encontrada');
            return;
        }
        pollPaymentStatus();
    }, [sessionId]);

    const pollPaymentStatus = async () => {
        const maxAttempts = 15;
        const pollInterval = 3000;

        if (pollingRef.current >= maxAttempts) {
            setStatus('failed');
            setError('Tiempo de espera agotado. Su pago puede haber sido procesado. Verifique su ticket.');
            return;
        }

        try {
            const response = await axios.get(`${API}/checkout/status/${sessionId}`);
            const data = response.data;

            if (data.payment_status === 'paid' || data.payment_status === 'completed') {
                if (!processedRef.current) {
                    processedRef.current = true;
                    setStatus('success');
                    toast.success('¡Pago completado exitosamente!');
                    
                    const resolvedTicketId = data.ticket_id || ticketId;
                    setTimeout(() => {
                        navigate(`/ticket/${resolvedTicketId}`);
                    }, 2000);
                }
                return;
            } else if (data.status === 'expired') {
                setStatus('expired');
                setError('La sesión de pago expiró. Por favor, inténtelo de nuevo.');
                return;
            }

            // Continue polling
            pollingRef.current += 1;
            setTimeout(pollPaymentStatus, pollInterval);
        } catch (err) {
            console.error('Error verificando pago:', err);
            pollingRef.current += 1;
            setTimeout(pollPaymentStatus, pollInterval);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 page-transition">
            <div className="w-full max-w-md">
                <Card className="border-slate-200 shadow-lg">
                    <CardContent className="p-8 text-center">
                        {status === 'checking' && (
                            <div data-testid="payment-checking">
                                <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                    <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                                </div>
                                <h2 className="text-2xl font-bold font-heading text-slate-900 mb-2">
                                    Verificando Pago...
                                </h2>
                                <p className="text-slate-500">
                                    Estamos confirmando su pago. Por favor, espere un momento.
                                </p>
                            </div>
                        )}

                        {status === 'success' && (
                            <div data-testid="payment-success">
                                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                    <CheckCircle className="w-12 h-12 text-green-600" />
                                </div>
                                <h2 className="text-2xl font-bold font-heading text-green-700 mb-2">
                                    ¡Pago Exitoso!
                                </h2>
                                <p className="text-slate-500">
                                    Redirigiendo a su código QR...
                                </p>
                            </div>
                        )}

                        {(status === 'failed' || status === 'expired') && (
                            <div data-testid="payment-failed">
                                <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                    <XCircle className="w-12 h-12 text-red-600" />
                                </div>
                                <h2 className="text-2xl font-bold font-heading text-red-700 mb-2">
                                    {status === 'expired' ? 'Sesión Expirada' : 'Error en el Pago'}
                                </h2>
                                <p className="text-slate-500 mb-6">
                                    {error}
                                </p>
                                {ticketId && (
                                    <Button
                                        onClick={() => navigate(`/payment/${ticketId}`)}
                                        className="w-full h-12 bg-blue-600 hover:bg-blue-700"
                                        data-testid="retry-payment-btn"
                                    >
                                        Intentar de Nuevo
                                    </Button>
                                )}
                                <Button
                                    variant="ghost"
                                    className="w-full mt-3 text-slate-500"
                                    onClick={() => navigate('/')}
                                >
                                    <ArrowLeft className="mr-2 h-4 w-4" />
                                    Volver al Inicio
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};

export default PaymentSuccessPage;

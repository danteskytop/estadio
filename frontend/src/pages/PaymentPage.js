import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Separator } from '../components/ui/separator';
import { CreditCard, Car, User, Loader2, XCircle, ArrowLeft, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const PaymentPage = () => {
    const { ticketId } = useParams();
    const navigate = useNavigate();
    const [ticket, setTicket] = useState(null);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchTicket();
    }, [ticketId]);

    const fetchTicket = async () => {
        try {
            const response = await axios.get(`${API}/tickets/${ticketId}`);
            setTicket(response.data);
            
            if (response.data.payment_status === 'completed') {
                navigate(`/ticket/${ticketId}`);
            }
        } catch (err) {
            setError('Ticket no encontrado');
            toast.error('Ticket no encontrado');
        } finally {
            setLoading(false);
        }
    };

    const handleStripePayment = async () => {
        setProcessing(true);
        setError('');
        
        try {
            const originUrl = window.location.origin;
            const response = await axios.post(`${API}/checkout/session`, {
                ticket_id: ticketId,
                origin_url: originUrl
            });
            
            // Redirect to Stripe Checkout
            if (response.data.url) {
                window.location.href = response.data.url;
            } else {
                throw new Error('No se recibió URL de pago');
            }
        } catch (err) {
            const message = err.response?.data?.detail || 'Error al iniciar el pago. Por favor, inténtelo de nuevo.';
            setError(message);
            toast.error(message);
            setProcessing(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (error && !ticket) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
                <Card className="max-w-md w-full border-slate-200">
                    <CardContent className="pt-6">
                        <Alert variant="destructive">
                            <XCircle className="h-4 w-4" />
                            <AlertDescription>{error}</AlertDescription>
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

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 page-transition">
            <div className="w-full max-w-md">
                <Card className="border-slate-200 shadow-lg">
                    <CardHeader className="text-center pb-2">
                        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <CreditCard className="w-8 h-8 text-blue-600" />
                        </div>
                        <CardTitle className="text-2xl font-heading">Completar Pago</CardTitle>
                        <CardDescription>Revise sus datos y proceda con el pago</CardDescription>
                    </CardHeader>
                    
                    <CardContent className="space-y-6">
                        {error && (
                            <Alert variant="destructive">
                                <XCircle className="h-4 w-4" />
                                <AlertDescription>{error}</AlertDescription>
                            </Alert>
                        )}

                        {/* User Info Summary */}
                        <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                            <div className="flex items-center gap-3">
                                <User className="w-5 h-5 text-slate-500" />
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider">Nombre</p>
                                    <p className="font-medium text-slate-900" data-testid="payment-name">{ticket?.full_name}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <Car className="w-5 h-5 text-slate-500" />
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider">Placa</p>
                                    <p className="font-mono text-lg font-semibold tracking-widest text-slate-900" data-testid="payment-plate">
                                        {ticket?.license_plate}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <Separator />

                        {/* Price Breakdown */}
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600">Tarifa de Estacionamiento</span>
                                <span className="font-medium">$10.00</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600">Cargo por Servicio</span>
                                <span className="font-medium">$1.50</span>
                            </div>
                            <Separator className="my-2" />
                            <div className="flex justify-between text-lg font-semibold">
                                <span>Total</span>
                                <span className="text-blue-600">$11.50</span>
                            </div>
                        </div>

                        {/* Stripe Payment Button */}
                        <Button
                            data-testid="pay-now-btn"
                            onClick={handleStripePayment}
                            disabled={processing}
                            className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-lg font-semibold"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                    Redirigiendo a Stripe...
                                </>
                            ) : (
                                <>
                                    <CreditCard className="mr-2 h-5 w-5" />
                                    Pagar $11.50
                                </>
                            )}
                        </Button>

                        {/* Security Note */}
                        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
                            <ShieldCheck className="w-4 h-4" />
                            <span>Pago seguro procesado por Stripe</span>
                        </div>
                    </CardContent>
                </Card>

                <Button
                    variant="ghost"
                    className="w-full mt-4 text-slate-500 hover:text-slate-700"
                    onClick={() => navigate('/')}
                    disabled={processing}
                >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Volver al Registro
                </Button>
            </div>
        </div>
    );
};

export default PaymentPage;

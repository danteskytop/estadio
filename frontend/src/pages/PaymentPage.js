import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Separator } from '../components/ui/separator';
import { CreditCard, Car, User, Loader2, CheckCircle, XCircle, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const PaymentPage = () => {
    const { ticketId } = useParams();
    const navigate = useNavigate();
    const [ticket, setTicket] = useState(null);
    const [loading, setLoading] = useState(true);
    const [paymentStatus, setPaymentStatus] = useState('idle'); // idle, processing, success, failed
    const [error, setError] = useState('');

    useEffect(() => {
        fetchTicket();
    }, [ticketId]);

    const fetchTicket = async () => {
        try {
            const response = await axios.get(`${API}/tickets/${ticketId}`);
            setTicket(response.data);
            
            // If payment already completed, redirect to ticket page
            if (response.data.payment_status === 'completed') {
                navigate(`/ticket/${ticketId}`);
            }
        } catch (err) {
            setError('Ticket not found');
            toast.error('Ticket not found');
        } finally {
            setLoading(false);
        }
    };

    const handlePayment = async () => {
        setPaymentStatus('processing');
        
        // Simulate payment processing delay
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        try {
            await axios.post(`${API}/tickets/${ticketId}/pay`);
            setPaymentStatus('success');
            toast.success('Payment successful!');
            
            // Redirect to ticket page after success animation
            setTimeout(() => {
                navigate(`/ticket/${ticketId}`);
            }, 1500);
        } catch (err) {
            setPaymentStatus('failed');
            toast.error('Payment failed. Please try again.');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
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
                            <AlertDescription>{error || 'Ticket not found'}</AlertDescription>
                        </Alert>
                        <Button
                            variant="outline"
                            className="w-full mt-4"
                            onClick={() => navigate('/')}
                        >
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back to Registration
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
                        <CardTitle className="text-2xl font-heading">Complete Payment</CardTitle>
                        <CardDescription>Review your details and proceed with payment</CardDescription>
                    </CardHeader>
                    
                    <CardContent className="space-y-6">
                        {/* User Info Summary */}
                        <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                            <div className="flex items-center gap-3">
                                <User className="w-5 h-5 text-slate-500" />
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider">Name</p>
                                    <p className="font-medium text-slate-900" data-testid="payment-name">{ticket.full_name}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <Car className="w-5 h-5 text-slate-500" />
                                <div>
                                    <p className="text-xs text-slate-500 uppercase tracking-wider">License Plate</p>
                                    <p className="font-mono text-lg font-semibold tracking-widest text-slate-900" data-testid="payment-plate">
                                        {ticket.license_plate}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <Separator />

                        {/* Price Breakdown */}
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600">Parking Access Fee</span>
                                <span className="font-medium">$10.00</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-600">Service Fee</span>
                                <span className="font-medium">$1.50</span>
                            </div>
                            <Separator className="my-2" />
                            <div className="flex justify-between text-lg font-semibold">
                                <span>Total</span>
                                <span className="text-blue-600">$11.50</span>
                            </div>
                        </div>

                        {/* Payment Button */}
                        {paymentStatus === 'success' ? (
                            <div className="text-center py-6">
                                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <CheckCircle className="w-12 h-12 text-green-600" />
                                </div>
                                <p className="text-lg font-semibold text-green-700">Payment Successful!</p>
                                <p className="text-sm text-slate-500 mt-1">Redirecting to your ticket...</p>
                            </div>
                        ) : paymentStatus === 'failed' ? (
                            <div className="space-y-4">
                                <div className="text-center py-4">
                                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                        <XCircle className="w-10 h-10 text-red-600" />
                                    </div>
                                    <p className="text-lg font-semibold text-red-700">Payment Failed</p>
                                    <p className="text-sm text-slate-500 mt-1">Please try again</p>
                                </div>
                                <Button
                                    data-testid="retry-payment-btn"
                                    onClick={() => setPaymentStatus('idle')}
                                    className="w-full h-12 bg-blue-600 hover:bg-blue-700"
                                >
                                    Try Again
                                </Button>
                            </div>
                        ) : (
                            <Button
                                data-testid="pay-now-btn"
                                onClick={handlePayment}
                                disabled={paymentStatus === 'processing'}
                                className="w-full h-14 bg-blue-600 hover:bg-blue-700 text-lg font-semibold"
                            >
                                {paymentStatus === 'processing' ? (
                                    <>
                                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                        Processing Payment...
                                    </>
                                ) : (
                                    <>
                                        <CreditCard className="mr-2 h-5 w-5" />
                                        Pay $11.50
                                    </>
                                )}
                            </Button>
                        )}

                        {/* Security Note */}
                        <p className="text-xs text-center text-slate-400">
                            Secure payment simulation. No real charges will be made.
                        </p>
                    </CardContent>
                </Card>

                <Button
                    variant="ghost"
                    className="w-full mt-4 text-slate-500 hover:text-slate-700"
                    onClick={() => navigate('/')}
                    disabled={paymentStatus === 'processing'}
                >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Registration
                </Button>
            </div>
        </div>
    );
};

export default PaymentPage;

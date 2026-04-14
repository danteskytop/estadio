import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Alert, AlertDescription } from '../components/ui/alert';
import { useParking } from '../contexts/ParkingContext';
import { Car, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const RegistrationPage = () => {
    const navigate = useNavigate();
    const { parkingStatus } = useParking();
    const [formData, setFormData] = useState({
        full_name: '',
        license_plate: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await axios.post(`${API}/tickets`, formData);
            toast.success('Registration successful!');
            navigate(`/payment/${response.data.id}`);
        } catch (err) {
            const message = err.response?.data?.detail || 'Registration failed. Please try again.';
            setError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    const isParkingUnavailable = parkingStatus.is_closed || parkingStatus.available <= 0;

    return (
        <div className="min-h-screen flex page-transition">
            {/* Left Side - Hero Image */}
            <div 
                className="hidden lg:flex lg:w-1/2 relative bg-cover bg-center"
                style={{
                    backgroundImage: `url('https://images.unsplash.com/photo-1759306840045-6ed06edd8efe?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2MjJ8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBwYXJraW5nJTIwZ2FyYWdlJTIwbGluZXMlMjBhcmNoaXRlY3R1cmV8ZW58MHx8fHwxNzc2MjA2NzI1fDA&ixlib=rb-4.1.0&q=85')`
                }}
            >
                <div className="absolute inset-0 bg-blue-900/50" />
                <div className="relative z-10 flex flex-col justify-center p-12 text-white">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                            <Car className="w-7 h-7" />
                        </div>
                        <span className="text-2xl font-bold font-heading">ParkQR</span>
                    </div>
                    <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight mb-4 font-heading">
                        Smart Parking<br />Access Control
                    </h1>
                    <p className="text-lg text-blue-100 max-w-md">
                        Register your vehicle, make a quick payment, and get instant QR access to our secure parking facility.
                    </p>
                    <div className="mt-8 flex items-center gap-6">
                        <div className="text-center">
                            <div className="text-3xl font-bold">{parkingStatus.available}</div>
                            <div className="text-sm text-blue-200">Spots Available</div>
                        </div>
                        <div className="w-px h-12 bg-white/30" />
                        <div className="text-center">
                            <div className="text-3xl font-bold">{parkingStatus.capacity}</div>
                            <div className="text-sm text-blue-200">Total Capacity</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Side - Form */}
            <div className="flex-1 flex items-center justify-center p-6 bg-slate-50">
                <div className="w-full max-w-md">
                    {/* Mobile Header */}
                    <div className="lg:hidden mb-8 text-center">
                        <div className="flex items-center justify-center gap-2 mb-4">
                            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
                                <Car className="w-6 h-6 text-white" />
                            </div>
                            <span className="text-xl font-bold font-heading text-slate-900">ParkQR</span>
                        </div>
                        <h1 className="text-2xl font-bold font-heading text-slate-900">
                            Register Your Vehicle
                        </h1>
                    </div>

                    {isParkingUnavailable && (
                        <Alert variant="destructive" className="mb-6" data-testid="parking-unavailable-alert">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>
                                {parkingStatus.is_closed 
                                    ? 'Parking is currently closed for new registrations.'
                                    : 'Parking is full. Please try again later.'}
                            </AlertDescription>
                        </Alert>
                    )}

                    <Card className="border-slate-200 shadow-none">
                        <CardHeader className="pb-4">
                            <CardTitle className="text-2xl font-heading hidden lg:block">
                                Register Your Vehicle
                            </CardTitle>
                            <CardDescription>
                                Enter your details to get parking access
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSubmit} className="space-y-6">
                                {error && (
                                    <Alert variant="destructive" data-testid="error-alert">
                                        <AlertCircle className="h-4 w-4" />
                                        <AlertDescription>{error}</AlertDescription>
                                    </Alert>
                                )}

                                <div className="space-y-2">
                                    <Label htmlFor="full_name" className="text-slate-700">
                                        Full Name
                                    </Label>
                                    <Input
                                        id="full_name"
                                        data-testid="full-name-input"
                                        placeholder="John Doe"
                                        value={formData.full_name}
                                        onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                        required
                                        className="h-12 border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                                        disabled={isParkingUnavailable}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="license_plate" className="text-slate-700">
                                        License Plate
                                    </Label>
                                    <Input
                                        id="license_plate"
                                        data-testid="license-plate-input"
                                        placeholder="ABC-1234"
                                        value={formData.license_plate}
                                        onChange={(e) => setFormData({ ...formData, license_plate: e.target.value.toUpperCase() })}
                                        required
                                        className="h-14 border-slate-300 focus:border-blue-500 focus:ring-blue-500 text-2xl font-mono text-center uppercase tracking-widest"
                                        disabled={isParkingUnavailable}
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    data-testid="continue-to-payment-btn"
                                    className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base"
                                    disabled={loading || isParkingUnavailable}
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                            Processing...
                                        </>
                                    ) : (
                                        'Continue to Payment'
                                    )}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <p className="mt-6 text-center text-sm text-slate-500">
                        Staff? <a href="/login" className="text-blue-600 hover:underline font-medium">Login here</a>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default RegistrationPage;

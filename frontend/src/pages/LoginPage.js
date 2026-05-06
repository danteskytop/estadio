import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Alert, AlertDescription } from '../components/ui/alert';
import { useAuth } from '../contexts/AuthContext';
import { Shield, Loader2, AlertCircle, ArrowLeft, Car } from 'lucide-react';
import { toast } from 'sonner';

const LoginPage = () => {
    const navigate = useNavigate();
    const { login, user } = useAuth();
    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // If already logged in, redirect via useEffect
    useEffect(() => {
        if (user) {
            if (user.role === 'admin') {
                navigate('/admin');
            } else {
                navigate('/guard');
            }
        }
    }, [user, navigate]);

    const formatApiError = (detail) => {
        if (detail == null) return "Algo salió mal. Por favor, inténtelo de nuevo.";
        if (typeof detail === "string") return detail;
        if (Array.isArray(detail)) {
            return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
        }
        if (detail && typeof detail.msg === "string") return detail.msg;
        return String(detail);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const userData = await login(formData.email, formData.password);
            toast.success(`¡Bienvenido de nuevo, ${userData.name}!`);
            
            // Redirect based on role
            if (userData.role === 'admin') {
                navigate('/admin');
            } else {
                navigate('/guard');
            }
        } catch (err) {
            const message = formatApiError(err.response?.data?.detail) || err.message;
            setError(message);
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 page-transition">
            <div className="w-full max-w-md">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="flex items-center justify-center gap-2 mb-4">
                        <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                            <Car className="w-7 h-7 text-white" />
                        </div>
                        <span className="text-2xl font-bold font-heading text-slate-900">ParkQR</span>
                    </div>
                    <h1 className="text-2xl font-bold font-heading text-slate-900">Acceso del Personal</h1>
                    <p className="text-slate-500 mt-1">Acceda al sistema de control de estacionamiento</p>
                </div>

                <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-4">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
                            <Shield className="w-6 h-6 text-blue-600" />
                        </div>
                        <CardTitle className="text-center text-xl font-heading">
                            Acceso Seguro
                        </CardTitle>
                        <CardDescription className="text-center">
                            Ingrese sus credenciales para continuar
                        </CardDescription>
                    </CardHeader>
                    
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-5">
                            {error && (
                                <Alert variant="destructive" data-testid="login-error-alert">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertDescription>{error}</AlertDescription>
                                </Alert>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="email" className="text-slate-700">
                                    Correo Electrónico
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    data-testid="login-email-input"
                                    placeholder="personal@estacionamiento.com"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    required
                                    className="h-12 border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password" className="text-slate-700">
                                    Contraseña
                                </Label>
                                <Input
                                    id="password"
                                    type="password"
                                    data-testid="login-password-input"
                                    placeholder="Ingrese su contraseña"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    required
                                    className="h-12 border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                                />
                            </div>

                            <Button
                                type="submit"
                                data-testid="login-submit-btn"
                                className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                                disabled={loading}
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                        Iniciando sesión...
                                    </>
                                ) : (
                                    'Iniciar Sesión'
                                )}
                            </Button>
                        </form>

                        {/* Demo Credentials */}
                        <div className="mt-6 p-4 bg-slate-50 rounded-lg text-sm">
                            <p className="font-medium text-slate-700 mb-2">Credenciales de Prueba:</p>
                            <div className="space-y-1 text-slate-600">
                                <p><span className="font-medium">Admin:</span> admin@parking.com / admin123</p>
                                <p><span className="font-medium">Guardia:</span> guard@parking.com / guard123</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Button
                    variant="ghost"
                    className="w-full mt-4 text-slate-500 hover:text-slate-700"
                    onClick={() => navigate('/')}
                >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Volver al Registro
                </Button>
            </div>
        </div>
    );
};

export default LoginPage;

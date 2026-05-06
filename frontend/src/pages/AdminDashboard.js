import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Switch } from '../components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { useAuth } from '../contexts/AuthContext';
import { useParking } from '../contexts/ParkingContext';
import { 
    Car, ParkingCircle, CheckCircle, Clock, LogOut, 
    AlertTriangle, Ticket, Shield, RefreshCw, Loader2 
} from 'lucide-react';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const AdminDashboard = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { parkingStatus, refreshStatus } = useParking();
    const [stats, setStats] = useState(null);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [toggling, setToggling] = useState(false);

    const fetchData = useCallback(async () => {
        try {
            const [statsRes, logsRes] = await Promise.all([
                axios.get(`${API}/admin/stats`, { withCredentials: true }),
                axios.get(`${API}/admin/logs`, { withCredentials: true })
            ]);
            setStats(statsRes.data);
            setLogs(logsRes.data);
        } catch (error) {
            console.error('Error fetching admin data:', error);
            toast.error('Failed to load dashboard data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
        // Poll every 15 seconds
        const interval = setInterval(fetchData, 15000);
        return () => clearInterval(interval);
    }, [fetchData]);

    const handleToggleParking = async () => {
        setToggling(true);
        try {
            const response = await axios.post(
                `${API}/parking/toggle`,
                {},
                { withCredentials: true }
            );
            toast.success(response.data.is_closed ? 'Estacionamiento cerrado' : 'Estacionamiento abierto');
            refreshStatus();
            fetchData();
        } catch (error) {
            toast.error('Error al cambiar el estado del estacionamiento');
        } finally {
            setToggling(false);
        }
    };

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const formatTime = (isoString) => {
        const date = new Date(isoString);
        return date.toLocaleTimeString('es-ES', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: true 
        });
    };

    const formatDate = (isoString) => {
        const date = new Date(isoString);
        return date.toLocaleDateString('es-ES', { 
            month: 'short', 
            day: 'numeric' 
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    const occupancyPercentage = stats ? Math.round((stats.occupied / stats.capacity) * 100) : 0;

    return (
        <div className="min-h-screen bg-slate-50 page-transition" data-testid="admin-dashboard">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-10">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                            <Shield className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold font-heading text-slate-900">Panel de Administración</h1>
                            <p className="text-sm text-slate-500">Sistema de Control de Estacionamiento</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { fetchData(); refreshStatus(); }}
                            className="text-slate-600"
                            data-testid="refresh-data-btn"
                        >
                            <RefreshCw className="w-4 h-4 mr-2" />
                            Actualizar
                        </Button>
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                            <span>{user?.name}</span>
                            <Badge variant="secondary">Admin</Badge>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleLogout}
                            className="text-slate-500 hover:text-slate-700"
                            data-testid="admin-logout-btn"
                        >
                            <LogOut className="w-5 h-5" />
                        </Button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
                {/* Metrics Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Total Capacity */}
                    <Card className="border-slate-200" data-testid="capacity-card">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500 font-medium">Capacidad Total</p>
                                    <p className="text-3xl font-bold text-slate-900 mt-1" data-testid="total-capacity">
                                        {stats?.capacity || parkingStatus.capacity}
                                    </p>
                                </div>
                                <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center">
                                    <ParkingCircle className="w-6 h-6 text-slate-600" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Occupied Spaces */}
                    <Card className="border-slate-200" data-testid="occupied-card">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500 font-medium">Espacios Ocupados</p>
                                    <p className="text-3xl font-bold text-orange-600 mt-1" data-testid="occupied-spaces">
                                        {stats?.occupied || parkingStatus.occupied}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-1">{occupancyPercentage}% lleno</p>
                                </div>
                                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <Car className="w-6 h-6 text-orange-600" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Available Spaces */}
                    <Card className="border-slate-200" data-testid="available-card">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500 font-medium">Espacios Disponibles</p>
                                    <p className="text-3xl font-bold text-green-600 mt-1" data-testid="available-spaces">
                                        {stats?.available || parkingStatus.available}
                                    </p>
                                </div>
                                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                                    <CheckCircle className="w-6 h-6 text-green-600" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Active Tickets */}
                    <Card className="border-slate-200" data-testid="tickets-card">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500 font-medium">Tickets Activos</p>
                                    <p className="text-3xl font-bold text-blue-600 mt-1" data-testid="active-tickets">
                                        {stats?.active_tickets || 0}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-1">Listos para entrar</p>
                                </div>
                                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                                    <Ticket className="w-6 h-6 text-blue-600" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Controls Section */}
                <Card className="border-slate-200" data-testid="controls-card">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-lg font-heading flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5 text-orange-500" />
                            Controles del Estacionamiento
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className={`p-6 rounded-lg border-2 ${
                            parkingStatus.is_closed 
                                ? 'bg-red-50 border-red-200' 
                                : 'bg-green-50 border-green-200'
                        }`}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg font-semibold text-slate-900">
                                        Estado del Estacionamiento
                                    </h3>
                                    <p className="text-sm text-slate-600 mt-1">
                                        {parkingStatus.is_closed 
                                            ? 'El estacionamiento está cerrado. Los nuevos registros están deshabilitados.'
                                            : 'El estacionamiento está abierto. Aceptando nuevos registros.'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <Badge 
                                        variant={parkingStatus.is_closed ? "destructive" : "default"}
                                        className={`text-sm px-3 py-1 ${
                                            parkingStatus.is_closed 
                                                ? 'bg-red-600' 
                                                : 'bg-green-600'
                                        }`}
                                        data-testid="parking-status-badge"
                                    >
                                        {parkingStatus.is_closed ? 'CERRADO' : 'ABIERTO'}
                                    </Badge>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm text-slate-600">
                                            {parkingStatus.is_closed ? 'Cerrado' : 'Abierto'}
                                        </span>
                                        <Switch
                                            checked={!parkingStatus.is_closed}
                                            onCheckedChange={handleToggleParking}
                                            disabled={toggling}
                                            data-testid="parking-toggle-switch"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Activity Log */}
                <Card className="border-slate-200" data-testid="activity-log-card">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-lg font-heading flex items-center gap-2">
                            <Clock className="w-5 h-5 text-blue-500" />
                            Actividad Reciente
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {logs.length === 0 ? (
                            <div className="text-center py-12 text-slate-500">
                                <Car className="w-12 h-12 mx-auto mb-3 opacity-50" />
                                <p>Aún no hay actividad registrada</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50">
                                            <TableHead className="font-semibold">Estado</TableHead>
                                            <TableHead className="font-semibold">Placa</TableHead>
                                            <TableHead className="font-semibold">Nombre</TableHead>
                                            <TableHead className="font-semibold">Hora</TableHead>
                                            <TableHead className="font-semibold">Guardia</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {logs.map((log) => (
                                            <TableRow key={log.id} className="hover:bg-slate-50">
                                                <TableCell>
                                                    <Badge 
                                                        variant="default" 
                                                        className="bg-green-100 text-green-700"
                                                    >
                                                        Entrada
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <span className="font-mono font-semibold tracking-wider text-slate-900">
                                                        {log.license_plate}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-slate-700">
                                                    {log.full_name}
                                                </TableCell>
                                                <TableCell className="text-slate-500 text-sm">
                                                    <div>{formatTime(log.timestamp)}</div>
                                                    <div className="text-xs text-slate-400">{formatDate(log.timestamp)}</div>
                                                </TableCell>
                                                <TableCell className="text-slate-600">
                                                    {log.guard_name || '-'}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </main>
        </div>
    );
};

export default AdminDashboard;

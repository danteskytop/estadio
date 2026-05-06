import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ParkingProvider } from "./contexts/ParkingContext";
import { Toaster } from "./components/ui/sonner";

// Pages
import RegistrationPage from "./pages/RegistrationPage";
import PaymentPage from "./pages/PaymentPage";
import PaymentSuccessPage from "./pages/PaymentSuccessPage";
import TicketPage from "./pages/TicketPage";
import LoginPage from "./pages/LoginPage";
import GuardDashboard from "./pages/GuardDashboard";
import AdminDashboard from "./pages/AdminDashboard";

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
    const { user, loading } = useAuth();
    
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }
    
    if (!user) {
        return <Navigate to="/login" replace />;
    }
    
    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/login" replace />;
    }
    
    return children;
};

function AppRoutes() {
    return (
        <Routes>
            {/* Public Routes - Driver Flow */}
            <Route path="/" element={<RegistrationPage />} />
            <Route path="/payment/:ticketId" element={<PaymentPage />} />
            <Route path="/payment-success" element={<PaymentSuccessPage />} />
            <Route path="/ticket/:ticketId" element={<TicketPage />} />
            
            {/* Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            
            {/* Protected Routes - Guard */}
            <Route 
                path="/guard" 
                element={
                    <ProtectedRoute allowedRoles={["guard", "admin"]}>
                        <GuardDashboard />
                    </ProtectedRoute>
                } 
            />
            
            {/* Protected Routes - Admin */}
            <Route 
                path="/admin" 
                element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                        <AdminDashboard />
                    </ProtectedRoute>
                } 
            />
            
            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <ParkingProvider>
                    <AppRoutes />
                    <Toaster position="top-right" richColors />
                </ParkingProvider>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;

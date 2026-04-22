import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import AdminDashboard from "./pages/Admin/Dashboard";
import ManufacturerDashboard from "./pages/Manufacturer/Dashboard";
import ConsumerSearch from "./pages/Consumer/Search";
import Layout from "./components/Layout";
import { Toaster } from "react-hot-toast";

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const login = (userData: any, token: string) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <Router>
      <Toaster position="top-right" />
      <Layout user={user} onLogout={logout}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          
          <Route path="/login" element={!user ? <AuthPage type="login" onAuth={login} /> : <Navigate to={`/${user.role}/dashboard`} />} />
          <Route path="/register" element={!user ? <AuthPage type="register" onAuth={login} /> : <Navigate to={`/${user.role}/dashboard`} />} />
          
          {/* Protected Routes */}
          <Route path="/admin/dashboard" element={user?.role === "admin" ? <AdminDashboard /> : <Navigate to="/login" />} />
          <Route path="/manufacturer/dashboard" element={user?.role === "manufacturer" ? <ManufacturerDashboard /> : <Navigate to="/login" />} />
          <Route path="/consumer/dashboard" element={user?.role === "consumer" ? <ConsumerSearch /> : <Navigate to="/login" />} />
          
          {/* Public Search */}
          <Route path="/search" element={<ConsumerSearch />} />
          
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Layout>
    </Router>
  );
}

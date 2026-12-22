import Header from "./components/Header";
import { Routes, Route, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderHistory from "./pages/OrderHistory";
import AdminDashboard from "./pages/AdminDashboard";
import Footer from "./components/Footer";
import { AuthProvider } from "./context/AuthContext";
import Login from "./pages/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

function App() {
    const { pathname } = useLocation();
    const isAdminRoute = pathname.startsWith("/admin");

    return (
        <AuthProvider>
            <>
                {!isAdminRoute && <Header />}

                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/products/:id" element={<ProductDetails />} />
                    <Route path="/cart" element={<Cart />} />
                    <Route
    path="/checkout"
    element={
        <ProtectedRoute allowedRoles={["customer"]}>
            <Checkout />
        </ProtectedRoute>
    }
/>

<Route
    path="/orders"
    element={
        <ProtectedRoute allowedRoles={["customer"]}>
            <OrderHistory />
        </ProtectedRoute>
    }
/>
<Route path="/register" element={<Register />} />
<Route path="/verify-email" element={<VerifyEmail />} />
<Route
    path="/forgot-password"
    element={<ForgotPassword />}
/>

<Route
    path="/reset-password"
    element={<ResetPassword />}
/>

<Route
    path="/admin"
    element={
        <ProtectedRoute allowedRoles={["admin"]}>
            <AdminDashboard />
        </ProtectedRoute>
    }
/>
                    <Route path="/login" element={<Login />} />
                </Routes>

                {!isAdminRoute && <Footer />}
            </>
        </AuthProvider>
    );
}

export default App;
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute({ children, allowedRoles }) {
    const { user, loading } = useAuth();
    const location = useLocation();

    // Wait until the existing session has been checked
    if (loading) {
        return <p>Checking access...</p>;
    }

    // Send unauthenticated visitors to login
    if (!user) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ from: location }}
            />
        );
    }

    // Prevent users from entering pages outside their role
    if (!allowedRoles.includes(user.role)) {
        return (
            <Navigate
                to={user.role === "admin" ? "/admin" : "/"}
                replace
            />
        );
    }

    return children;
}

export default ProtectedRoute;
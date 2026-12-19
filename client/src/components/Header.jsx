import "./Header.css";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

function Header() {
    const { cartItems } = useCart();
    const { user, loading, logout } = useAuth();
    const navigate = useNavigate();

    const [logoutError, setLogoutError] = useState("");

    const cartCount = cartItems.reduce(
        (total, item) => total + item.quantity,
        0
    );

    async function handleLogout() {
        setLogoutError("");

        try {
            await logout();
            navigate("/", { replace: true });
        } catch (error) {
            setLogoutError(error.message || "Could not log out.");
        }
    }

    return (
        <header className="site-header">
            <Link to="/" className="brand">
                BeanSupply
            </Link>

            <nav className="navigation">
                <Link to="/">Home</Link>
                <Link to="/#catalogue">Our Coffee</Link>
            </nav>

            <div className="header-actions">

                {/* Logged-out visitors */}
                {!loading && !user && (
                    <>
                        <Link to="/login" className="login-header-button">
                            Login
                        </Link>

                        <Link to="/register" className="register-header-button">
                            Register
                        </Link>

                        <Link to="/cart" className="cart-button">
                            Cart ({cartCount})
                        </Link>
                    </>
                )}

                {/* Customers */}
                {!loading && user?.role === "customer" && (
                    <>
                        <Link to="/orders" className="my-orders-button">
                            My Orders
                        </Link>

                        <Link to="/cart" className="cart-button">
                            Cart ({cartCount})
                        </Link>

                        <button
                            type="button"
                            className="logout-button"
                            onClick={handleLogout}
                        >
                            Logout
                        </button>
                    </>
                )}

                {/* Administrators */}
                {!loading && user?.role === "admin" && (
                    <>
                        <Link to="/admin" className="admin-header-button">
                            Admin Dashboard
                        </Link>

                        <button
                            type="button"
                            className="logout-button"
                            onClick={handleLogout}
                        >
                            Logout
                        </button>
                    </>
                )}
            </div>

            {logoutError && (
                <p className="header-error" role="alert">
                    {logoutError}
                </p>
            )}
        </header>
    );
}

export default Header;
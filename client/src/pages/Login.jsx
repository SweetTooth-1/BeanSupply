import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Login.css";


function Login() {
    const { login, loading, user } = useAuth();
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setSubmitting(true);

        try {
            const loggedInUser = await login(email.trim(), password);

            navigate(
                loggedInUser.role === "admin" ? "/admin" : "/"
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) {
        return <p className="login-loading">Checking your session...</p>;
    }

   {user && (
    <p className="login-note">
        Currently signed in as {user.email}.
        You can enter another account's credentials to switch accounts.
    </p>
)}

    return (
        <main className="login-page">
            <section className="login-card">
                <p className="login-eyebrow">BEANSUPPLY ACCOUNT</p>

                <h1>Welcome back.</h1>

                <p className="login-description">
                    Sign in to manage your wholesale coffee business.
                </p>

                <form onSubmit={handleSubmit}>
                    <div className="login-field">
                        <label htmlFor="email">Email address</label>
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@business.com"
                            autoComplete="username"
                            required
                        />
                    </div>

                    <div className="login-field">
                        <label htmlFor="password">Password</label>
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            autoComplete="current-password"
                            required
                        />
                    </div>
                    <div className="forgot-password-row">
    <Link to="/forgot-password">
        Forgot password?
    </Link>
</div>

                    {error && (
                        <p className="login-error" role="alert">
                            {error}
                        </p>
                    )}

                    <button
                        className="login-button"
                        type="submit"
                        disabled={submitting}
                    >
                        {submitting ? "Signing in..." : "Sign in"}
                    </button>
                </form>

                <p className="login-note">
                    Secure access for BeanSupply customers and administrators.
                </p>
                <p className="login-description">
    Sign in to manage your wholesale coffee business.
</p>
            </section>
        </main>
    );
    
}

export default Login;
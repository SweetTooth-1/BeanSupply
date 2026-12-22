import { useState } from "react";
import { Link } from "react-router-dom";
import "./ForgotPassword.css";

function ForgotPassword() {
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();

        setLoading(true);
        setMessage("");
        setError("");

        try {
            const csrfResponse = await fetch("/api/auth/csrf", {
                credentials: "include"
            });

            const csrfData = await csrfResponse.json();

            if (!csrfResponse.ok) {
                throw new Error("Could not initialize security.");
            }

            const response = await fetch("/api/auth/forgot-password", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrfData.csrfToken
                },
                body: JSON.stringify({ email: email.trim() })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Could not process your request."
                );
            }

            setMessage(data.message);

        } catch (err) {
            setError(err.message);

        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="forgot-page">
            <section className="forgot-card">
                <p className="forgot-eyebrow">ACCOUNT RECOVERY</p>

                <h1>Forgot your password?</h1>

                <p className="forgot-description">
                    Enter the email address associated with your
                    BeanSupply account. We'll send instructions
                    to reset your password.
                </p>

                <form onSubmit={handleSubmit}>
                    <div className="forgot-field">
                        <label htmlFor="forgot-email">
                            Email address
                        </label>

                        <input
                            id="forgot-email"
                            type="email"
                            value={email}
                            onChange={event => setEmail(event.target.value)}
                            placeholder="you@business.com"
                            autoComplete="email"
                            required
                        />
                    </div>

                    {error && (
                        <p className="forgot-error" role="alert">
                            {error}
                        </p>
                    )}

                    {message && (
                        <p className="forgot-success" role="status">
                            {message}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="forgot-button"
                        disabled={loading}
                    >
                        {loading ? "Sending..." : "Send reset instructions"}
                    </button>
                </form>

                <p className="forgot-footer">
                    Remembered your password?{" "}
                    <Link to="/login">Back to sign in</Link>
                </p>
            </section>
        </main>
    );
}

export default ForgotPassword;
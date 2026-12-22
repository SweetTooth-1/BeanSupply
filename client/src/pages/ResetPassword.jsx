import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import "./ResetPassword.css";

function ResetPassword() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const [token] = useState(
        () => searchParams.get("token") || ""
    );

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState("");

    // Remove the sensitive token from the visible browser URL.
    useEffect(() => {
        if (searchParams.has("token")) {
            navigate("/reset-password", { replace: true });
        }
    }, [navigate, searchParams]);

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");

        if (!token) {
            setError("This password reset link is invalid or missing.");
            return;
        }

        if (password.length < 12 || password.length > 128) {
            setError("Password must contain 12–128 characters.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);

        try {
            const csrfResponse = await fetch("/api/auth/csrf", {
                credentials: "include"
            });

            const csrfData = await csrfResponse.json();

            if (!csrfResponse.ok) {
                throw new Error("Could not initialize security.");
            }

            const response = await fetch("/api/auth/reset-password", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrfData.csrfToken
                },
                body: JSON.stringify({
                    token,
                    password
                })
            });

            const contentType = response.headers.get("content-type") || "";

const data = contentType.includes("application/json")
  ? await response.json()
  : { message: await response.text() };

if (!response.ok) {
  throw new Error(data.message || data.error || "Something went wrong");
}

            setSuccess(true);
            setPassword("");
            setConfirmPassword("");

        } catch (err) {
            setError(err.message);

        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="reset-page">
            <section className="reset-card">
                {success ? (
                    <>
                        <div className="reset-icon">✓</div>

                        <p className="reset-eyebrow">PASSWORD UPDATED</p>

                        <h1>You're back in control.</h1>

                        <p className="reset-description">
                            Your password has been changed successfully.
                            Please sign in using your new password.
                        </p>

                        <Link to="/login" className="reset-button">
                            Continue to Sign in
                        </Link>
                    </>
                ) : (
                    <>
                        <p className="reset-eyebrow">ACCOUNT SECURITY</p>

                        <h1>Create a new password.</h1>

                        <p className="reset-description">
                            Choose a strong password for your BeanSupply account.
                        </p>

                        <form onSubmit={handleSubmit}>
                            <div className="reset-field">
                                <label htmlFor="new-password">
                                    New password
                                </label>

                                <input
                                    id="new-password"
                                    type="password"
                                    value={password}
                                    onChange={event =>
                                        setPassword(event.target.value)
                                    }
                                    placeholder="At least 12 characters"
                                    autoComplete="new-password"
                                    minLength="12"
                                    maxLength="128"
                                    required
                                />
                            </div>

                            <div className="reset-field">
                                <label htmlFor="confirm-new-password">
                                    Confirm new password
                                </label>

                                <input
                                    id="confirm-new-password"
                                    type="password"
                                    value={confirmPassword}
                                    onChange={event =>
                                        setConfirmPassword(event.target.value)
                                    }
                                    placeholder="Enter your password again"
                                    autoComplete="new-password"
                                    minLength="12"
                                    maxLength="128"
                                    required
                                />
                            </div>

                            {error && (
                                <p className="reset-error" role="alert">
                                    {error}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="reset-button"
                                disabled={loading || !token}
                            >
                                {loading ? "Updating password..." : "Reset password"}
                            </button>

                            {!token && (
                                <p className="reset-error">
                                    Open the reset link from your email, or request a new one.
                                </p>
                            )}
                        </form>

                        <p className="reset-note">
                            Your reset link expires after 30 minutes and can only be used once.
                        </p>
                    </>
                )}
            </section>
        </main>
    );
}

export default ResetPassword;
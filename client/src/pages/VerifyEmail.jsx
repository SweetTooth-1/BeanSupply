import { useEffect, useRef, useState } from "react";
import {
    Link,
    useLocation,
    useNavigate,
    useSearchParams
} from "react-router-dom";

import "./VerifyEmail.css";

function VerifyEmail() {
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const tokenFromUrl = searchParams.get("token");

    const [email, setEmail] = useState(
        location.state?.email || ""
    );

    const [verificationToken, setVerificationToken] = useState(
        tokenFromUrl || location.state?.verificationToken || ""
    );

    const [verified, setVerified] = useState(false);
    const [loading, setLoading] = useState(Boolean(
        tokenFromUrl || location.state?.verificationToken
    ));

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const verificationStarted = useRef(false);

    async function getCsrfToken() {
        const response = await fetch("/api/auth/csrf", {
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Could not initialize security."
            );
        }

        return data.csrfToken;
    }

    async function verifyToken(token) {
        setLoading(true);
        setError("");
        setMessage("");

        try {
            const csrfToken = await getCsrfToken();

            const response = await fetch("/api/auth/verify-email", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrfToken
                },
                body: JSON.stringify({ token })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Email verification failed."
                );
            }

            setVerified(true);
            setVerificationToken("");
            setMessage(data.message);

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }
    }

    // Automatically verify when the customer opens the email link.
    useEffect(() => {
        const token = tokenFromUrl ||
            location.state?.verificationToken;

        if (!token || verificationStarted.current) return;

        verificationStarted.current = true;
        setVerificationToken(token);

        // Remove the token from the visible browser URL.
        if (tokenFromUrl) {
            navigate("/verify-email", {
                replace: true,
                state: { email }
            });
        }

        verifyToken(token);

    }, [tokenFromUrl, location.state?.verificationToken]);

    // Request another verification email.
    async function handleResend(event) {
        event.preventDefault();

        setError("");
        setMessage("");

        if (!email.trim()) {
            setError("Please enter your registered email address.");
            return;
        }

        setLoading(true);

        try {
            const csrfToken = await getCsrfToken();

            const response = await fetch(
                "/api/auth/resend-verification",
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRF-Token": csrfToken
                    },
                    body: JSON.stringify({
                        email: email.trim()
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Could not request verification email."
                );
            }

            setMessage(data.message);

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }
    }

    if (verified) {
        return (
            <main className="verify-page">
                <section className="verify-card">
                    <div className="verify-icon">✓</div>

                    <p className="verify-eyebrow">EMAIL VERIFIED</p>

                    <h1>You're all set!</h1>

                    <p className="verify-description">
                        {message}
                    </p>

                    <Link to="/login" className="verify-button">
                        Continue to Sign in
                    </Link>
                </section>
            </main>
        );
    }

    return (
        <main className="verify-page">
            <section className="verify-card">
                <div className="verify-icon">✉</div>

                <p className="verify-eyebrow">
                    ACCOUNT VERIFICATION
                </p>

                <h1>One last step.</h1>

                <p className="verify-description">
                    Verify your business email address to activate
                    your BeanSupply account.
                </p>

                {loading ? (
                    <p className="verify-token-status">
                        Verifying your email address...
                    </p>
                ) : (
                    <>
                        <p className="verify-token-status">
                            Open the verification link in your email.
                            If it has expired, request another one below.
                        </p>

                        <form onSubmit={handleResend}>
                            <div className="verify-field">
                                <label htmlFor="verify-email">
                                    Business email
                                </label>

                                <input
                                    id="verify-email"
                                    type="email"
                                    value={email}
                                    onChange={event =>
                                        setEmail(event.target.value)
                                    }
                                    placeholder="you@business.com"
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                className="verify-button"
                                disabled={loading}
                            >
                                {loading
                                    ? "Please wait..."
                                    : "Request another verification email"}
                            </button>
                        </form>
                    </>
                )}

                {message && (
                    <p className="verify-success-message" role="status">
                        {message}
                    </p>
                )}

                {error && (
                    <p className="verify-error" role="alert">
                        {error}
                    </p>
                )}

                <p className="verify-footer">
                    Already verified? <Link to="/login">Sign in</Link>
                </p>
            </section>
        </main>
    );
}

export default VerifyEmail;
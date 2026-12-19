import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Register.css";

function Register() {
    const { user, loading, csrfToken } = useAuth();
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        brandName: "",
        contactName: "",
        email: "",
        phone: "",
        address: "",
        businessType: "",
        password: "",
        confirmPassword: ""
    });

    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    function handleChange(event) {
        const { name, value } = event.target;

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (formData.password !== formData.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (formData.password.length < 12) {
            setError("Your password must contain at least 12 characters.");
            return;
        }

        setSubmitting(true);

        try {
            let token = csrfToken;

            if (!token) {
                const csrfResponse = await fetch("/api/auth/csrf", {
                    credentials: "include"
                });

                const csrfData = await csrfResponse.json();

                if (!csrfResponse.ok) {
                    throw new Error("Could not initialize secure registration.");
                }

                token = csrfData.csrfToken;
            }

            const {
                confirmPassword,
                ...registrationData
            } = formData;

            const response = await fetch("/api/auth/register", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": token
                },
                body: JSON.stringify(registrationData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Registration failed.");
            }

            navigate("/verify-email", {
                state: {
                    verificationToken: data.verificationToken || null,
                    email: formData.email
                }
            });

        } catch (error) {
            setError(error.message);

        } finally {
            setSubmitting(false);
        }
    }

    if (loading) {
        return <p className="register-loading">Checking your session...</p>;
    }

    if (user) {
        return (
            <Navigate
                to={user.role === "admin" ? "/admin" : "/"}
                replace
            />
        );
    }

    return (
        <main className="register-page">
            <section className="register-card">
                <p className="register-eyebrow">JOIN BEANSUPPLY</p>

                <h1>Let's get brewing.</h1>

                <p className="register-description">
                    Create your wholesale account and discover our coffee collection.
                </p>

                <form onSubmit={handleSubmit}>
                    <div className="register-field">
                        <label htmlFor="brandName">Business name *</label>
                        <input
                            id="brandName"
                            name="brandName"
                            value={formData.brandName}
                            onChange={handleChange}
                            placeholder="Your business name"
                            autoComplete="organization"
                            required
                        />
                    </div>

                    <div className="register-field">
                        <label htmlFor="contactName">Contact person *</label>
                        <input
                            id="contactName"
                            name="contactName"
                            value={formData.contactName}
                            onChange={handleChange}
                            placeholder="Full name"
                            autoComplete="name"
                            required
                        />
                    </div>

                    <div className="register-field">
                        <label htmlFor="email">Business email *</label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="you@business.com"
                            autoComplete="email"
                            required
                        />
                    </div>

                    <div className="register-field">
                        <label htmlFor="phone">Phone number</label>
                        <input
                            id="phone"
                            name="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={handleChange}
                            placeholder="Business contact number"
                            autoComplete="tel"
                        />
                    </div>

                    <div className="register-field">
                        <label htmlFor="address">Business address</label>
                        <textarea
                            id="address"
                            name="address"
                            value={formData.address}
                            onChange={handleChange}
                            placeholder="Your business address"
                            rows="3"
                            autoComplete="street-address"
                        />
                    </div>

                    <div className="register-field">
                        <label htmlFor="businessType">Business type *</label>
                        <select
                            id="businessType"
                            name="businessType"
                            value={formData.businessType}
                            onChange={handleChange}
                            required
                        >
                            <option value="">Select business type</option>
                            <option value="Cafe">Cafe</option>
                            <option value="Restaurant">Restaurant</option>
                            <option value="Hotel">Hotel</option>
                            <option value="Office">Office</option>
                            <option value="Retailer">Retailer</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    <div className="register-field">
                        <label htmlFor="password">Password *</label>
                        <input
                            id="password"
                            name="password"
                            type="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder="At least 12 characters"
                            autoComplete="new-password"
                            minLength="12"
                            maxLength="128"
                            required
                        />
                    </div>

                    <div className="register-field">
                        <label htmlFor="confirmPassword">
                            Confirm password *
                        </label>
                        <input
                            id="confirmPassword"
                            name="confirmPassword"
                            type="password"
                            value={formData.confirmPassword}
                            onChange={handleChange}
                            placeholder="Enter your password again"
                            autoComplete="new-password"
                            minLength="12"
                            maxLength="128"
                            required
                        />
                    </div>

                    {error && (
                        <p className="register-error" role="alert">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="register-submit"
                        disabled={submitting}
                    >
                        {submitting ? "Creating account..." : "Create account"}
                    </button>
                </form>

                <p className="register-footer">
                    Already have an account? <Link to="/login">Sign in</Link>
                </p>

                <p className="register-note">
                    A verified email address is required before your account can be used.
                </p>
            </section>
        </main>
    );
}

export default Register;
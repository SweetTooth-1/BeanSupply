
const express = require("express");
const crypto = require("crypto");
const { rateLimit } = require("express-rate-limit");

const pool = require("../db");
const { hashPassword, verifyPassword } = require("../utils/password");
const { requireAuth, requireRole } = require("../middleware/requireAuth");
const { requireCsrf } = require("../middleware/csrf");
const {
    sendVerificationEmail,
    sendPasswordResetEmail
} = require("../utils/email");

const router = express.Router();

const isProduction = process.env.NODE_ENV === "production";

// Rate limits
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false
});

const registrationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false
});

const verificationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false
});

const passwordResetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false
});

// Helpers
function createToken() {
    const token = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    return { token, tokenHash };
}

function hashToken(token) {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
}

function validEmail(email) {
    return (
        typeof email === "string" &&
        email.length <= 255 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    );
}

function validPassword(password) {
    if (typeof password !== "string") return false;

    const length = Array.from(password).length;
    return length >= 12 && length <= 128;
}

// Get or create CSRF token
router.get("/csrf", (req, res) => {
    if (!req.session.csrfToken) {
        req.session.csrfToken = crypto.randomBytes(32).toString("hex");
    }

    req.session.save((error) => {
        if (error) {
            return res.status(500).json({
                message: "Could not create security token."
            });
        }

        res.json({
            csrfToken: req.session.csrfToken
        });
    });
});

// Get current user
router.get("/me", async (req, res) => {
    const sessionUser = req.session?.user;

    if (!sessionUser) {
        return res.json({ user: null });
    }

    try {
        const result = await pool.query(
            `SELECT
                id,
                email,
                role,
                customer_id,
                status,
                must_change_password
             FROM users
             WHERE id = $1`,
            [sessionUser.id]
        );

        const currentUser = result.rows[0];

        const sessionIsValid =
            currentUser &&
            currentUser.status === "active" &&
            currentUser.must_change_password === false &&
            currentUser.role === sessionUser.role &&
            Number(currentUser.customer_id ?? 0) ===
                Number(sessionUser.customerId ?? 0);

        if (!sessionIsValid) {
            return req.session.destroy((error) => {
                if (error) {
                    return res.status(500).json({
                        message: "Could not invalidate your session."
                    });
                }

                res.clearCookie("beansupply.sid", {
                    httpOnly: true,
                    sameSite: "lax",
                    secure: process.env.NODE_ENV === "production"
                });

                return res.json({ user: null });
            });
        }

        res.json({
            user: {
                id: currentUser.id,
                email: currentUser.email,
                role: currentUser.role,
                customerId: currentUser.customer_id
            }
        });

    } catch (error) {
        console.error("Session verification error:", error);

        res.status(500).json({
            message: "Could not verify your session."
        });
    }
});

// CUSTOMER REGISTRATION
router.post(
    "/register",
    registrationLimiter,
    requireCsrf,
    async (req, res) => {
        const {
            brandName,
            contactName,
            email,
            phone,
            address,
            businessType,
            password
        } = req.body;

        const optionalFieldsValid =
            (phone === undefined || typeof phone === "string") &&
            (address === undefined || typeof address === "string");

        if (
            typeof brandName !== "string" ||
            !brandName.trim() ||
            brandName.trim().length > 100 ||
            typeof contactName !== "string" ||
            !contactName.trim() ||
            contactName.trim().length > 100 ||
            !validEmail(email) ||
            typeof businessType !== "string" ||
            !businessType.trim() ||
            businessType.trim().length > 50 ||
            !optionalFieldsValid ||
            (phone && phone.trim().length > 50) ||
            (address && address.trim().length > 255) ||
            !validPassword(password)
        ) {
            return res.status(400).json({
                message: "Please provide valid registration details. Passwords must be 12–128 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        let client;

        try {
            const passwordHash = await hashPassword(password);
            const { token, tokenHash } = createToken();

            client = await pool.connect();

            await client.query("BEGIN");

            const customerResult = await client.query(
                `INSERT INTO customers
                (brand_name, contact_name, email, phone, address, business_type)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id`,
                [
                    brandName.trim(),
                    contactName.trim(),
                    normalizedEmail,
                    phone?.trim() || "",
                    address?.trim() || "",
                    businessType.trim()
                ]
            );

            const customerId = customerResult.rows[0].id;

            const userResult = await client.query(
                `INSERT INTO users
                (email, password_hash, role, customer_id, status,
                 must_change_password, email_verified_at)
                VALUES ($1, $2, 'customer', $3, 'pending_verification',
                        FALSE, NULL)
                RETURNING id`,
                [normalizedEmail, passwordHash, customerId]
            );

            const userId = userResult.rows[0].id;

            const expiresAt = new Date(
                Date.now() + 24 * 60 * 60 * 1000
            );

            const tokenResult = await client.query(
                `INSERT INTO email_verification_tokens
                (user_id, token_hash, expires_at)
                VALUES ($1, $2, $3)
                RETURNING id`,
                [userId, tokenHash, expiresAt]
            );

            await client.query("COMMIT");

            const tokenId = tokenResult.rows[0].id;

            // Send the email only after the database transaction succeeds.
            let emailSent = false;

            try {
                await sendVerificationEmail({
                    to: normalizedEmail,
                    token
                });

                emailSent = true;

            } catch (emailError) {
                console.error(
                    "Registration email failed:",
                    emailError.message
                );

                // Revoke the token if email delivery fails.
                await pool.query(
                    `UPDATE email_verification_tokens
                     SET revoked_at = CURRENT_TIMESTAMP
                     WHERE id = $1
                       AND used_at IS NULL`,
                    [tokenId]
                ).catch((cleanupError) => {
                    console.error("Token cleanup failed:", cleanupError.message);
                });
            }

            return res.status(201).json({
                message: emailSent
                    ? "Registration successful. Please check your email for verification."
                    : "Your account was created, but the verification email could not be sent. Please request another verification email.",
                emailSent
            });

        } catch (error) {
            if (client) {
                await client.query("ROLLBACK").catch(() => {});
            }

            console.error("Registration error:", error);

            if (error.code === "23505") {
                return res.status(409).json({
                    message: "An account with this email already exists."
                });
            }

            return res.status(500).json({
                message: "Registration could not be completed."
            });

        } finally {
            client?.release();
        }
    }
);

// VERIFY CUSTOMER EMAIL
router.post(
    "/verify-email",
    verificationLimiter,
    requireCsrf,
    async (req, res) => {
        const { token } = req.body;

        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/i.test(token)
        ) {
            return res.status(400).json({
                message: "Invalid or expired verification link."
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const result = await client.query(
                `SELECT
                    t.id AS token_id,
                    t.user_id
                 FROM email_verification_tokens t
                 JOIN users u ON u.id = t.user_id
                 WHERE t.token_hash = $1
                   AND t.used_at IS NULL
                   AND t.revoked_at IS NULL
                   AND t.expires_at > NOW()
                   AND u.role = 'customer'
                   AND u.status = 'pending_verification'
                 FOR UPDATE OF t, u`,
                [hashToken(token)]
            );

            if (result.rows.length === 0) {
                await client.query("ROLLBACK");

                return res.status(400).json({
                    message: "Invalid or expired verification link."
                });
            }

            const { token_id, user_id } = result.rows[0];

            await client.query(
                `UPDATE users
                 SET status = 'active',
                     email_verified_at = CURRENT_TIMESTAMP,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1`,
                [user_id]
            );

            await client.query(
                `UPDATE email_verification_tokens
                 SET used_at = CURRENT_TIMESTAMP
                 WHERE id = $1`,
                [token_id]
            );

            await client.query(
                `UPDATE email_verification_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND id <> $2
                   AND used_at IS NULL
                   AND revoked_at IS NULL`,
                [user_id, token_id]
            );

            await client.query("COMMIT");

            res.json({
                message: "Email verified successfully. You can now log in."
            });

        } catch (error) {
            await client.query("ROLLBACK").catch(() => {});

            console.error("Email verification error:", error);

            res.status(500).json({
                message: "Email verification could not be completed."
            });

        } finally {
            client.release();
        }
    }
);

// RESEND CUSTOMER VERIFICATION EMAIL
router.post(
    "/resend-verification",
    verificationLimiter,
    requireCsrf,
    async (req, res) => {
        const { email } = req.body;

        if (!validEmail(email)) {
            return res.status(400).json({
                message: "Please provide a valid email address."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        let client;
        let token;
        let tokenId;

        try {
            client = await pool.connect();

            await client.query("BEGIN");

            const userResult = await client.query(
                `SELECT id
                 FROM users
                 WHERE LOWER(email) = $1
                   AND role = 'customer'
                   AND status = 'pending_verification'
                   AND email_verified_at IS NULL
                 FOR UPDATE`,
                [normalizedEmail]
            );

            if (userResult.rows.length === 0) {
                await client.query("COMMIT");

                return res.json({
                    message: "If an eligible account exists, a verification email will be sent."
                });
            }

            const userId = userResult.rows[0].id;

            await client.query(
                `UPDATE email_verification_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND used_at IS NULL
                   AND revoked_at IS NULL`,
                [userId]
            );

            const newToken = createToken();
            token = newToken.token;

            const expiresAt = new Date(
                Date.now() + 24 * 60 * 60 * 1000
            );

            const insertedToken = await client.query(
                `INSERT INTO email_verification_tokens
                (user_id, token_hash, expires_at)
                VALUES ($1, $2, $3)
                RETURNING id`,
                [userId, newToken.tokenHash, expiresAt]
            );

            tokenId = insertedToken.rows[0].id;

            await client.query("COMMIT");

        } catch (error) {
            if (client) {
                await client.query("ROLLBACK").catch(() => {});
            }

            console.error("Verification renewal error:", error.message);

            return res.status(500).json({
                message: "Could not process your request."
            });

        } finally {
            client?.release();
        }

        if (token && tokenId) {
            try {
                await sendVerificationEmail({
                    to: normalizedEmail,
                    token
                });

            } catch (emailError) {
                console.error(
                    "Verification email delivery failed:",
                    emailError.message
                );

                await pool.query(
                    `UPDATE email_verification_tokens
                     SET revoked_at = CURRENT_TIMESTAMP
                     WHERE id = $1
                       AND used_at IS NULL`,
                    [tokenId]
                ).catch((cleanupError) => {
                    console.error("Token cleanup failed:", cleanupError.message);
                });
            }
        }

        res.json({
            message: "If an eligible account exists and email delivery is available, a verification email will be sent."
        });
    }
);

// REQUEST PASSWORD RESET
router.post(
    "/forgot-password",
    passwordResetLimiter,
    requireCsrf,
    async (req, res) => {
        const { email } = req.body;

        if (!validEmail(email)) {
            return res.status(400).json({
                message: "Please provide a valid email address."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Same response whether an account exists or not.
        const genericMessage =
            "If an eligible account exists, password reset instructions will be sent.";

        let client;
        let resetToken;
        let tokenId;

        try {
            client = await pool.connect();

            await client.query("BEGIN");

            const userResult = await client.query(
                `SELECT id, email
                 FROM users
                 WHERE LOWER(email) = $1
                   AND role IN ('customer', 'admin')
                   AND status = 'active'
                   AND password_hash IS NOT NULL
                   AND must_change_password = FALSE
                 FOR UPDATE`,
                [normalizedEmail]
            );

            if (userResult.rows.length === 0) {
                await client.query("COMMIT");

                return res.json({
                    message: genericMessage
                });
            }

            const userId = userResult.rows[0].id;
            const userEmail = userResult.rows[0].email;

            // Invalidate previous unused reset links.
            await client.query(
                `UPDATE password_reset_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND used_at IS NULL
                   AND revoked_at IS NULL`,
                [userId]
            );

            const { token, tokenHash } = createToken();

            resetToken = token;

            const expiresAt = new Date(
                Date.now() + 30 * 60 * 1000
            );

            const insertedToken = await client.query(
                `INSERT INTO password_reset_tokens
                 (user_id, token_hash, expires_at)
                 VALUES ($1, $2, $3)
                 RETURNING id`,
                [userId, tokenHash, expiresAt]
            );

            tokenId = insertedToken.rows[0].id;

            await client.query("COMMIT");

            // Send only after the token is saved.
            try {
                await sendPasswordResetEmail({
                    to: userEmail,
                    token: resetToken
                });

            } catch (emailError) {
                console.error(
                    "Password reset email failed:",
                    emailError.message
                );

                // A failed delivery must not leave a usable reset token.
                await pool.query(
                    `UPDATE password_reset_tokens
                     SET revoked_at = CURRENT_TIMESTAMP
                     WHERE id = $1
                       AND used_at IS NULL`,
                    [tokenId]
                ).catch(cleanupError => {
                    console.error(
                        "Reset token cleanup failed:",
                        cleanupError.message
                    );
                });
            }

            return res.json({
                message: genericMessage
            });

        } catch (error) {
            if (client) {
                await client.query("ROLLBACK").catch(() => {});
            }

            console.error("Forgot password error:", error.message);

            return res.status(500).json({
                message: "Could not process your request."
            });

        } finally {
            client?.release();
        }
    }
);

// RESET PASSWORD
router.post(
    "/reset-password",
    passwordResetLimiter,
    requireCsrf,
    async (req, res) => {
        const { token, password } = req.body;

        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/i.test(token) ||
            !validPassword(password)
        ) {
            return res.status(400).json({
                message: "Invalid or expired reset link, or invalid password. Passwords must be 12–128 characters."
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // Lock the reset token and associated user.
            const result = await client.query(
                `SELECT
                    t.id AS token_id,
                    t.user_id
                 FROM password_reset_tokens t
                 JOIN users u ON u.id = t.user_id
                 WHERE t.token_hash = $1
                   AND t.used_at IS NULL
                   AND t.revoked_at IS NULL
                   AND t.expires_at > NOW()
                   AND u.status = 'active'
                   AND u.role IN ('customer', 'admin')
                 FOR UPDATE OF t, u`,
                [hashToken(token)]
            );

            if (result.rows.length === 0) {
                await client.query("ROLLBACK");

                return res.status(400).json({
                    message: "Invalid or expired password reset link."
                });
            }

            const { token_id, user_id } = result.rows[0];

            const passwordHash = await hashPassword(password);

            // Save new password.
            await client.query(
                `UPDATE users
                 SET password_hash = $1,
                     must_change_password = FALSE,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2`,
                [passwordHash, user_id]
            );

            // Consume the reset token.
            await client.query(
                `UPDATE password_reset_tokens
                 SET used_at = CURRENT_TIMESTAMP
                 WHERE id = $1`,
                [token_id]
            );

            // Revoke all other outstanding reset tokens.
            await client.query(
                `UPDATE password_reset_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND id <> $2
                   AND used_at IS NULL
                   AND revoked_at IS NULL`,
                [user_id, token_id]
            );

            // Invalidate all existing login sessions.
            await client.query(
                `DELETE FROM user_sessions
                 WHERE sess -> 'user' ->> 'id' = $1`,
                [String(user_id)]
            );

            await client.query("COMMIT");

            res.json({
                message: "Password reset successfully. Please sign in with your new password."
            });

        } catch (error) {
            await client.query("ROLLBACK").catch(() => {});

            console.error("Password reset error:", error.message);

            res.status(500).json({
                message: "Password could not be reset."
            });

        } finally {
            client.release();
        }
    }
);
// ADMIN CREATES SETUP INVITATION FOR EXISTING CUSTOMER
router.post(
    "/customers/:userId/setup-invitation",
    requireAuth,
    requireRole("admin"),
    requireCsrf,
    verificationLimiter,
    async (req, res) => {
        if (isProduction) {
            return res.status(503).json({
                message: "Email invitations are not configured yet."
            });
        }

        const userId = Number(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const userResult = await client.query(
                `SELECT id
                 FROM users
                 WHERE id = $1
                   AND role = 'customer'
                   AND status = 'active'
                   AND password_hash IS NULL
                   AND must_change_password = TRUE
                 FOR UPDATE`,
                [userId]
            );

            if (userResult.rows.length === 0) {
                await client.query("ROLLBACK");

                return res.status(404).json({
                    message: "Eligible customer account not found."
                });
            }

            await client.query(
                `UPDATE account_setup_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND used_at IS NULL
                   AND revoked_at IS NULL`,
                [userId]
            );

            const { token, tokenHash } = createToken();

            const expiresAt = new Date(
                Date.now() + 24 * 60 * 60 * 1000
            );

            await client.query(
                `INSERT INTO account_setup_tokens
                 (user_id, token_hash, expires_at)
                 VALUES ($1, $2, $3)`,
                [userId, tokenHash, expiresAt]
            );

            await client.query("COMMIT");

            res.json({
                message: "Customer setup invitation created.",
                setupToken: token,
                expiresAt
            });

        } catch (error) {
            await client.query("ROLLBACK").catch(() => {});

            console.error("Setup invitation error:", error);

            res.status(500).json({
                message: "Could not create setup invitation."
            });

        } finally {
            client.release();
        }
    }
);

// EXISTING CUSTOMER SETS THEIR PASSWORD
router.post(
    "/activate",
    verificationLimiter,
    requireCsrf,
    async (req, res) => {
        const { token, password } = req.body;

        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/i.test(token) ||
            !validPassword(password)
        ) {
            return res.status(400).json({
                message: "Invalid invitation or password. Passwords must be 12–128 characters."
            });
        }

        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const result = await client.query(
                `SELECT
                    t.id AS token_id,
                    t.user_id
                 FROM account_setup_tokens t
                 JOIN users u ON u.id = t.user_id
                 WHERE t.token_hash = $1
                   AND t.used_at IS NULL
                   AND t.revoked_at IS NULL
                   AND t.expires_at > NOW()
                   AND u.role = 'customer'
                   AND u.status = 'active'
                   AND u.password_hash IS NULL
                   AND u.must_change_password = TRUE
                 FOR UPDATE OF t, u`,
                [hashToken(token)]
            );

            if (result.rows.length === 0) {
                await client.query("ROLLBACK");

                return res.status(400).json({
                    message: "Invalid or expired setup invitation."
                });
            }

            const { token_id, user_id } = result.rows[0];
            const passwordHash = await hashPassword(password);

            await client.query(
                `UPDATE users
                 SET password_hash = $1,
                     must_change_password = FALSE,
                     email_verified_at = COALESCE(
                         email_verified_at,
                         CURRENT_TIMESTAMP
                     ),
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2`,
                [passwordHash, user_id]
            );

            await client.query(
                `UPDATE account_setup_tokens
                 SET used_at = CURRENT_TIMESTAMP
                 WHERE id = $1`,
                [token_id]
            );

            await client.query(
                `UPDATE account_setup_tokens
                 SET revoked_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1
                   AND id <> $2
                   AND used_at IS NULL
                   AND revoked_at IS NULL`,
                [user_id, token_id]
            );

            await client.query("COMMIT");

            res.json({
                message: "Account setup complete. You can now log in."
            });

        } catch (error) {
            await client.query("ROLLBACK").catch(() => {});

            console.error("Account activation error:", error);

            res.status(500).json({
                message: "Account setup could not be completed."
            });

        } finally {
            client.release();
        }
    }
);

// LOGIN
router.post(
    "/login",
    loginLimiter,
    requireCsrf,
    async (req, res) => {
        const { email, password } = req.body;

        if (!validEmail(email) || typeof password !== "string") {
            return res.status(400).json({
                message: "Please provide valid login details."
            });
        }

        try {
            const result = await pool.query(
                `SELECT
                    id,
                    email,
                    password_hash,
                    role,
                    customer_id,
                    status,
                    email_verified_at,
                    must_change_password
                 FROM users
                 WHERE LOWER(email) = LOWER($1)`,
                [email.trim()]
            );

            if (result.rows.length === 0) {
                return res.status(401).json({
                    message: "Invalid email or password."
                });
            }

            const user = result.rows[0];

            if (!user.password_hash) {
                return res.status(401).json({
                    message: "Invalid email or password."
                });
            }

            let passwordMatches = false;

            try {
                passwordMatches = await verifyPassword(
                    user.password_hash,
                    password
                );
            } catch {
                passwordMatches = false;
            }

            if (!passwordMatches) {
                return res.status(401).json({
                    message: "Invalid email or password."
                });
            }

            if (user.status === "pending_verification") {
                return res.status(403).json({
                    message: "Please verify your email before logging in."
                });
            }

            if (user.status !== "active") {
                return res.status(403).json({
                    message: "This account is not currently active."
                });
            }

            if (
                user.role === "customer" &&
                !user.email_verified_at
            ) {
                return res.status(403).json({
                    message: "Please verify your email before logging in."
                });
            }

            if (user.must_change_password) {
                return res.status(403).json({
                    code: "PASSWORD_SETUP_REQUIRED",
                    message: "Please complete your account setup using your invitation."
                });
            }

            const safeUser = {
                id: user.id,
                email: user.email,
                role: user.role,
                customerId: user.customer_id
            };

            req.session.regenerate((error) => {
                if (error) {
                    return res.status(500).json({
                        message: "Could not create login session."
                    });
                }

                req.session.user = safeUser;
                req.session.csrfToken = crypto
                    .randomBytes(32)
                    .toString("hex");

                req.session.save((saveError) => {
                    if (saveError) {
                        return res.status(500).json({
                            message: "Could not save login session."
                        });
                    }

                    res.json({
                        message: "Login successful.",
                        user: safeUser,
                        csrfToken: req.session.csrfToken
                    });
                });
            });

        } catch (error) {
            console.error("Login error:", error);

            res.status(500).json({
                message: "Login could not be completed."
            });
        }
    }
);

// LOGOUT
router.post(
    "/logout",
    requireAuth,
    requireCsrf,
    (req, res) => {
        req.session.destroy((error) => {
            if (error) {
                return res.status(500).json({
                    message: "Could not log out."
                });
            }

            res.clearCookie("beansupply.sid", {
                httpOnly: true,
                sameSite: "lax",
                secure: isProduction
            });

            res.json({
                message: "Logged out successfully."
            });
        });
    }
);

module.exports = router;

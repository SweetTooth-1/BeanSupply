const pool = require("../db");

async function requireAuth(req, res, next) {
    const sessionUser = req.session?.user;

    if (!sessionUser) {
        return res.status(401).json({
            message: "Authentication required. Please log in."
        });
    }

    try {
        const result = await pool.query(
            `SELECT id, role, customer_id, status
             FROM users
             WHERE id = $1`,
            [sessionUser.id]
        );

        const currentUser = result.rows[0];

        if (
            !currentUser ||
            currentUser.status !== "active" ||
            currentUser.role !== sessionUser.role ||
            Number(currentUser.customer_id ?? 0) !==
                Number(sessionUser.customerId ?? 0)
        ) {
            return req.session.destroy(() => {
                res.clearCookie("beansupply.sid", {
                    httpOnly: true,
                    sameSite: "lax",
                    secure: process.env.NODE_ENV === "production"
                });

                res.status(401).json({
                    message: "Your session is no longer valid. Please sign in again."
                });
            });
        }

        next();

    } catch (error) {
        console.error("Authentication check failed:", error);

        res.status(500).json({
            message: "Could not verify your account."
        });
    }
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.session?.user) {
            return res.status(401).json({
                message: "Authentication required."
            });
        }

        if (!allowedRoles.includes(req.session.user.role)) {
            return res.status(403).json({
                message: "You are not authorized to access this resource."
            });
        }

        next();
    };
}

module.exports = {
    requireAuth,
    requireRole
};
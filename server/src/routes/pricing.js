const express = require("express");
const pool = require("../db");
const {
    requireAuth,
    requireRole
} = require("../middleware/requireAuth");

const router = express.Router();

router.get(
    "/:customerId",
    requireAuth,
    requireRole("admin", "customer"),
    async (req, res) => {
    const customerId = Number(req.params.customerId);
    const user = req.session.user;

    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
        return res.status(400).json({
            message: "Invalid customer ID."
        });
    }

    if (
        user.role === "customer" &&
        Number(user.customerId) !== customerId
    ) {
        return res.status(403).json({
            message: "You cannot access another customer's pricing."
        });
    }

    try {
        const result = await pool.query(
            `SELECT
                p.id AS product_id,
                p.name AS product_name,
                COALESCE(cp.price, sp.price) AS price
             FROM products p
             LEFT JOIN customer_prices cp
                ON cp.product_id = p.id
                AND cp.customer_id = $1
             LEFT JOIN standard_prices sp
                ON sp.product_id = p.id
             WHERE cp.price IS NOT NULL
                OR sp.price IS NOT NULL
             ORDER BY p.name`,
            [customerId]
        );

        res.json(result.rows);

    } catch (error) {
        console.error("Pricing fetch error:", error);

        res.status(500).json({
            message: "Could not fetch customer pricing."
        });
    }
});

module.exports = router;
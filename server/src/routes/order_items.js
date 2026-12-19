const express = require("express");
const pool = require("../db");

const {
    requireAuth,
    requireRole
} = require("../middleware/requireAuth");

const router = express.Router();


// =========================================
// 1. View all order items — ADMIN ONLY
// =========================================

router.get(
    "/",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
        try {
            const result = await pool.query(`
                SELECT
                    order_items.order_id,
                    products.name AS product_name,
                    order_items.quantity,
                    order_items.unit_price
                FROM order_items
                JOIN products
                    ON order_items.product_id = products.id
                ORDER BY order_items.order_id DESC;
            `);

            res.json(result.rows);

        } catch (error) {
            console.error("Order items fetch error:", error);

            res.status(500).json({
                message: "Could not fetch order items."
            });
        }
    }
);


// =========================================
// 2. View individual order items
// Admin can view any; customer only their own.
// =========================================

router.get("/:orderId", requireAuth, async (req, res) => {
    const orderId = Number(req.params.orderId);
    const user = req.session.user;

    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
        return res.status(400).json({
            message: "Invalid order ID."
        });
    }

    try {
        const orderResult = await pool.query(
            `SELECT customer_id
             FROM orders
             WHERE id = $1`,
            [orderId]
        );

        if (orderResult.rowCount === 0) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        const orderCustomerId = Number(
            orderResult.rows[0].customer_id
        );

        if (
            user.role !== "admin" &&
            Number(user.customerId) !== orderCustomerId
        ) {
            return res.status(403).json({
                message: "You cannot access another customer's order."
            });
        }

        const result = await pool.query(`
            SELECT
                order_items.order_id,
                products.name AS product_name,
                order_items.quantity,
                order_items.unit_price,
                (
                    order_items.quantity * order_items.unit_price
                ) AS subtotal
            FROM order_items
            JOIN products
                ON order_items.product_id = products.id
            WHERE order_items.order_id = $1;
        `, [orderId]);

        res.json(result.rows);

    } catch (error) {
        console.error("Order details fetch error:", error);

        res.status(500).json({
            message: "Could not fetch order details."
        });
    }
});

module.exports = router;
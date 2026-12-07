const express = require("express");
const pool = require("../db");

const router = express.Router();

router.get("/", async (req, res) => {
    const result = await pool.query(`
        SELECT
    order_items.order_id,
    products.name AS product_name,
    order_items.quantity,
    order_items.unit_price
FROM order_items
JOIN products
    ON order_items.product_id = products.id;
    `);

    res.json(result.rows);
});
router.get("/:orderId", async (req, res) => {
    const { orderId } = req.params;

    if (!Number.isSafeInteger(Number(orderId)) || Number(orderId) <= 0) {
        return res.status(400).json({ message: "Invalid order ID" });
    }

    try {
        const result = await pool.query(`
            SELECT
                order_items.order_id,
                products.name AS product_name,
                order_items.quantity,
                order_items.unit_price,
                (order_items.quantity * order_items.unit_price) AS subtotal
            FROM order_items
            JOIN products
                ON order_items.product_id = products.id
            WHERE order_items.order_id = $1;
        `, [orderId]);

        res.json(result.rows);
    } catch (error) {
        console.error("Error fetching order items:", error);
        res.status(500).json({ message: "Could not fetch order details" });
    }
});

module.exports = router;
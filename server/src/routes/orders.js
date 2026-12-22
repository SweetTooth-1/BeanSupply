const express = require("express");
const pool = require("../db");

const {
    requireAuth,
    requireRole
} = require("../middleware/requireAuth");

const { requireCsrf } = require("../middleware/csrf");

const router = express.Router();


// =========================================
// 1. View all orders — ADMIN ONLY
// =========================================

router.get(
    "/",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
        const result = await pool.query(`
            SELECT
                orders.id,
                customers.brand_name,
                orders.order_date,
                orders.status,
                orders.total_amount
            FROM orders
            JOIN customers
                ON orders.customer_id = customers.id
            ORDER BY orders.order_date DESC;
        `);

        res.json(result.rows);
    }
);


// =========================================
// 2. Customer order history
// Customer can view own orders; admin can view any.
// =========================================

router.get(
    "/customer/:customerId",
    requireAuth,
    async (req, res) => {
        const customerId = Number(req.params.customerId);
        const user = req.session.user;

        if (!Number.isSafeInteger(customerId) || customerId <= 0) {
            return res.status(400).json({
                message: "Invalid customer ID."
            });
        }

        if (
            user.role !== "admin" &&
            Number(user.customerId) !== customerId
        ) {
            return res.status(403).json({
                message: "You cannot access another customer's orders."
            });
        }

        const result = await pool.query(
            `SELECT
                id,
                order_date,
                status,
                total_amount
             FROM orders
             WHERE customer_id = $1
             ORDER BY order_date DESC`,
            [customerId]
        );

        res.json(result.rows);
    }
);


// =========================================
// 3. Place order — CUSTOMER ONLY
// =========================================

router.post(
    "/",
    requireAuth,
    requireRole("customer"),
    requireCsrf,
    async (req, res) => {

        // Customer identity comes from the authenticated session.
        const customerId = Number(req.session.user.customerId);
        const { items } = req.body || {};

        if (!Number.isSafeInteger(customerId) || customerId <= 0) {
            return res.status(403).json({
                message: "Customer account is not properly linked."
            });
        }

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                error: "Order must contain at least one product."
            });
        }

        for (const item of items) {
            if (
                !item ||
                !Number.isSafeInteger(Number(item.productId)) ||
                Number(item.productId) <= 0 ||
                !Number.isFinite(Number(item.quantity)) ||
                Number(item.quantity) <= 0
            ) {
                return res.status(400).json({
                    error: "Invalid product ID or quantity."
                });
            }
        }

        let client;
        let transactionStarted = false;

        try {
            client = await pool.connect();

            await client.query("BEGIN");
            transactionStarted = true;

            const productIds = items.map(
                item => Number(item.productId)
            );

            const pricingResult = await client.query(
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
     WHERE p.id = ANY($2::int[])
       AND COALESCE(cp.price, sp.price) IS NOT NULL`,
    [customerId, productIds]
);

            const pricedItems = [];
            let totalAmount = 0;

            for (const item of items) {
                const productId = Number(item.productId);
                const quantity = Number(item.quantity);

                const priceRow = pricingResult.rows.find(
                    row => Number(row.product_id) === productId
                );

                if (!priceRow) {
                    const error = new Error(
                        `No wholesale price configured for product ${productId}`
                    );

                    error.statusCode = 409;
                    throw error;
                }

                const unitPrice = Number(priceRow.price);
pricedItems.push({
    productId,
    productName: priceRow.product_name,
    quantity,
    unitPrice
});

                totalAmount += quantity * unitPrice;
            }

            totalAmount = Number(totalAmount.toFixed(2));

            const orderResult = await client.query(
                `INSERT INTO orders
                    (customer_id, status, total_amount)
                 VALUES ($1, $2, $3)
                 RETURNING id`,
                [customerId, "Pending", totalAmount]
            );

            const orderId = orderResult.rows[0].id;

            for (const item of pricedItems) {
                await client.query(
                    `INSERT INTO order_items
                        (order_id, product_id, quantity, unit_price)
                     VALUES ($1, $2, $3, $4)`,
                    [
                        orderId,
                        item.productId,
                        item.quantity,
                        item.unitPrice
                    ]
                );
            }

            await client.query("COMMIT");
            transactionStarted = false;

           return res.status(201).json({
    message: "Order placed successfully.",
    orderId,
    status: "Pending",
    totalAmount,
    items: pricedItems.map(item => ({
        productId: item.productId,
        name: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: Number(
            (item.quantity * item.unitPrice).toFixed(2)
        )
    }))
});

        } catch (error) {
            if (client && transactionStarted) {
                try {
                    await client.query("ROLLBACK");
                } catch (rollbackError) {
                    console.error("Order rollback failed:", rollbackError);
                }
            }

            console.error("Order creation failed:", error);

            return res.status(error.statusCode || 500).json({
                error: error.message
            });

        } finally {
            if (client) {
                client.release();
            }
        }
    }
);


// =========================================
// 4. Confirm order — ADMIN ONLY
// =========================================

router.patch(
    "/:orderId/confirm",
    requireAuth,
    requireRole("admin"),
    requireCsrf,
    async (req, res) => {

        const orderId = Number(req.params.orderId);

        if (!Number.isSafeInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                message: "Invalid order ID."
            });
        }

        const client = await pool.connect();
        let transactionStarted = false;

        try {
            await client.query("BEGIN");
            transactionStarted = true;

            // Lock the order.
            const orderResult = await client.query(
                `SELECT *
                 FROM orders
                 WHERE id = $1
                 FOR UPDATE`,
                [orderId]
            );

            const order = orderResult.rows[0];

            if (!order) {
                const error = new Error("Order not found.");
                error.statusCode = 404;
                throw error;
            }

            if (order.status !== "Pending") {
                const error = new Error(
                    "Only pending orders can be confirmed."
                );

                error.statusCode = 409;
                throw error;
            }

            // Retrieve products in this order.
            const itemsResult = await client.query(
                `SELECT
                    product_id,
                    SUM(quantity) AS quantity
                 FROM order_items
                 WHERE order_id = $1
                 GROUP BY product_id
                 ORDER BY product_id`,
                [order.id]
            );

            const items = itemsResult.rows;

            if (items.length === 0) {
                const error = new Error("Order has no items.");
                error.statusCode = 409;
                throw error;
            }

            // Lock inventory and validate available stock.
            for (const item of items) {
                const inventoryResult = await client.query(
                    `SELECT quantity_available
                     FROM inventory
                     WHERE product_id = $1
                     FOR UPDATE`,
                    [item.product_id]
                );

                if (inventoryResult.rows.length === 0) {
                    throw new Error(
                        `Inventory record missing for product ${item.product_id}`
                    );
                }

                const availableStock = Number(
                    inventoryResult.rows[0].quantity_available
                );

                const requiredStock = Number(item.quantity);

                if (availableStock < requiredStock) {
                    const error = new Error(
                        `Insufficient stock for product ${item.product_id}`
                    );

                    error.statusCode = 409;
                    throw error;
                }
            }

            // Deduct inventory.
            for (const item of items) {
                await client.query(
                    `UPDATE inventory
                     SET quantity_available = quantity_available - $1
                     WHERE product_id = $2`,
                    [item.quantity, item.product_id]
                );
            }

            // Confirm order.
            await client.query(
                `UPDATE orders
                 SET status = 'Confirmed'
                 WHERE id = $1`,
                [order.id]
            );

            await client.query("COMMIT");
            transactionStarted = false;

            return res.json({
                message: "Order confirmed successfully.",
                orderId: order.id,
                status: "Confirmed"
            });

        } catch (error) {
            if (transactionStarted) {
                try {
                    await client.query("ROLLBACK");
                } catch (rollbackError) {
                    console.error("Confirmation rollback failed:", rollbackError);
                }
            }

            console.error("Order confirmation failed:", error);

            return res.status(error.statusCode || 500).json({
                error: error.message
            });

        } finally {
            client.release();
        }
    }
);

module.exports = router;
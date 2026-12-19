const express = require("express");
const pool = require("../db");

const {
    requireAuth,
    requireRole
} = require("../middleware/requireAuth");

const { requireCsrf } = require("../middleware/csrf");

const router = express.Router();


// =========================================
// 1. View inventory — ADMIN ONLY
// =========================================

router.get(
    "/",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
        try {
            const result = await pool.query(`
                SELECT
                    inventory.product_id,
                    products.name AS product_name,
                    inventory.quantity_available,
                    inventory.reorder_level
                FROM inventory
                JOIN products
                    ON inventory.product_id = products.id
                ORDER BY products.name;
            `);

            res.json(result.rows);

        } catch (error) {
            console.error("Inventory fetch error:", error);

            res.status(500).json({
                message: "Could not fetch inventory."
            });
        }
    }
);


// =========================================
// 2. Receive stock — ADMIN ONLY
// =========================================

router.patch(
    "/:productId/receive",
    requireAuth,
    requireRole("admin"),
    requireCsrf,
    async (req, res) => {
        const productId = Number(req.params.productId);
        const quantity = Number(req.body?.quantity);

        if (!Number.isSafeInteger(productId) || productId <= 0) {
            return res.status(400).json({
                message: "Invalid product ID."
            });
        }

        if (!Number.isFinite(quantity) || quantity <= 0) {
            return res.status(400).json({
                message: "Received quantity must be greater than zero."
            });
        }

        try {
            const result = await pool.query(`
                WITH updated_inventory AS (
                    UPDATE inventory
                    SET quantity_available = quantity_available + $1
                    WHERE product_id = $2
                    RETURNING product_id, quantity_available, reorder_level
                )
                SELECT
                    updated_inventory.product_id,
                    products.name AS product_name,
                    updated_inventory.quantity_available,
                    updated_inventory.reorder_level
                FROM updated_inventory
                JOIN products
                    ON updated_inventory.product_id = products.id;
            `, [quantity, productId]);

            if (result.rowCount === 0) {
                return res.status(404).json({
                    message: "Inventory record not found."
                });
            }

            res.json({
                message: "Stock received successfully.",
                inventory: result.rows[0]
            });

        } catch (error) {
            console.error("Stock receipt error:", error);

            res.status(500).json({
                message: "Could not update inventory."
            });
        }
    }
);


// =========================================
// 3. Update reorder level — ADMIN ONLY
// =========================================

router.patch(
    "/:productId/reorder-level",
    requireAuth,
    requireRole("admin"),
    requireCsrf,
    async (req, res) => {
        const productId = Number(req.params.productId);
        const reorderLevel = Number(req.body?.reorderLevel);

        if (!Number.isSafeInteger(productId) || productId <= 0) {
            return res.status(400).json({
                message: "Invalid product ID."
            });
        }

        if (!Number.isFinite(reorderLevel) || reorderLevel < 0) {
            return res.status(400).json({
                message: "Reorder level cannot be negative."
            });
        }

        try {
            const result = await pool.query(`
                WITH updated_inventory AS (
                    UPDATE inventory
                    SET reorder_level = $1
                    WHERE product_id = $2
                    RETURNING product_id, quantity_available, reorder_level
                )
                SELECT
                    updated_inventory.product_id,
                    products.name AS product_name,
                    updated_inventory.quantity_available,
                    updated_inventory.reorder_level
                FROM updated_inventory
                JOIN products
                    ON updated_inventory.product_id = products.id;
            `, [reorderLevel, productId]);

            if (result.rowCount === 0) {
                return res.status(404).json({
                    message: "Inventory record not found."
                });
            }

            res.json({
                message: "Reorder level updated successfully.",
                inventory: result.rows[0]
            });

        } catch (error) {
            console.error("Reorder level update error:", error);

            res.status(500).json({
                message: "Could not update reorder level."
            });
        }
    }
);

module.exports = router;
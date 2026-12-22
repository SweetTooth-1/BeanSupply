const express = require("express");
const pool = require("../db");

const router = express.Router();

router.get("/", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                id,
                name,
                description,
                weight,
                unit
            FROM products
            ORDER BY name;
        `);

        res.json(result.rows);

    } catch (error) {
        console.error("Product fetch error:", error);

        res.status(500).json({
            message: "Could not fetch products."
        });
    }
});

module.exports = router;
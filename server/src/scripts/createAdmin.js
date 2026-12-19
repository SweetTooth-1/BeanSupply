const pool = require("../db");
const { hashPassword } = require("../utils/password");

async function createAdmin() {
    const email = String(process.env.ADMIN_EMAIL || "")
        .trim()
        .toLowerCase();

    const password = process.env.ADMIN_PASSWORD || "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Enter a valid administrator email.");
    }

    if (Array.from(password).length < 12 ||
        Array.from(password).length > 128) {
        throw new Error("Password must contain 12–128 characters.");
    }

    const passwordHash = await hashPassword(password);
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        await client.query("LOCK TABLE users IN EXCLUSIVE MODE");

        const existingAdmin = await client.query(
            "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
        );

        if (existingAdmin.rowCount > 0) {
            throw new Error("An administrator already exists.");
        }

        const result = await client.query(`
            INSERT INTO users (
                email,
                password_hash,
                role,
                customer_id,
                status,
                must_change_password
            )
            VALUES ($1, $2, 'admin', NULL, 'active', FALSE)
            RETURNING id, email, role, status;
        `, [email, passwordHash]);

        await client.query("COMMIT");

        console.log("Administrator created successfully!");
        console.log(result.rows[0]);

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
}

createAdmin()
    .catch((error) => {
        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await pool.end();
    });
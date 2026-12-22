const express = require("express");
const session = require("express-session");
const connectPgSimple = require("connect-pg-simple");

const pool = require("./db");

const productsRouter = require("./routes/product");
const inventoryRouter = require("./routes/inventory");
const pricingRouter = require("./routes/pricing");
const ordersRouter = require("./routes/orders");
const orderItemsRouter = require("./routes/order_items");
const helmet = require("helmet");
const app = express();
const PORT = 3000;
const authRouter = require("./routes/auth");
const isProduction = process.env.NODE_ENV === "production";
app.disable("x-powered-by");

app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                "upgrade-insecure-requests": isProduction ? [] : null
            }
        },
        strictTransportSecurity: isProduction
            ? undefined
            : false
    })
);

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long.");
}

if (isProduction) {
    app.set("trust proxy", 1);
}

app.use(express.json());

// PostgreSQL-backed session storage
const PgSession = connectPgSimple(session);

app.use(session({
    store: new PgSession({
        pool,
        tableName: "user_sessions",
        createTableIfMissing: true
    }),

    name: "beansupply.sid",
    secret: process.env.SESSION_SECRET,

    resave: false,
    saveUninitialized: false,
    rolling: true,

    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        maxAge: 8 * 60 * 60 * 1000
    }
}));

app.get("/", (req, res) => {
    res.send("BeanSupply backend is alive ☕");
});

app.use("/api/auth", authRouter);

app.use("/api/products", productsRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/pricing", pricingRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/order_items", orderItemsRouter);

app.listen(PORT, () => {
    console.log(`BeanSupply server running on port ${PORT}`);
});
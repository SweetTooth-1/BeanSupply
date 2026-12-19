import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./AdminDashboard.css";

function AdminDashboard() {
    const { csrfToken } = useAuth();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [expandedOrderId, setExpandedOrderId] = useState(null);
    const [orderItems, setOrderItems] = useState({});
    const [itemsLoading, setItemsLoading] = useState({});
    const [actionLoading, setActionLoading] = useState(null);
    const [actionError, setActionError] = useState({});
    const [actionSuccess, setActionSuccess] = useState({});
    const [inventory, setInventory] = useState([]);
    const [inventoryLoading, setInventoryLoading] = useState(true);
    const [inventoryError, setInventoryError] = useState("");

    const [stockInputs, setStockInputs] = useState({});
    const [reorderInputs, setReorderInputs] = useState({});
    const [inventoryActionLoading, setInventoryActionLoading] = useState(null);
    const [inventoryActionError, setInventoryActionError] = useState({});
    const [inventoryActionSuccess, setInventoryActionSuccess] = useState({});


    useEffect(() => {
        const fetchOrders = async () => {
            try {
                const response = await fetch("/api/orders", {
    credentials: "include"
});

                if (!response.ok) {
                    throw new Error("Could not load orders.");
                }

                const data = await response.json();
                setOrders(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchOrders();
    }, []);

    useEffect(() => {
    const fetchInventory = async () => {
        try {
            const response = await fetch("/api/inventory", {
    credentials: "include"
});

            if (!response.ok) {
                throw new Error("Could not load inventory.");
            }

            const data = await response.json();
            setInventory(data);
        } catch (err) {
            setInventoryError(err.message);
        } finally {
            setInventoryLoading(false);
        }
    };

    fetchInventory();
}, []);

    const pendingOrders = orders.filter(
        (order) => order.status === "Pending"
    ).length;

    const confirmedOrders = orders.filter(
        (order) => order.status === "Confirmed"
    ).length;

    const lowStockItems = inventory.filter(
    (item) =>
        Number(item.quantity_available) > 0 &&
        Number(item.quantity_available) <= Number(item.reorder_level)
);

const outOfStockItems = inventory.filter(
    (item) => Number(item.quantity_available) <= 0
);

const healthyStockItems = inventory.filter(
    (item) =>
        Number(item.quantity_available) > Number(item.reorder_level)
);

const totalStockUnits = inventory.reduce(
    (total, item) => total + Number(item.quantity_available),
    0
);

    const formatDate = (date) =>
        new Date(date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });

    const formatPrice = (amount) =>
        Number(amount).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        });

        const toggleOrderDetails = async (orderId) => {
    if (expandedOrderId === orderId) {
        setExpandedOrderId(null);
        return;
    }
    
    setExpandedOrderId(orderId);

    if (orderItems[orderId]) return;

    setItemsLoading((prev) => ({ ...prev, [orderId]: true }));
    setActionError((prev) => ({
    ...prev,
    [orderId]: ""
}));

    try {
        const response = await fetch(`/api/order_items/${orderId}`, {
    credentials: "include"
});

        if (!response.ok) {
            throw new Error("Could not load order details.");
        }

        const data = await response.json();

        setOrderItems((prev) => ({
            ...prev,
            [orderId]: data
        }));
    } catch (err) {
        setActionError((prev) => ({
            ...prev,
            [orderId]: err.message
        }));
    } finally {
        setItemsLoading((prev) => ({
            ...prev,
            [orderId]: false
        }));
    }
};
const handleConfirmOrder = async (orderId) => {
    setActionLoading(orderId);

    setActionError((prev) => ({
        ...prev,
        [orderId]: ""
    }));

    setActionSuccess((prev) => ({
        ...prev,
        [orderId]: ""
    }));

    try {
        const response = await fetch(
    `/api/orders/${orderId}/confirm`,
    {
        method: "PATCH",
        credentials: "include",
        headers: {
            "X-CSRF-Token": csrfToken
        }
    }
);

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Order confirmation failed."
            );
        }

        setOrders((prev) =>
            prev.map((order) =>
                order.id === orderId
                    ? { ...order, status: "Confirmed" }
                    : order
            )
        );
        try {
    const inventoryResponse = await fetch("/api/inventory");

    if (inventoryResponse.ok) {
        const updatedInventory = await inventoryResponse.json();
        setInventory(updatedInventory);
    }
} catch (err) {
    console.error("Could not refresh inventory:", err);
}

        setActionSuccess((prev) => ({
            ...prev,
            [orderId]: "Order confirmed successfully!"
        }));

    } catch (err) {
        setActionError((prev) => ({
            ...prev,
            [orderId]: err.message
        }));
    } finally {
        setActionLoading(null);
    }
};
const handleReceiveStock = async (productId) => {
    const quantity = Number(stockInputs[productId]);

    if (!Number.isFinite(quantity) || quantity <= 0) {
        setInventoryActionError((prev) => ({
            ...prev,
            [productId]: "Enter a quantity greater than zero."
        }));
        return;
    }
    

    const actionKey = `receive-${productId}`;
    setInventoryActionLoading(actionKey);

    setInventoryActionError((prev) => ({
        ...prev,
        [productId]: ""
    }));

    setInventoryActionSuccess((prev) => ({
        ...prev,
        [productId]: ""
    }));

    try {
        const response = await fetch(
            `/api/inventory/${productId}/receive`,
            {
    method: "PATCH",
    credentials: "include",
    headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken
    },
    body: JSON.stringify({ quantity })
}
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not receive stock.");
        }

        setInventory((prev) =>
            prev.map((item) =>
                item.product_id === productId
                    ? data.inventory
                    : item
            )
        );

        setStockInputs((prev) => ({
            ...prev,
            [productId]: ""
        }));

        setInventoryActionSuccess((prev) => ({
            ...prev,
            [productId]: data.message
        }));

    } catch (err) {
        setInventoryActionError((prev) => ({
            ...prev,
            [productId]: err.message
        }));
    } finally {
        setInventoryActionLoading(null);
    }
};
const handleUpdateReorderLevel = async (productId) => {
    const currentItem = inventory.find(
        (item) => item.product_id === productId
    );

    const rawValue =
        reorderInputs[productId] ?? currentItem?.reorder_level;

    const reorderLevel = Number(rawValue);

    if (
        rawValue === "" ||
        !Number.isFinite(reorderLevel) ||
        reorderLevel < 0
    ) {
        setInventoryActionError((prev) => ({
            ...prev,
            [productId]: "Enter a valid reorder level."
        }));
        return;
    }

    setInventoryActionLoading(`reorder-${productId}`);

    setInventoryActionError((prev) => ({
        ...prev,
        [productId]: ""
    }));

    setInventoryActionSuccess((prev) => ({
        ...prev,
        [productId]: ""
    }));

    try {
        const response = await fetch(
            `/api/inventory/${productId}/reorder-level`,
           {
    method: "PATCH",
    credentials: "include",
    headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken
    },
    body: JSON.stringify({ reorderLevel })
}
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || "Could not update reorder level."
            );
        }

        setInventory((prev) =>
            prev.map((item) =>
                item.product_id === productId
                    ? data.inventory
                    : item
            )
        );

        setReorderInputs((prev) => ({
            ...prev,
            [productId]: String(data.inventory.reorder_level)
        }));

        setInventoryActionSuccess((prev) => ({
            ...prev,
            [productId]: data.message
        }));

    } catch (err) {
        setInventoryActionError((prev) => ({
            ...prev,
            [productId]: err.message
        }));
    } finally {
        setInventoryActionLoading(null);
    }
};
    return (
        <main className="admin-shell">

            <aside className="admin-sidebar">
                <div className="admin-brand">
                    <strong>BeanSupply</strong>
                    <span>ADMIN CONSOLE</span>
                </div>

                <nav className="admin-navigation">
                    <a href="#overview" className="active">
                        Overview
                    </a>

                    <a href="#orders">
                        Orders
                    </a>
                    <a href="#inventory">
    Inventory
</a>

                    <Link to="/">
                        View Storefront
                    </Link>
                </nav>

                <div className="admin-sidebar-footer">
                    Wholesale Management
                </div>
            </aside>

            <div className="admin-main">

                <header className="admin-topbar">
                    <span>ADMINISTRATION</span>
                    <span>BeanSupply Workspace</span>
                </header>

                <section className="admin-content" id="overview">

                    <div className="admin-page-heading">
                        <span>OVERVIEW</span>
                        <h1>Dashboard</h1>
                        <p>Here's what's happening with your business.</p>
                    </div>

                    {!loading && !error && (
                        <section className="admin-stats">
                            <article className="admin-stat-card">
                                <span>Total Orders</span>
                                <strong>{orders.length}</strong>
                            </article>

                            <article className="admin-stat-card">
                                <span>Pending Orders</span>
                                <strong>{pendingOrders}</strong>
                            </article>

                            <article className="admin-stat-card">
                                <span>Confirmed Orders</span>
                                <strong>{confirmedOrders}</strong>
                            </article>
                        </section>
                    )}

<section className="admin-inventory" id="inventory">
    <div className="admin-section-heading">
        <div>
            <h2>Inventory Overview</h2>
            <p>Monitor available stock and replenishment levels.</p>
        </div>

        <span>{inventory.length} products</span>
    </div>

    {inventoryLoading && <p>Loading inventory...</p>}

    {inventoryError && (
        <p className="inventory-error">{inventoryError}</p>
    )}

    {!inventoryLoading && !inventoryError && (
        <>
            <div className="inventory-summary-cards">
                <article>
                    <span>Total Available Stock</span>
                    <strong>
                        {totalStockUnits.toLocaleString("en-IN")} kg
                    </strong>
                </article>

                <article>
                    <span>Healthy Products</span>
                    <strong>{healthyStockItems.length}</strong>
                </article>

                <article>
                    <span>Low Stock</span>
                    <strong>{lowStockItems.length}</strong>
                </article>

                <article>
                    <span>Out of Stock</span>
                    <strong>{outOfStockItems.length}</strong>
                </article>
            </div>

            {(lowStockItems.length > 0 || outOfStockItems.length > 0) && (
                <div className="inventory-alert">
                    <strong>Inventory requires attention</strong>
                    <p>
                        {[
                            ...lowStockItems,
                            ...outOfStockItems
                        ].map((item) => item.product_name).join(", ")}
                    </p>
                </div>
            )}

            <div className="admin-table-wrapper">
                <table className="admin-orders-table admin-inventory-table">
    <thead>
        <tr>
            <th>Product</th>
            <th>Available Stock</th>
            <th>Reorder Level</th>
            <th>Status</th>
            <th>Stock Management</th>
        </tr>
    </thead>

    <tbody>
        {inventory.map((item) => {
            const quantity = Number(item.quantity_available);
            const reorderLevel = Number(item.reorder_level);

            const status = quantity <= 0
                ? "Out of Stock"
                : quantity <= reorderLevel
                    ? "Low Stock"
                    : "In Stock";

            const statusClass = status.toLowerCase().replaceAll(" ", "-");

            const receiving =
                inventoryActionLoading === `receive-${item.product_id}`;

            const updating =
                inventoryActionLoading === `reorder-${item.product_id}`;

            return (
                <tr key={item.product_id}>
                    <td>{item.product_name}</td>

                    <td>{quantity.toLocaleString("en-IN")} kg</td>

                    <td>{reorderLevel.toLocaleString("en-IN")} kg</td>

                    <td>
                        <span className={`inventory-status ${statusClass}`}>
                            {status}
                        </span>
                    </td>

                    <td>
                        <div className="inventory-controls">
                            <div className="inventory-control-group">
                                <label htmlFor={`receive-${item.product_id}`}>
                                    Receive stock (kg)
                                </label>

                                <div className="inventory-control-input">
                                    <input
                                        id={`receive-${item.product_id}`}
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        placeholder="Quantity"
                                        value={stockInputs[item.product_id] ?? ""}
                                        onChange={(e) =>
                                            setStockInputs((prev) => ({
                                                ...prev,
                                                [item.product_id]: e.target.value
                                            }))
                                        }
                                    />

                                    <button
                                        type="button"
                                        onClick={() => handleReceiveStock(item.product_id)}
                                        disabled={receiving}
                                    >
                                        {receiving ? "Saving..." : "Receive"}
                                    </button>
                                </div>
                            </div>

                            <div className="inventory-control-group">
                                <label htmlFor={`reorder-${item.product_id}`}>
                                    Reorder level (kg)
                                </label>

                                <div className="inventory-control-input">
                                    <input
                                        id={`reorder-${item.product_id}`}
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={
                                            reorderInputs[item.product_id] ??
                                            item.reorder_level
                                        }
                                        onChange={(e) =>
                                            setReorderInputs((prev) => ({
                                                ...prev,
                                                [item.product_id]: e.target.value
                                            }))
                                        }
                                    />

                                    <button
                                        type="button"
                                        onClick={() => handleUpdateReorderLevel(item.product_id)}
                                        disabled={updating}
                                    >
                                        {updating ? "Saving..." : "Update"}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {inventoryActionError[item.product_id] && (
                            <p className="admin-action-error" role="alert">
                                {inventoryActionError[item.product_id]}
                            </p>
                        )}

                        {inventoryActionSuccess[item.product_id] && (
                            <p className="admin-action-success" role="status">
                                {inventoryActionSuccess[item.product_id]}
                            </p>
                        )}
                    </td>
                </tr>
            );
        })}
    </tbody>
</table>
            </div>
        </>
    )}
</section>
                    <section className="admin-orders" id="orders">
                        <div className="admin-section-heading">
                            <div>
                                <h2>Recent Orders</h2>
                                <p>Manage incoming wholesale orders.</p>
                            </div>

                            <span>{orders.length} orders</span>
                        </div>

                        {loading && <p>Loading orders...</p>}

                        {error && <p>{error}</p>}

                        {!loading && !error && orders.length === 0 && (
                            <p>No orders have been placed yet.</p>
                        )}

                        {!loading && !error && orders.length > 0 && (
                            <div className="admin-table-wrapper">
                                <table className="admin-orders-table">
                                    <thead>
    <tr>
        <th>Order</th>
        <th>Customer</th>
        <th>Date</th>
        <th>Total</th>
        <th>Status</th>
        <th>Actions</th>
    </tr>
</thead>

<tbody>
    {orders.map((order) => {
        const isExpanded = expandedOrderId === order.id;

        return (
            <Fragment key={order.id}>
                <tr>
                    <td>#{order.id}</td>
                    <td>{order.brand_name}</td>
                    <td>{formatDate(order.order_date)}</td>
                    <td>{formatPrice(order.total_amount)}</td>

                    <td>
                        <span className={`admin-order-status ${order.status.toLowerCase()}`}>
                            {order.status}
                        </span>
                    </td>

                    <td>
                        <div className="admin-order-actions">
                            <button
                                type="button"
                                className="view-details-button"
                                onClick={() => toggleOrderDetails(order.id)}
                                aria-expanded={isExpanded}
                            >
                                {isExpanded ? "Hide Details" : "View Details"}
                            </button>

                            {order.status === "Pending" && (
                                <button
                                    type="button"
                                    className="confirm-order-button"
                                    onClick={() => handleConfirmOrder(order.id)}
                                    disabled={actionLoading === order.id}
                                >
                                    {actionLoading === order.id
                                        ? "Confirming..."
                                        : "Confirm Order"}
                                </button>
                            )}
                        </div>

                        {actionError[order.id] && (
                            <p className="admin-action-error" role="alert">
                                {actionError[order.id]}
                            </p>
                        )}

                        {actionSuccess[order.id] && (
                            <p className="admin-action-success" role="status">
                                {actionSuccess[order.id]}
                            </p>
                        )}
                    </td>
                </tr>

                {isExpanded && (
                    <tr className="admin-detail-row">
                        <td colSpan={6}>
                            <div className="admin-order-details">
                                <h3>Order #{order.id} — Product Details</h3>

                                {itemsLoading[order.id] && (
                                    <p>Loading products...</p>
                                )}

                                {!itemsLoading[order.id] &&
                                    orderItems[order.id]?.length > 0 && (
                                        <div className="admin-detail-list">
                                            {orderItems[order.id].map((item) => (
                                                <div
                                                    className="admin-detail-item"
                                                    key={`${item.order_id}-${item.product_name}`}
                                                >
                                                    <div>
                                                        <strong>{item.product_name}</strong>
                                                        <p>
                                                            {Number(item.quantity).toLocaleString("en-IN")} × {formatPrice(item.unit_price)}
                                                        </p>
                                                    </div>

                                                    <strong>
                                                        {formatPrice(item.subtotal)}
                                                    </strong>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                {!itemsLoading[order.id] &&
                                    orderItems[order.id]?.length === 0 && (
                                        <p>No products found for this order.</p>
                                    )}

                                <div className="admin-detail-total">
                                    <span>Order Total</span>
                                    <strong>{formatPrice(order.total_amount)}</strong>
                                </div>
                            </div>
                        </td>
                    </tr>
                )}
            </Fragment>
        );
    })}
</tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </section>
                <footer className="admin-footer">
    <span>
        © {new Date().getFullYear()} BeanSupply
    </span>

    <span>
        Designed & developed by Sweet_tooth
    </span>
</footer>
            </div>
        </main>
        
    );
    
}

export default AdminDashboard;
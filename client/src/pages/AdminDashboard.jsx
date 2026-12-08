import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./AdminDashboard.css";

function AdminDashboard() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [expandedOrderId, setExpandedOrderId] = useState(null);
const [orderItems, setOrderItems] = useState({});
const [itemsLoading, setItemsLoading] = useState({});
const [actionLoading, setActionLoading] = useState(null);
const [actionError, setActionError] = useState({});
const [actionSuccess, setActionSuccess] = useState({});

    useEffect(() => {
        const fetchOrders = async () => {
            try {
                const response = await fetch("/api/orders");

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

    const pendingOrders = orders.filter(
        (order) => order.status === "Pending"
    ).length;

    const confirmedOrders = orders.filter(
        (order) => order.status === "Confirmed"
    ).length;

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
        const response = await fetch(`/api/order_items/${orderId}`);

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
            { method: "PATCH" }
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
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./OrderHistory.css";

const CUSTOMER_ID = 1;

function OrderHistory() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [expandedOrderId, setExpandedOrderId] = useState(null);
    const [orderItems, setOrderItems] = useState({});
    const [itemsLoading, setItemsLoading] = useState({});
    const [itemsError, setItemsError] = useState({});

    useEffect(() => {
        const fetchOrders = async () => {
            try {
                const response = await fetch(
                    `/api/orders/customer/${CUSTOMER_ID}`
                );

                if (!response.ok) {
                    throw new Error("Could not load your orders.");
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

    const totalOrders = orders.length;

const pendingOrders = orders.filter(
    (order) => order.status === "Pending"
).length;

const confirmedOrders = orders.filter(
    (order) => order.status === "Confirmed"
).length;

    const toggleOrderDetails = async (orderId) => {
        if (expandedOrderId === orderId) {
            setExpandedOrderId(null);
            return;
        }

        setExpandedOrderId(orderId);

        // Use cached items if this order was already opened.
        if (orderItems[orderId]) return;

        setItemsLoading((prev) => ({ ...prev, [orderId]: true }));
        setItemsError((prev) => ({ ...prev, [orderId]: "" }));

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
            setItemsError((prev) => ({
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

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    };

    const formatPrice = (amount) => {
        return Number(amount).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        });
    };

    return (
        <main className="order-history-page">
            <h1>My Orders</h1>
            <p>Keep track of your coffee orders.</p>
            {!loading && !error && (
    <section className="order-overview" aria-label="Order overview">
        <article className="overview-card">
            <span>Total Orders</span>
            <strong>{totalOrders}</strong>
        </article>

        <article className="overview-card">
            <span>Pending</span>
            <strong>{pendingOrders}</strong>
        </article>

        <article className="overview-card">
            <span>Confirmed</span>
            <strong>{confirmedOrders}</strong>
        </article>
    </section>
)}

            {loading && <p>Loading your orders...</p>}

            {error && <p>{error}</p>}

            {!loading && !error && orders.length === 0 && (
                <section>
                    <h2>No orders yet</h2>
                    <p>Your orders will appear here once you place one.</p>
                    <Link to="/#catalogue">Explore our coffee</Link>
                </section>
            )}

            {!loading && !error && orders.length > 0 && (
                <section className="order-list">
                    {orders.map((order) => {
                        const isExpanded = expandedOrderId === order.id;

                        return (
                            <article className="order-card" key={order.id}>
                                <div className="order-card-summary">
                                    <div>
                                        <h2>Order #{order.id}</h2>
                                        <p>{formatDate(order.order_date)}</p>
                                    </div>

                                    <span className={`order-status ${order.status.toLowerCase()}`}>
                                        {order.status}
                                    </span>

                                    <strong>{formatPrice(order.total_amount)}</strong>

                                    <button
                                        className="order-details-button"
                                        type="button"
                                        onClick={() => toggleOrderDetails(order.id)}
                                        aria-expanded={isExpanded}
                                        aria-controls={`order-details-${order.id}`}
                                    >
                                        {isExpanded ? "Hide Details" : "View Details"}
                                    </button>
                                </div>

                                {isExpanded && (
                                    <div
                                        className="order-details"
                                        id={`order-details-${order.id}`}
                                    >
                                        {itemsLoading[order.id] && (
                                            <p>Loading order details...</p>
                                        )}

                                        {itemsError[order.id] && (
                                            <p>{itemsError[order.id]}</p>
                                        )}

                                        {!itemsLoading[order.id] &&
                                            !itemsError[order.id] &&
                                            orderItems[order.id]?.length > 0 && (
                                                <div className="order-item-list">
                                                    {orderItems[order.id].map((item) => (
                                                        <div
                                                            className="order-item-row"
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
                                            !itemsError[order.id] &&
                                            orderItems[order.id]?.length === 0 && (
                                                <p>No items found for this order.</p>
                                            )}
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </section>
            )}
        </main>
    );
}

export default OrderHistory;
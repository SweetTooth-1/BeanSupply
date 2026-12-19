import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import "./Checkout.css";

function Checkout() {
    const { cartItems, clearCart } = useCart();
    const { user, csrfToken } = useAuth();

    const [pricedItems, setPricedItems] = useState([]);
    const [pricingLoading, setPricingLoading] = useState(true);
    const [pricingError, setPricingError] = useState("");

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [orderResult, setOrderResult] = useState(null);

    // Always load prices for the currently authenticated customer.
    useEffect(() => {
        let cancelled = false;

        async function fetchCurrentPrices() {
            if (!user?.customerId || cartItems.length === 0) {
                setPricedItems([]);
                setPricingError("");
                setPricingLoading(false);
                return;
            }

            try {
                setPricingLoading(true);
                setPricingError("");

                const response = await fetch(
                    `/api/pricing/${user.customerId}`,
                    { credentials: "include" }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Could not load wholesale pricing."
                    );
                }

                const updatedItems = cartItems.map(item => {
                    const priceRow = data.find(
                        price => Number(price.product_id) === Number(item.id)
                    );

                    return {
                        ...item,
                        unitPrice: priceRow
                            ? Number(priceRow.price)
                            : null
                    };
                });

                if (cancelled) return;

                setPricedItems(updatedItems);

                if (updatedItems.some(
                    item => item.unitPrice === null ||
                        !Number.isFinite(item.unitPrice)
                )) {
                    setPricingError(
                        "A price is not configured for one or more products. Please contact the administrator."
                    );
                }

            } catch (err) {
                if (!cancelled) {
                    setPricingError(err.message);
                }

            } finally {
                if (!cancelled) {
                    setPricingLoading(false);
                }
            }
        }

        fetchCurrentPrices();

        return () => {
            cancelled = true;
        };
    }, [cartItems, user?.customerId]);

    const totalAmount = pricedItems.reduce(
        (total, item) =>
            total + item.quantity * (item.unitPrice ?? 0),
        0
    );

    async function handlePlaceOrder() {
        try {
            setIsSubmitting(true);
            setError("");

            if (!csrfToken) {
                throw new Error(
                    "Your security session is not ready. Please refresh and try again."
                );
            }

            if (!pricedItems.length || pricingError) {
                throw new Error(
                    "Please resolve the pricing issue before placing your order."
                );
            }

            const response = await fetch("/api/orders", {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRF-Token": csrfToken
                },
                body: JSON.stringify({
                    items: pricedItems.map(item => ({
                        productId: item.id,
                        quantity: item.quantity
                    }))
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error ||
                    data.message ||
                    "Failed to place order."
                );
            }

            setOrderResult(data);
            clearCart();

        } catch (err) {
            setError(err.message);

        } finally {
            setIsSubmitting(false);
        }
    }

    const formatPrice = amount =>
        Number(amount).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        });

    if (orderResult) {
        return (
            <main className="checkout-page">
                <section className="order-success">
                    <div className="success-heading">
                        <h1>Order placed successfully!</h1>
                        <p>
                            Your order is now in BeanSupply's system.
                        </p>
                    </div>

                    <div className="order-meta">
                        <p>
                            Order number: <strong>#{orderResult.orderId}</strong>
                        </p>

                        <p>
                            Status: <strong>{orderResult.status}</strong>
                        </p>
                    </div>

                    <div className="receipt-items">
                        <h2>Order Details</h2>

                        {orderResult.items.map(item => (
                            <article key={item.productId}>
                                <div>
                                    <h3>{item.name}</h3>
                                    <p>
                                        {item.quantity} × {formatPrice(item.unitPrice)}
                                    </p>
                                </div>

                                <strong>
                                    {formatPrice(item.subtotal)}
                                </strong>
                            </article>
                        ))}
                    </div>

                    <div className="receipt-total">
                        <span>Order Total</span>
                        <strong>
                            {formatPrice(orderResult.totalAmount)}
                        </strong>
                    </div>

                    <Link to="/orders" className="continue-shopping">
                        View My Orders →
                    </Link>
                </section>
            </main>
        );
    }

    if (cartItems.length === 0) {
        return (
            <main className="checkout-page">
                <h1>Your cart is empty</h1>
                <Link to="/#catalogue">Explore our coffee</Link>
            </main>
        );
    }

    return (
        <main className="checkout-page">
            <h1>Review Your Order</h1>

            {pricingLoading && (
                <p>Refreshing your wholesale prices...</p>
            )}

            {pricingError && (
                <p className="checkout-error" role="alert">
                    {pricingError}
                </p>
            )}

            {error && (
                <p className="checkout-error" role="alert">
                    {error}
                </p>
            )}

            {!pricingLoading && !pricingError && (
                <>
                    <section className="checkout-items">
                        {pricedItems.map(item => (
                            <article key={item.id}>
                                <h3>{item.name}</h3>

                                <p>Quantity: {item.quantity}</p>

                                <p>
                                    Unit price: {formatPrice(item.unitPrice)}
                                </p>

                                <p>
                                    Subtotal: {formatPrice(
                                        item.quantity * item.unitPrice
                                    )}
                                </p>
                            </article>
                        ))}
                    </section>

                    <section className="checkout-summary">
                        <h2 className="checkout-total">
                            <span>Grand Total</span>
                            <strong>{formatPrice(totalAmount)}</strong>
                        </h2>

                        <button
                            type="button"
                            className="place-order-button"
                            onClick={handlePlaceOrder}
                            disabled={
                                isSubmitting ||
                                pricingLoading ||
                                Boolean(pricingError)
                            }
                        >
                            <span>
                                {isSubmitting
                                    ? "Placing order..."
                                    : "Place Order"}
                            </span>

                            <span className="place-order-total">
                                {isSubmitting
                                    ? "Please wait"
                                    : `${formatPrice(totalAmount)} →`}
                            </span>
                        </button>
                    </section>
                </>
            )}

            <Link to="/cart">Back to Cart</Link>
        </main>
    );
}

export default Checkout;
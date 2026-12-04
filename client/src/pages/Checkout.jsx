import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import "./Checkout.css";
import { useState } from "react";

function Checkout() {
    const { cartItems, clearCart } = useCart();

    const totalAmount = cartItems.reduce(
        (total, item) => total + item.quantity * item.unitPrice,
        0
    );
    const [isSubmitting, setIsSubmitting] = useState(false);
const [error, setError] = useState("");
const [orderResult, setOrderResult] = useState(null);

const handlePlaceOrder = async () => {
    try {
        setIsSubmitting(true);
        setError("");

        const response = await fetch("/api/orders", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                customerId: 1,
                items: cartItems.map(item => ({
                    productId: item.id,
                    quantity: item.quantity
                }))
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Failed to place order");
        }

        setOrderResult({
    ...data,
    items: cartItems.map(item => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice
    }))
});

clearCart();

    } catch (error) {
        setError(error.message);

    } finally {
        setIsSubmitting(false);
    }
};


    return (
    <main className="checkout-page">

        {orderResult ? (
            <section className="order-success">
        <div className="success-heading">
            <h1>Order placed successfully!</h1>
            <p>Your order is now in BeanSupply's system.</p>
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
                <article key={item.id}>
                    <div>
                        <h3>{item.name}</h3>
                        <p>
                            {item.quantity} × ₹
                            {Number(item.unitPrice).toLocaleString("en-IN")}
                        </p>
                    </div>

                    <strong>
                        ₹{(item.quantity * item.unitPrice).toLocaleString("en-IN")}
                    </strong>
                </article>
            ))}
        </div>

        <div className="receipt-total">
            <span>Order Total</span>
            <strong>
                ₹{Number(orderResult.totalAmount).toLocaleString("en-IN")}
            </strong>
        </div>

        <Link to="/#catalogue" className="continue-shopping">
            Continue Shopping →
        </Link>
    </section>

        ) : cartItems.length === 0 ? (
            <section>
                <h1>Your cart is empty</h1>
                <Link to="/#catalogue">Explore our coffee</Link>
            </section>

        ) : (
            <>
                <h1>Review Your Order</h1>

                {error && (
                    <p className="checkout-error" role="alert">
                        {error}
                    </p>
                )}

                <section className="checkout-items">
                    {cartItems.map(item => (
                        <article key={item.id}>
                            <h3>{item.name}</h3>

                            <p>Quantity: {item.quantity}</p>

                            <p>
                                Unit price: ₹{item.unitPrice.toLocaleString("en-IN")}
                            </p>

                            <p>
                                Subtotal: ₹
                                {(item.quantity * item.unitPrice).toLocaleString("en-IN")}
                            </p>
                        </article>
                    ))}
                </section>

                <section className="checkout-summary">
                    <h2 className="checkout-total">
    <span>Grand Total</span>
    <strong>
        ₹{totalAmount.toLocaleString("en-IN")}
    </strong>
</h2>

                    <button
    type="button"
    className="place-order-button"
    onClick={handlePlaceOrder}
    disabled={isSubmitting}
>
    <span>
        {isSubmitting ? "Placing order..." : "Place Order"}
    </span>

    <span className="place-order-total">
        {isSubmitting
            ? "Please wait"
            : `₹${totalAmount.toLocaleString("en-IN")} →`}
    </span>
</button>
                </section>

                <Link to="/cart">Back to Cart</Link>
            </>
        )}

    </main>
)};

export default Checkout;
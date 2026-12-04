
import { useCart } from "../context/CartContext";
import { productImages } from "../data/productImages";
import { Link } from "react-router-dom";
import "./Cart.css";

function Cart() {
    const { cartItems, updateQuantity, removeFromCart } = useCart();

    const cartTotal = cartItems.reduce(
        (total, item) => total + item.quantity * item.unitPrice,
        0
    );

    return (
        <main className="cart-page">
            <div className="cart-heading">
                <h1>Your Cart</h1>
                <p>{cartItems.length} product types</p>
            </div>

            {cartItems.length === 0 ? (
                <section className="cart-empty">
                    <h2>Your cart is empty</h2>
                    <Link to="/#catalogue">Explore our coffee</Link>
                </section>
            ) : (
                <div className="cart-layout">
                    <section className="cart-items">
                        {cartItems.map(item => (
                            <article className="cart-item" key={item.id}>
                                <img
                                    className="cart-item-image"
                                    src={productImages[item.name]}
                                    alt={`${item.name} coffee packaging`}
                                />

                                <div className="cart-item-details">
                                    <h2>{item.name}</h2>

                                    <p>
                                        {item.weight} {item.unit} per unit
                                    </p>

                                    <p>
                                        ₹{item.unitPrice.toLocaleString("en-IN")} / unit
                                    </p>

                                    <div className="cart-controls">
                                        <button
                                            type="button"
                                            aria-label={`Decrease ${item.name} quantity`}
                                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                        >
                                            −
                                        </button>

                                        <span>{item.quantity}</span>

                                        <button
                                            type="button"
                                            aria-label={`Increase ${item.name} quantity`}
                                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                        >
                                            +
                                        </button>

                                        <button
                                            type="button"
                                            className="cart-remove-button"
                                            onClick={() => removeFromCart(item.id)}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>

                                <div className="cart-item-subtotal">
                                    <span>Subtotal</span>
                                    <strong>
                                        ₹{(item.quantity * item.unitPrice).toLocaleString("en-IN")}
                                    </strong>
                                </div>
                            </article>
                        ))}
                    </section>

                    <aside className="cart-summary">
                        <h2>Order Summary</h2>

                        <div className="cart-total">
                            <span>Grand Total</span>
                            <strong>₹{cartTotal.toLocaleString("en-IN")}</strong>
                        </div>

                        <Link to="/checkout" className="checkout-button">
                            Proceed to Checkout →
                        </Link>
                    </aside>
                </div>
            )}
        </main>
    );
}

export default Cart;

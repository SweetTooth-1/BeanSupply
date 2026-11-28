import { useCart } from "../context/CartContext";
import "./Cart.css";

function Cart() {
    const { cartItems, updateQuantity, removeFromCart } = useCart();
    const cartTotal = cartItems.reduce(
    (total, item) => total + (item.quantity * item.unitPrice),
    0
);

    return (
        <main className="cart-page">
            <h1>Your Cart</h1>

            {cartItems.length === 0 ? (
                <p>Your cart is empty.</p>
            ) : (
                <div>
                    {cartItems.map(item => (
                        <article key={item.id}>
                            <h3>{item.name}</h3>

                            <p>
                                Quantity: {item.quantity}
                            </p>

                            <p>
                                Unit price: ₹{item.unitPrice}
                            </p>

                            <p>
                                Subtotal: ₹{item.quantity * item.unitPrice}
                            </p>
                            <div className="cart-controls">
    <button
        type="button"
        onClick={() => updateQuantity(item.id, item.quantity - 1)}
    >
        −
    </button>

    <span>{item.quantity}</span>

    <button
        type="button"
        onClick={() => updateQuantity(item.id, item.quantity + 1)}
    >
        +
    </button>

    <button
        type="button"
        onClick={() => removeFromCart(item.id)}
    >
        Remove
    </button>
</div>
                            
                        </article>
                        
                    ))}
                </div>
                
            
            )}
            <p className="cart-total">
            Grand total: ₹{cartTotal.toLocaleString("en-IN")}
            </p>
        </main>
    );
}

export default Cart;
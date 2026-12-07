import "./Header.css";
import { useCart } from "../context/CartContext";
import { Link } from "react-router-dom";

function Header() {
    const { cartItems } = useCart();

const cartCount = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
);
    return (
        <header className="site-header">
            <div className="brand">
                BeanSupply
            </div>

            <nav className="navigation">
    <Link to="/">Home</Link>
    <Link to="/#catalogue">Our Coffee</Link>
            </nav>

            <div className="header-actions">
    <Link to="/orders" className="my-orders-button">
        My Orders
    </Link>

    <Link to="/cart" className="cart-button">
        Cart ({cartCount})
    </Link>
</div>
        </header>
    );
}

export default Header;
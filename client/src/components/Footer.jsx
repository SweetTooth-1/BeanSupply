import "./Footer.css";
import { Link } from "react-router-dom";

function Footer() {
    return (
        <footer className="site-footer">
            <div className="footer-content">
                <div className="footer-brand">
                    <strong>BeanSupply</strong>
                    <p>Wholesale coffee, made simpler.</p>
                </div>

                <nav className="footer-links">
                    <Link to="/">Home</Link>
                    <Link to="/#catalogue">Our Coffee</Link>
                    <Link to="/orders">My Orders</Link>
                </nav>
            </div>

            <div className="footer-bottom">
                <span>
                    © {new Date().getFullYear()} BeanSupply. All rights reserved.
                </span>

                <span>
                    Designed & developed by <strong>Sweet_tooth</strong>
                </span>
            </div>
        </footer>
    );
}

export default Footer;
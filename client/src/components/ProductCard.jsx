import "./ProductCard.css";
import { Link } from "react-router-dom";

import { productImages } from "../data/productImages";

function ProductCard({ product, price }) {
    return (
        <Link
    to={`/products/${product.id}`}
    className="product-card">
        
            <img
    className="product-image"
    src={productImages[product.name]}
    alt={`${product.name} coffee packaging`}
/>
            <h3>{product.name}</h3>

            <p>{product.description}</p>

            <p className="product-weight">
                {product.weight} {product.unit}
            </p>

            <p className="product-price">
    {price != null
        ? `₹${Number(price).toLocaleString("en-IN")}`
        : "Price unavailable"}
            </p>

        </Link>
    );
}

export default ProductCard;
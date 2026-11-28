import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { productImages } from "../data/productImages";
import { useCart } from "../context/CartContext";
import "./ProductDetails.css";

function ProductDetails() {
    const { id } = useParams();
    const [product, setProduct] = useState(null);
    const [price, setPrice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [quantity, setQuantity] = useState(1);
    const { addToCart } = useCart();

useEffect(() => {
    async function fetchProductDetails() {
        try {
            setLoading(true);
            setError("");

            const [productsResponse, pricingResponse] = await Promise.all([
                fetch("/api/products"),
                fetch("/api/pricing/1")
            ]);

            if (!productsResponse.ok || !pricingResponse.ok) {
                throw new Error("Failed to fetch product details");
            }

            const productsData = await productsResponse.json();
            const pricingData = await pricingResponse.json();

            const selectedProduct = productsData.find(
                item => Number(item.id) === Number(id)
            );

            if (!selectedProduct) {
                throw new Error("Product not found");
            }

            const customerPrice = pricingData.find(
                item => Number(item.product_id) === Number(id)
            );

            if (!customerPrice) {
                throw new Error("No negotiated price found");
            }

            setProduct(selectedProduct);
            setPrice(Number(customerPrice.price));

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }
    }

    fetchProductDetails();
}, [id]);

    if (loading) {
    return <p>Loading product...</p>;
}

if (error) {
    return <p>{error}</p>;
}

return (
    <main className="product-details">

        <div className="product-image">
            <img
                src={productImages[product.name]}
                alt={`${product.name} coffee`}
            />
        </div>

        <div className="product-info">
            <h1>{product.name}</h1>

            <p className="product-weight">
                {product.weight} {product.unit} per unit
            </p>

            <p className="details-price">
                ₹{price.toLocaleString("en-IN")}
            </p>

            <div className="quantity-selector">
                <label htmlFor="quantity">Quantity</label>

                <div>
                    <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    >
                        −
                    </button>

                    <input
                        id="quantity"
                        type="number"
                        min="1"
                        value={quantity}
                        onChange={e =>
                            setQuantity(Math.max(1, Number(e.target.value) || 1))
                        }
                    />

                    <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => setQuantity(q => q + 1)}
                    >
                        +
                    </button>

                </div>
            </div>
            <button
                type="button"
                className="add-to-cart-button"
                onClick={() => addToCart(product, quantity, price)}>
                Add to Cart
                </button>

            <p className="product-description">
                {product.description}
            </p>
        </div>

    </main>
);
}

export default ProductDetails;
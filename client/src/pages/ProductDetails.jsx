import { useParams, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { productImages } from "../data/productImages";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import "./ProductDetails.css";

function ProductDetails() {
    const { id } = useParams();
    const { user, loading: authLoading } = useAuth();
    const { addToCart } = useCart();

    const [product, setProduct] = useState(null);
    const [price, setPrice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [pricingLoading, setPricingLoading] = useState(true);
    const [error, setError] = useState("");
    const [pricingMessage, setPricingMessage] = useState("");
    const [quantity, setQuantity] = useState(1);

    // Fetch public product details
    useEffect(() => {
        async function fetchProduct() {
            try {
                setLoading(true);
                setError("");

                const response = await fetch("/api/products");

                if (!response.ok) {
                    throw new Error("Failed to fetch products.");
                }

                const products = await response.json();

                const selectedProduct = products.find(
                    item => Number(item.id) === Number(id)
                );

                if (!selectedProduct) {
                    throw new Error("Product not found.");
                }

                setProduct(selectedProduct);

            } catch (error) {
                setError(error.message);

            } finally {
                setLoading(false);
            }
        }

        fetchProduct();
    }, [id]);

    // Fetch pricing only for the logged-in customer
    useEffect(() => {
        if (authLoading) return;

        let cancelled = false;

        async function fetchPrice() {
            setPrice(null);

            if (user?.role !== "customer" || !user.customerId) {
                setPricingLoading(false);
                setPricingMessage(
                    "Sign in with a customer account to view wholesale pricing."
                );
                return;
            }

            try {
                setPricingLoading(true);

                const response = await fetch(
                    `/api/pricing/${user.customerId}`,
                    { credentials: "include" }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Could not fetch product pricing."
                    );
                }

                const customerPrice = data.find(
                    item => Number(item.product_id) === Number(id)
                );

                if (!cancelled) {
                    if (customerPrice) {
                        setPrice(Number(customerPrice.price));
                        setPricingMessage("");
                    } else {
                        setPricingMessage(
                            "Wholesale pricing is not configured for this product yet."
                        );
                    }
                }

            } catch (error) {
                if (!cancelled) {
                    setPricingMessage(error.message);
                }

            } finally {
                if (!cancelled) {
                    setPricingLoading(false);
                }
            }
        }

        fetchPrice();

        return () => {
            cancelled = true;
        };
    }, [id, user, authLoading]);

    if (loading) return <p>Loading product...</p>;

    if (error) return <p>{error}</p>;

    const canAddToCart =
        user?.role === "customer" &&
        price !== null &&
        Number.isFinite(price);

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

                {price !== null ? (
                    <p className="details-price">
                        ₹{price.toLocaleString("en-IN")}
                    </p>
                ) : (
                    <p className="details-price">
                        {pricingLoading
                            ? "Loading wholesale price..."
                            : pricingMessage}
                    </p>
                )}

                <div className="quantity-selector">
                    <label htmlFor="quantity">Quantity</label>

                    <div>
                        <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                                setQuantity(q => Math.max(1, q - 1))
                            }
                        >
                            −
                        </button>

                        <input
                            id="quantity"
                            type="number"
                            min="1"
                            value={quantity}
                            onChange={e =>
                                setQuantity(
                                    Math.max(1, Number(e.target.value) || 1)
                                )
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

                {canAddToCart ? (
                    <button
                        type="button"
                        className="add-to-cart-button"
                        onClick={() => addToCart(product, quantity, price)}
                    >
                        Add to Cart
                    </button>
                ) : (
                    !user ? (
                        <Link to="/login">
                            Sign in to view pricing and order
                        </Link>
                    ) : (
                        <p>Customer pricing is required to add this product to your cart.</p>
                    )
                )}

                <p className="product-description">
                    {product.description}
                </p>
            </div>
        </main>
    );
}

export default ProductDetails;
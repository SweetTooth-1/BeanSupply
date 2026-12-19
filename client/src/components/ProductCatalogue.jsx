import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ProductCard from "./ProductCard";
import "./ProductCatalogue.css";

function ProductCatalogue() {
    const { user, loading: authLoading } = useAuth();

    const [products, setProducts] = useState([]);
    const [prices, setPrices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [pricingLoading, setPricingLoading] = useState(true);
    const [pricingMessage, setPricingMessage] = useState("");

    // Public product catalogue
    useEffect(() => {
        async function fetchProducts() {
            try {
                const response = await fetch("/api/products");

                if (!response.ok) {
                    throw new Error("Failed to fetch products.");
                }

                const data = await response.json();
                setProducts(data);

            } catch (error) {
                setError(error.message);

            } finally {
                setLoading(false);
            }
        }

        fetchProducts();
    }, []);

    // Customer-specific pricing
    useEffect(() => {
        if (authLoading) return;

        let cancelled = false;

        async function fetchPrices() {
            if (user?.role !== "customer" || !user.customerId) {
                setPrices([]);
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
                        data.message || "Could not load wholesale pricing."
                    );
                }

                if (!cancelled) {
                    setPrices(data);

                    setPricingMessage(
                        data.length === 0
                            ? "Wholesale pricing has not been configured for this account yet."
                            : ""
                    );
                }

            } catch (error) {
                if (!cancelled) {
                    setPrices([]);
                    setPricingMessage(error.message);
                }

            } finally {
                if (!cancelled) {
                    setPricingLoading(false);
                }
            }
        }

        fetchPrices();

        return () => {
            cancelled = true;
        };
    }, [user, authLoading]);

    if (loading) return <p>Loading products...</p>;

    if (error) return <p>{error}</p>;

    return (
        <section id="catalogue">
            <h2>Our Coffee</h2>

            {pricingLoading && (
                <p>Loading wholesale pricing...</p>
            )}

            {!pricingLoading && pricingMessage && (
                <p>
                    {pricingMessage}{" "}
                    {!user && <Link to="/login">Sign in</Link>}
                </p>
            )}

            <div className="product-grid">
                {products.map(product => {
                    const customerPrice = prices.find(
                        price => Number(price.product_id) === Number(product.id)
                    );

                    return (
                        <ProductCard
                            key={product.id}
                            product={product}
                            price={
                                customerPrice
                                    ? Number(customerPrice.price)
                                    : null
                            }
                        />
                    );
                })}
            </div>
        </section>
    );
}

export default ProductCatalogue;
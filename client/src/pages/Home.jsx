import "./Home.css";
import ProductCatalogue from "../components/ProductCatalogue";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

function Home() {
    const location = useLocation();

    useEffect(() => {
        if (location.hash === "#catalogue") {
            document.getElementById("catalogue")?.scrollIntoView({
                behavior: "smooth"
            });
        }
    }, [location.hash]);

    return (
        <main>
            <section className="home-hero">
                <img
                    src="/images/beansupply-hero.webp"
                    alt="BeanSupply specialty coffee wholesale"
                />
            </section>
            <section className="brand-intro">
    <p className="intro-label">WHOLESALE COFFEE, REIMAGINED</p>

    <h2>
        Great coffee.
        <br />
        <span>Reliable partnerships.</span>
    </h2>

    <p className="intro-description">
        From carefully selected beans to dependable bulk ordering,
        BeanSupply makes sourcing quality coffee simpler for cafés,
        restaurants, hotels and businesses.
    </p>

    <div className="brand-values">
        <article>
            <h3>01 / Quality</h3>
            <p>Carefully selected coffee for consistently good cups.</p>
        </article>

        <article>
            <h3>02 / Convenience</h3>
            <p>Simple ordering, transparent pricing and easy reordering.</p>
        </article>

        <article>
            <h3>03 / Partnership</h3>
            <p>Wholesale solutions built around your business.</p>
        </article>
    </div>
</section>

            <ProductCatalogue />
        </main>
    );
}

export default Home;
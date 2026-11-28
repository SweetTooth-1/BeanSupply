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
}, 
        [location.hash]);
        
    return (
        <main>
            <section className="hero" id="home">
                <div className="hero-content">
                    <p className="hero-label">
                        WHOLESALE COFFEE, SIMPLIFIED
                    </p>

                    <h1>
                        Great coffee.
                        <br />
                        Smarter wholesale.
                    </h1>

                    <p className="hero-description">
                        Quality coffee for businesses that care
                        about every cup. Explore our collection
                        and order with ease.
                    </p>

                    <a href="#catalogue" className="hero-button">
                        Explore Our Coffee
                    </a>
                </div>
            </section>
            <ProductCatalogue />
        </main>
    );
}

export default Home;
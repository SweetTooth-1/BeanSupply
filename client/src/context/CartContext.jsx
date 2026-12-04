import { createContext, useContext, useState, useEffect } from "react";

const CartContext = createContext();

export function CartProvider({ children }) {
    const [cartItems, setCartItems] = useState(() => {
    try {
        const savedCart = localStorage.getItem("cart");
        return savedCart ? JSON.parse(savedCart) : [];
    } catch {
        return [];
    }
});

useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cartItems));
}, [cartItems]);

    const addToCart = (product, quantity, price) => {
        setCartItems(currentItems => {
            const existingItem = currentItems.find(
                item => item.id === product.id
            );


            if (existingItem) {
                return currentItems.map(item =>
                    item.id === product.id
                        ? { ...item, quantity: item.quantity + quantity }
                        : item
                );
            }

            return [
                ...currentItems,
                {
                    ...product,
                    quantity,
                    unitPrice: price
                }
            ];
        });
    };

    const updateQuantity = (productId, quantity) => {
    setCartItems(currentItems =>
        currentItems.map(item =>
            item.id === productId
                ? { ...item, quantity: Math.max(1, Number(quantity) || 1) }
                : item
        )
    );
};

const removeFromCart = (productId) => {
    setCartItems(currentItems =>
        currentItems.filter(item => item.id !== productId)
    );
};
const clearCart = () => {
    setCartItems([]);
};


    return (
        <CartContext.Provider
    value={{ cartItems, addToCart, updateQuantity, removeFromCart, clearCart }}
>
    {children}
</CartContext.Provider>
    );
}

export function useCart() {
    return useContext(CartContext);
}
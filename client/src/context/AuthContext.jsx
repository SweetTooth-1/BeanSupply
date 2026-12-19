import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback
} from "react";

const AuthContext = createContext(null);

async function readJson(response) {
    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
        throw new Error("Unexpected server response. Check the backend.");
    }

    return response.json();
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [csrfToken, setCsrfToken] = useState("");
    const [loading, setLoading] = useState(true);

    // Get a CSRF token from the backend
    const refreshCsrfToken = useCallback(async () => {
        const response = await fetch("/api/auth/csrf", {
            credentials: "include"
        });

        const data = await readJson(response);

        if (!response.ok) {
            throw new Error(data.message || "Could not get security token.");
        }

        setCsrfToken(data.csrfToken);
        return data.csrfToken;
    }, []);

    // Check whether a user is already logged in
    useEffect(() => {
        let active = true;

        async function loadSession() {
            try {
                await refreshCsrfToken();

                const response = await fetch("/api/auth/me", {
                    credentials: "include"
                });

                const data = await readJson(response);

                if (!response.ok) {
                    throw new Error("Could not check login session.");
                }

                if (active) {
                    setUser(data.user);
                }
            } catch (error) {
                console.error("Authentication initialization:", error);

                if (active) {
                    setUser(null);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadSession();

        return () => {
            active = false;
        };
    }, [refreshCsrfToken]);

    // Log in
    const login = async (email, password) => {
        const token = csrfToken || await refreshCsrfToken();

        const response = await fetch("/api/auth/login", {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": token
            },
            body: JSON.stringify({ email, password })
        });

        const data = await readJson(response);

        if (!response.ok) {
            throw new Error(data.message || "Login failed.");
        }

        setUser(data.user);
        setCsrfToken(data.csrfToken);

        return data.user;
    };

    // Log out
    const logout = async () => {
        const token = csrfToken || await refreshCsrfToken();

        const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "include",
            headers: {
                "X-CSRF-Token": token
            }
        });

        const data = await readJson(response);

        if (!response.ok) {
            throw new Error(data.message || "Logout failed.");
        }

        setUser(null);

        // Create a fresh anonymous session for the next login
        await refreshCsrfToken();
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                csrfToken,
                loading,
                login,
                logout
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider.");
    }

    return context;
}
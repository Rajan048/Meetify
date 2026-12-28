import axios from "axios";
import httpStatus from "http-status";
import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";


export const AuthContext = createContext({});

const client = axios.create({
    baseURL: `${server}/api/v1/users`
})

const readStoredUser = () => {
    try {
        const raw = localStorage.getItem("meetify_user");
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};


export const AuthProvider = ({ children }) => {

    const [userData, setUserData] = useState(readStoredUser);
    const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem("token"));
    // Auth is resolved synchronously from localStorage, then confirmed against
    // the backend profile so no guest UI flashes before user state is settled.
    const [authReady, setAuthReady] = useState(false);

    const router = useNavigate();

    const clearAuthenticatedSession = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("meetify_user");
        localStorage.removeItem("meetify_history");
        sessionStorage.removeItem("meetify_history");
        setUserData(null);
        setIsAuthenticated(false);
    }, []);

    const loadProfile = useCallback(async (token) => {
        try {
            const response = await client.get("/me", {
                params: { token },
                headers: { "x-user-token": token },
            });
            const profile = {
                id: response.data?.id || "",
                name: response.data?.name || "",
                username: response.data?.username || "",
                email: response.data?.email || "",
            };
            setUserData(profile);
            localStorage.setItem("meetify_user", JSON.stringify(profile));
            return profile;
        } catch (err) {
            if (err?.response?.status === 401) {
                clearAuthenticatedSession();
            }
            throw err;
        }
    }, [clearAuthenticatedSession]);

    useEffect(() => {
        let active = true;
        const syncAuth = () => {
            const token = localStorage.getItem("token");
            setIsAuthenticated(!!token);
            setUserData(token ? readStoredUser() : null);
        };
        window.addEventListener("storage", syncAuth);
        const token = localStorage.getItem("token");
        if (token) {
            loadProfile(token)
                .catch(() => {})
                .finally(() => {
                    if (active) setAuthReady(true);
                });
        } else {
            setAuthReady(true);
        }
        return () => {
            active = false;
            window.removeEventListener("storage", syncAuth);
        };
    }, [loadProfile]);

    const handleRegister = useCallback(async (name, username, password, email = "") => {
        try {
            let request = await client.post("/register", {
                name: name,
                username: username,
                password: password,
                email: email.trim(),
            })


            if (request.status === httpStatus.CREATED) {
                return request.data.message;
            }
        } catch (err) {
            throw err;
        }
    }, []);

    const handleLogin = useCallback(async (username, password, redirectTo = "/") => {
        try {
            let request = await client.post("/login", {
                username: username,
                password: password
            });

            if (request.status === httpStatus.OK) {
                localStorage.setItem("token", request.data.token);
                setIsAuthenticated(true);
                await loadProfile(request.data.token).catch(() => {});
                const safeDestination = typeof redirectTo === "string"
                    && redirectTo.startsWith("/")
                    && !redirectTo.startsWith("//")
                    ? redirectTo
                    : "/";
                router(safeDestination, { replace: true });
            }
        } catch (err) {
            throw err;
        }
    }, [router, loadProfile]);

    const getHistoryOfUser = useCallback(async () => {
        try {
            let request = await client.get("/get_all_activity", {
                params: {
                    token: localStorage.getItem("token")
                }
            });
            return request.data
        } catch
         (err) {
            throw err;
        }
    }, []);

    const addToUserHistory = useCallback(async (meetingCode) => {
        try {
            let request = await client.post("/add_to_activity", {
                token: localStorage.getItem("token"),
                meeting_code: meetingCode
            });
            return request
        } catch (e) {
            throw e;
        }
    }, []);


    const deleteAccount = useCallback(async () => {
        const token = localStorage.getItem("token");
        if (!token) throw new Error("Not authenticated");
        await client.post("/delete_account", { token });
        clearAuthenticatedSession();
    }, [clearAuthenticatedSession]);

    const data = useMemo(() => ({
        userData, setUserData, profileName: userData?.name || "",
        isAuthenticated, authReady, addToUserHistory, getHistoryOfUser, handleRegister, handleLogin,
        clearAuthenticatedSession, deleteAccount, loadProfile
    }), [userData, isAuthenticated, authReady, addToUserHistory, getHistoryOfUser, handleRegister, handleLogin,
        clearAuthenticatedSession, deleteAccount, loadProfile])

    return (
        <AuthContext.Provider value={data}>
            {children}
        </AuthContext.Provider>
    )

}
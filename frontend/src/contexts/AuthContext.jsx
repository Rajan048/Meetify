import axios from "axios";
import httpStatus from "http-status";
import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";


export const AuthContext = createContext({});

const client = axios.create({
    baseURL: `${server}/api/v1/users`
})


export const AuthProvider = ({ children }) => {

    const [userData, setUserData] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem("token"));

    const router = useNavigate();

    useEffect(() => {
        const syncAuth = () => setIsAuthenticated(!!localStorage.getItem("token"));
        window.addEventListener("storage", syncAuth);
        return () => window.removeEventListener("storage", syncAuth);
    }, []);

    const handleRegister = useCallback(async (name, username, password) => {
        try {
            let request = await client.post("/register", {
                name: name,
                username: username,
                password: password
            })


            if (request.status === httpStatus.CREATED) {
                return request.data.message;
            }
        } catch (err) {
            throw err;
        }
    }, []);

    const handleLogin = useCallback(async (username, password, redirectTo = "/home") => {
        try {
            let request = await client.post("/login", {
                username: username,
                password: password
            });

            if (request.status === httpStatus.OK) {
                localStorage.setItem("token", request.data.token);
                setIsAuthenticated(true);
                const safeDestination = typeof redirectTo === "string"
                    && redirectTo.startsWith("/")
                    && !redirectTo.startsWith("//")
                    ? redirectTo
                    : "/home";
                router(safeDestination, { replace: true });
            }
        } catch (err) {
            throw err;
        }
    }, [router]);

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


    const clearAuthenticatedSession = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("meetify_history");
        sessionStorage.removeItem("meetify_history");
        setUserData(null);
        setIsAuthenticated(false);
    }, []);

    const deleteAccount = useCallback(async () => {
        const token = localStorage.getItem("token");
        if (!token) throw new Error("Not authenticated");
        await client.post("/delete_account", { token });
        clearAuthenticatedSession();
    }, [clearAuthenticatedSession]);

    const data = useMemo(() => ({
        userData, setUserData, isAuthenticated, addToUserHistory, getHistoryOfUser, handleRegister, handleLogin,
        clearAuthenticatedSession, deleteAccount
    }), [userData, isAuthenticated, addToUserHistory, getHistoryOfUser, handleRegister, handleLogin,
        clearAuthenticatedSession, deleteAccount])

    return (
        <AuthContext.Provider value={data}>
            {children}
        </AuthContext.Provider>
    )

}
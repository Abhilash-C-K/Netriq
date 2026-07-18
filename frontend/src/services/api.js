import axios from "axios";

// Dynamically match the hostname of the browser to resolve localhost vs 127.0.0.1 CORS issues
const hostname = typeof window !== "undefined" ? window.location.hostname : "127.0.0.1";

const API = axios.create({
    baseURL: `http://${hostname}:8000`
});

// Axios interceptor to automatically add JWT bearer token to headers of all outbound requests
API.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("netriq_token");
        if (token) {
            config.headers = config.headers || {};
            config.headers["Authorization"] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Axios interceptor to automatically handle 401 Unauthorized responses (token expired/invalid)
API.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            console.warn("Session expired or unauthorized. Logging out...");
            localStorage.removeItem("netriq_token");
            localStorage.removeItem("netriq_user");
            // Force a reload to return the user to the Login page
            window.location.reload();
        }
        return Promise.reject(error);
    }
);

export default API;
export { hostname };

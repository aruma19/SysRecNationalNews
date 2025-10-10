import axios from "axios";
import { BASE_URL } from "../utils";

// PERBAIKAN: Buat function untuk get fresh token
const getAuthToken = () => {
  return localStorage.getItem("accessToken") || "";
};

const strictInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

// PERBAIKAN: Set Authorization header sebelum setiap request
strictInstance.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

strictInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      (error.response?.status === 401 ||
      error.response?.status === 403) &&
      !originalRequest._retry &&
      !originalRequest.url.includes("/login") &&
      !originalRequest.url.includes("/token")
    ) {
      originalRequest._retry = true;
      try {
        console.log("Token expired, refreshing...");
        const refresh = await axios.get(`${BASE_URL}/token`, {
          withCredentials: true,
        });

        const newAccessToken = refresh.data.accessToken;
        localStorage.setItem("accessToken", newAccessToken);
        console.log("Token refreshed successfully");

        // Update header untuk request yang gagal
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

        return strictInstance(originalRequest);
      } catch (err) {
        console.error("Token refresh failed:", err);
        localStorage.removeItem("accessToken");
        window.location.href = "/login";
        return Promise.reject(err);
      }
    }

    return Promise.reject(error);
  }
);

export default strictInstance;
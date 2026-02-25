import axios from "axios";

export const getServerIp = () => localStorage.getItem("server_ip") || "127.0.0.1";

const api = axios.create({
  baseURL: `http://${getServerIp()}:8000`,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  config.baseURL = `http://${getServerIp()}:8000`;
  return config;
});

export default api;

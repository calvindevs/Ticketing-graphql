import axios from "axios";

export const http = axios.create({
  baseURL: "/backend",
  withCredentials: true,
  headers: { Accept: "application/json" },
});

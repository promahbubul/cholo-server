import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";

const app = express();

// Global middlewares
app.use(
  cors({
    origin: env.CLIENT_URL, // only our frontend may call this API from a browser
    credentials: true, // allow cookies to be sent with requests
  })
);
app.use(express.json());
app.use(cookieParser());

// Health check: a quick way to see if the server is alive
app.get("/", (_req, res) => {
  res.json({ success: true, message: "Cholo server is running 🚗" });
});

export default app;

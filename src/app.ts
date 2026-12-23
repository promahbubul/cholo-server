import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.routes.js";
import vehicleRoutes from "./routes/vehicle.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import userRoutes from "./routes/user.routes.js";
import statsRoutes from "./routes/stats.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import withdrawalRoutes from "./routes/withdrawal.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";

const app = express();

// Global middlewares
app.use(
  cors({
    origin: env.CLIENT_URL, // only our frontend may call this API from a browser
    credentials: true, // allow cookies to be sent with requests
  })
);
app.use(express.json());
// SSLCommerz posts HTML-form data (key=value&key=value), not JSON
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// Health check: a quick way to see if the server is alive
app.get("/", (_req, res) => {
  res.json({ success: true, message: "Cholo server is running 🚗" });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/users", userRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/withdrawals", withdrawalRoutes);
app.use("/api/settings", settingsRoutes);

// These two must come last: 404 for unknown routes, then the error handler
app.use(notFound);
app.use(errorHandler);

export default app;

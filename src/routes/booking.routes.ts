import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken, verifyRole, verifyAdmin, verifyOwner } from "../middlewares/auth.js";
import {
  createBookingSchema,
  updateBookingDatesSchema,
  updateStatusSchema,
} from "../validations/booking.validation.js";
import {
  createBooking,
  getBookedDates,
  getMyBookings,
  getOwnerBookings,
  getAllBookings,
  getBooking,
  updateBookingDates,
  updateBookingStatus,
  deleteBooking,
} from "../controllers/booking.controller.js";

const router = Router();
const verifyCustomer = verifyRole("customer");

// Public
router.get("/vehicle/:vehicleId/booked-dates", getBookedDates);

// Fixed paths first, "/:id" last (otherwise "my" would be read as an id)
router.get("/my", verifyToken, verifyCustomer, getMyBookings);
router.get("/owner", verifyToken, verifyOwner, getOwnerBookings);
router.get("/", verifyToken, verifyAdmin, getAllBookings);

router.post("/", verifyToken, verifyCustomer, validate(createBookingSchema), createBooking);

// Any logged-in user; the controller checks that the booking is theirs
router.get("/:id", verifyToken, getBooking);
router.patch("/:id", verifyToken, verifyCustomer, validate(updateBookingDatesSchema), updateBookingDates);
router.patch("/:id/status", verifyToken, validate(updateStatusSchema), updateBookingStatus);
router.delete("/:id", verifyToken, deleteBooking);

export default router;

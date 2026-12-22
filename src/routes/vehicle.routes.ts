import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyToken, verifyRole, verifyOwner } from "../middlewares/auth.js";
import { createVehicleSchema, updateVehicleSchema } from "../validations/vehicle.validation.js";
import {
  listVehicles,
  getVehicle,
  getMyVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} from "../controllers/vehicle.controller.js";

const router = Router();

// Public: anyone can browse
router.get("/", listVehicles);

// "/mine" must come BEFORE "/:id", otherwise Express would treat "mine" as an id
router.get("/mine", verifyToken, verifyOwner, getMyVehicles);
router.get("/:id", getVehicle);

// Private: only owners add vehicles; update/delete also checks "is it yours?" in the controller
router.post("/", verifyToken, verifyOwner, validate(createVehicleSchema), createVehicle);
router.patch(
  "/:id",
  verifyToken,
  verifyRole("owner", "admin"),
  validate(updateVehicleSchema),
  updateVehicle
);
router.delete("/:id", verifyToken, verifyRole("owner", "admin"), deleteVehicle);

export default router;

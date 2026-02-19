import express from "express";
import verifyToken from "../middleware/verifyToken.js";
import verifySuperAdmin from "../middleware/verifySuperAdmin.js";
import { validate } from "../middleware/validate.js";
import { createAgentSchema } from "../validation/user.validation.js";
import {
  createAgent,
  getAllAgents,
  deactivateAgent,
  getProfile
} from "../controllers/user.controller.js";

const router = express.Router();

router.use(verifyToken);

// User profile (all roles)
router.get("/profile", getProfile);

// Super Admin only
router.post("/agent", verifySuperAdmin, validate(createAgentSchema), createAgent);
router.get("/agents", verifySuperAdmin, getAllAgents);
router.put("/agent/:id/deactivate", verifySuperAdmin, deactivateAgent);

export default router;
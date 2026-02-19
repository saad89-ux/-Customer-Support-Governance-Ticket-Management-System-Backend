import express from "express";
import verifyToken from "../middleware/verifyToken.js";
import verifyAgent from "../middleware/verifyAgent.js";
import verifySuperAdmin from "../middleware/verifySuperAdmin.js";
import {
  getSuperAdminDashboard,
  getAgentDashboard,
  getUserDashboard,
  getAuditLogs
} from "../controllers/dashboard.controller.js";

const router = express.Router();

router.use(verifyToken);

// Role-specific dashboards
router.get("/superadmin", verifySuperAdmin, getSuperAdminDashboard);
router.get("/agent", verifyAgent, getAgentDashboard);
router.get("/user", getUserDashboard);

// Audit logs (Super Admin only)
router.get("/audit-logs", verifySuperAdmin, getAuditLogs);

export default router;

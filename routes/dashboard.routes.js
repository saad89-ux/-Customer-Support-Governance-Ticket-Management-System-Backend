import express from "express";
import verifyToken from "../middleware/verifyToken.js";
import verifySuperAdmin from "../middleware/verifySuperAdmin.js";
import {
  getSuperAdminDashboard,
  getUserDashboard,
  getAgentDashboard,
  getAgentMonthlyResolved,
  getAuditLogs
} from "../controllers/dashboard.controller.js";

const router = express.Router();

// ============================================
// DASHBOARD ROUTES
// ============================================

// Super Admin dashboard
router.get("/superadmin", verifyToken, verifySuperAdmin, getSuperAdminDashboard);

// Agent dashboard
router.get("/agent", verifyToken, getAgentDashboard);

// Agent monthly resolved tickets (for trends)
router.get("/agent/monthly-resolved", verifyToken, getAgentMonthlyResolved);

// User dashboard
router.get("/user", verifyToken, getUserDashboard);

// Audit logs (Super Admin only)
router.get("/audit-logs", verifyToken, verifySuperAdmin, getAuditLogs);

export default router;
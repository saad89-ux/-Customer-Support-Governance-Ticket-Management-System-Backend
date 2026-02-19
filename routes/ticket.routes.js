import express from "express";
import verifyToken from "../middleware/verifyToken.js";
import verifyAgent from "../middleware/verifyAgent.js";
import verifySuperAdmin from "../middleware/verifySuperAdmin.js";
import { ticketCreationLimiter } from "../config/rateLimiter.js";
import { validate } from "../middleware/validate.js";
import {
  createTicketSchema,
  updateTicketSchema,
  resolveTicketSchema,
  investigationNoteSchema
} from "../validation/ticket.validation.js";
import {
  createTicket,
  updateTicket,
  getMyTickets,
  getTicketById,
  getAgentTickets,
  assignTicketToSelf,
  addInvestigationNote,
  resolveTicket,
  getAllTickets,
  reassignTicket,
  softDeleteTicket
} from "../controllers/ticket.controller.js";

const router = express.Router();

router.use(verifyToken);

// ============================================
// USER ROUTES
// ============================================
router.post(
  "/",
  ticketCreationLimiter,
  validate(createTicketSchema),
  createTicket
);
router.put("/:id", validate(updateTicketSchema), updateTicket);
router.get("/my-tickets", getMyTickets);
router.get("/:id", getTicketById);

// ============================================
// AGENT ROUTES
// ============================================
router.get("/agent/tickets", verifyAgent, getAgentTickets);
router.post("/:id/assign", verifyAgent, assignTicketToSelf);
router.post(
  "/:id/note",
  verifyAgent,
  validate(investigationNoteSchema),
  addInvestigationNote
);
router.post(
  "/:id/resolve",
  verifyAgent,
  validate(resolveTicketSchema),
  resolveTicket
);

// ============================================
// SUPER ADMIN ROUTES
// ============================================
router.get("/admin/all", verifySuperAdmin, getAllTickets);
router.put("/:id/reassign", verifySuperAdmin, reassignTicket);
router.delete("/:id", verifySuperAdmin, softDeleteTicket);

export default router;
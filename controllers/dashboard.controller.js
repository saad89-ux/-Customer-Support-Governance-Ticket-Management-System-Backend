import Ticket from "../models/Ticket.model.js";
import User from "../models/User.model.js";
import AuditLog from "../models/AuditLog.model.js";

// -----------------------------
// Create a new ticket
// -----------------------------
export const createTicket = async (req, res) => {
  try {
    const ticket = await Ticket.create({
      ...req.body,
      createdBy: req.user._id // ✅ ensures required field is filled
    });

    // Optional: create audit log
    await AuditLog.create({
      action: "Ticket Created",
      performedBy: req.user._id,
      targetTicket: ticket._id
    });

    res.status(201).json(ticket);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// -----------------------------
// Super Admin dashboard analytics
// -----------------------------
export const getSuperAdminDashboard = async (req, res) => {
  try {
    const totalTickets = await Ticket.countDocuments({ isDeleted: false });
    const openTickets = await Ticket.countDocuments({ status: "Open", isDeleted: false });
    const inProgressTickets = await Ticket.countDocuments({ status: "In Progress", isDeleted: false });
    const resolvedTickets = await Ticket.countDocuments({ status: "Resolved", isDeleted: false });
    const overdueTickets = await Ticket.countDocuments({
      "sla.isBreached": true,
      status: { $nin: ["Resolved", "Closed"] },
      isDeleted: false
    });

    const totalAgents = await User.countDocuments({ role: "agent", isDeleted: false });
    const activeAgents = await User.countDocuments({ role: "agent", isActive: true, isDeleted: false });
    const totalUsers = await User.countDocuments({ role: "user", isDeleted: false });

    // Tickets by category
    const ticketsByCategory = await Ticket.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Tickets by priority
    const ticketsByPriority = await Ticket.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: "$priority", count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Top 5 agents
    const topAgents = await User.find({ role: "agent", isDeleted: false })
      .select("name email department performanceMetrics")
      .sort({ "performanceMetrics.totalTicketsResolved": -1 })
      .limit(5);

    // Recent tickets
    const recentTickets = await Ticket.find({ isDeleted: false })
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 })
      .limit(10);

    // Average resolution time
    const resolvedTicketsData = await Ticket.find({ status: "Resolved", "resolution.resolvedAt": { $exists: true }, isDeleted: false });
    let avgResolutionTime = 0;
    if (resolvedTicketsData.length > 0) {
      const totalTime = resolvedTicketsData.reduce((sum, ticket) => {
        const time = (new Date(ticket.resolution.resolvedAt) - new Date(ticket.createdAt)) / (1000 * 60 * 60);
        return sum + time;
      }, 0);
      avgResolutionTime = (totalTime / resolvedTicketsData.length).toFixed(2);
    }

    res.json({
      overview: { totalTickets, openTickets, inProgressTickets, resolvedTickets, overdueTickets, avgResolutionTime: `${avgResolutionTime} hours` },
      users: { totalAgents, activeAgents, totalUsers },
      ticketsByCategory,
      ticketsByPriority,
      topAgents,
      recentTickets
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// -----------------------------


// -----------------------------
// User dashboard
// -----------------------------
export const getUserDashboard = async (req, res) => {
  try {
    const myTotalTickets = await Ticket.countDocuments({ createdBy: req.user._id, isDeleted: false });
    const myOpenTickets = await Ticket.countDocuments({ createdBy: req.user._id, status: "Open", isDeleted: false });
    const myInProgressTickets = await Ticket.countDocuments({ createdBy: req.user._id, status: "In Progress", isDeleted: false });
    const myResolvedTickets = await Ticket.countDocuments({ createdBy: req.user._id, status: "Resolved", isDeleted: false });

    const myTickets = await Ticket.find({ createdBy: req.user._id, isDeleted: false })
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      myStats: { total: myTotalTickets, open: myOpenTickets, inProgress: myInProgressTickets, resolved: myResolvedTickets },
      recentTickets: myTickets
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// -----------------------------
// Audit logs (Super Admin only)
// -----------------------------
export const getAuditLogs = async (req, res) => {
  try {
    const { action, userId, ticketId, limit = 50 } = req.query;
    let query = {};
    if (action) query.action = action;
    if (userId) query.performedBy = userId;
    if (ticketId) query.targetTicket = ticketId;

    const logs = await AuditLog.find(query)
      .populate("performedBy", "name email role")
      .populate("targetTicket", "ticketNumber title")
      .populate("targetUser", "name email")
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ─── ADD THIS TO dashboard.controller.js ─────────────────────────────────────
// New endpoint: GET /api/dashboard/agent/monthly-resolved
// Returns resolved tickets for the current month for the logged-in agent.
// Used by AgentDashboard to power the trend chart and recalculate avg resolution time.

export const getAgentMonthlyResolved = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const resolvedThisMonth = await Ticket.find({
      assignedTo: req.user._id,
      status: 'Resolved',
      'resolution.resolvedAt': { $gte: startOfMonth, $lte: endOfMonth },
      isDeleted: false,
    }).select('resolution.resolvedAt createdAt sla status');

    // Build W1–W4 buckets
    const buckets = { W1: 0, W2: 0, W3: 0, W4: 0 };
    let totalResolutionHours = 0;

    resolvedThisMonth.forEach(t => {
      const resolvedAt = new Date(t.resolution.resolvedAt);
      const week = `W${Math.min(4, Math.ceil(resolvedAt.getDate() / 7))}`;
      buckets[week]++;

      // Recalculate avg resolution time from actual timestamps
      const hours = (resolvedAt - new Date(t.createdAt)) / (1000 * 60 * 60);
      totalResolutionHours += hours;
    });

    const monthlyTrend = Object.entries(buckets).map(([week, resolved]) => ({ week, resolved }));
    const avgResolutionTime = resolvedThisMonth.length > 0
      ? (totalResolutionHours / resolvedThisMonth.length).toFixed(2)
      : null;

    res.json({
      monthlyTrend,
      avgResolutionTime,          // hours, from actual resolution timestamps this month
      totalResolvedThisMonth: resolvedThisMonth.length,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// ════════════════════════════════════════════════════════════════════════
// FIX: ticket.controller.js — getAgentTickets endpoint
// Route: GET /api/tickets/agent/tickets
//
// The issue: createdBy and assignedTo are not being populated, so the
// frontend receives raw ObjectId strings instead of { name, email } objects.
// ════════════════════════════════════════════════════════════════════════

export const getAgentTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({
      // All tickets assigned to this agent, OR unassigned Open tickets they can claim
      $or: [
        { assignedTo: req.user._id },
        { assignedTo: null, status: "Open" }
      ],
      isDeleted: false,
    })
      .populate("createdBy",  "name email department")  // ← THIS was missing
      .populate("assignedTo", "name email department")  // ← THIS was missing
      .sort({ priority: -1, createdAt: -1 });

    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ════════════════════════════════════════════════════════════════════════
// FIX: dashboard.controller.js — getAgentDashboard
// Route: GET /api/dashboard/agent
//
// recentTickets already populates createdBy, but make sure sla fields
// are also included (they are by default since they're part of the Ticket schema).
// ════════════════════════════════════════════════════════════════════════

export const getAgentDashboard = async (req, res) => {
  try {
    const myAssignedTickets = await Ticket.countDocuments({ assignedTo: req.user._id, isDeleted: false });
    const myOpenTickets     = await Ticket.countDocuments({ assignedTo: req.user._id, status: { $in: ["Open", "In Progress"] }, isDeleted: false });
    const myResolvedTickets = await Ticket.countDocuments({ assignedTo: req.user._id, status: "Resolved", isDeleted: false });

    const myTickets = await Ticket.find({ assignedTo: req.user._id, isDeleted: false })
      .populate("createdBy",  "name email department")  // ← ensure department included
      .populate("assignedTo", "name email department")  // ← ensure department included
      .sort({ priority: -1, createdAt: -1 })
      .limit(10);

    const agent = await User.findById(req.user._id).select("performanceMetrics");

    res.json({
      myStats: {
        totalAssigned: myAssignedTickets,
        currentOpen:   myOpenTickets,
        totalResolved: myResolvedTickets,
        performanceMetrics: agent.performanceMetrics
      },
      recentTickets: myTickets
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ════════════════════════════════════════════════════════════════════════
// FIX: dashboard.routes.js — add the monthly-resolved route
// ════════════════════════════════════════════════════════════════════════

// In dashboard.routes.js, add:
// import { getAgentMonthlyResolved } from "../controllers/dashboard.controller.js";
// router.get("/agent/monthly-resolved", verifyAgent, getAgentMonthlyResolved);

// ════════════════════════════════════════════════════════════════════════
// FIX: Also verify your GET /api/tickets/:id single ticket endpoint
// populates createdBy for the modal detail view
// ════════════════════════════════════════════════════════════════════════

export const getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate("createdBy",       "name email department")
      .populate("assignedTo",      "name email department")
      .populate("resolution.resolvedBy", "name email")
      .populate("investigationNotes.addedBy", "name email")
      .populate("statusHistory.changedBy",    "name email");

    if (!ticket || ticket.isDeleted) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
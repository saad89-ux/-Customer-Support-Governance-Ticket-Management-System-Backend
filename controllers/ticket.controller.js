import mongoose from "mongoose";
import Ticket from "../models/Ticket.model.js";
import User from "../models/User.model.js";
import { logAudit } from "../utils/auditLogger.js";
import { calculateRunningAverage } from "../utils/calculateAverage.js";

// User creates ticket with transaction
export const createTicket = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { title, description, category, priority } = req.body;

    const [ticket] = await Ticket.create([{
      title,
      description,
      category,
      priority: priority || "Medium",
      createdBy: req.user._id,
      statusHistory: [{
        status: "Open",
        changedBy: req.user._id,
        reason: "Ticket created"
      }]
    }], { session });

    await logAudit("TICKET_CREATED", req.user._id, {
      targetTicket: ticket._id,
      details: { category, priority }
    });

    await session.commitTransaction();

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate("createdBy", "name email");

    res.status(201).json({
      message: "Ticket created successfully",
      ticket: populatedTicket
    });
  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ 
      message: error.message 
    });
  } finally {
    session.endSession();
  }
};

export const updateTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, category, priority } = req.body;

    const ticket = await Ticket.findOne({ _id: id, isDeleted: false });

    if (!ticket) {
      return res.status(404).json({ 
        message: "Ticket not found" 
      });
    }

    if (ticket.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        message: "You can only modify your own tickets" 
      });
    }

    if (ticket.status !== "Open") {
      return res.status(403).json({ 
        message: "Cannot modify ticket - already in progress or resolved" 
      });
    }

    ticket.title = title || ticket.title;
    ticket.description = description || ticket.description;
    ticket.category = category || ticket.category;
    ticket.priority = priority || ticket.priority;

    await ticket.save();

    await logAudit("TICKET_UPDATED", req.user._id, {
      targetTicket: ticket._id
    });

    res.json({
      message: "Ticket updated successfully",
      ticket
    });
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

export const getMyTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({ 
      createdBy: req.user._id,
      isDeleted: false 
    })
      .populate("assignedTo", "name email department")
      .sort({ createdAt: -1 });

    res.json(tickets);
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

export const getTicketById = async (req, res) => {
  try {
    const { id } = req.params;

    const ticket = await Ticket.findOne({ _id: id, isDeleted: false })
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email department")
      .populate("investigationNotes.addedBy", "name")
      .populate("resolution.resolvedBy", "name")
      .populate("statusHistory.changedBy", "name");

    if (!ticket) {
      return res.status(404).json({ 
        message: "Ticket not found" 
      });
    }

    if (req.user.role === "user" && 
        ticket.createdBy._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        message: "Access denied" 
      });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

// ============================================
// AGENT OPERATIONS
// ============================================

export const getAgentTickets = async (req, res) => {
  try {
    const { status, category } = req.query;

    let query = {
      isDeleted: false,
      $or: [
        { assignedTo: req.user._id },
        { category: req.user.department, assignedTo: null }
      ]
    };

    if (status) query.status = status;
    if (category) query.category = category;

    const tickets = await Ticket.find(query)
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email")
      .sort({ priority: -1, createdAt: -1 });

    res.json(tickets);
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

// Agent assigns with transaction
export const assignTicketToSelf = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;

    const ticket = await Ticket.findOne({ 
      _id: id, 
      isDeleted: false 
    }).session(session);

    if (!ticket) {
      await session.abortTransaction();
      return res.status(404).json({ 
        message: "Ticket not found" 
      });
    }

    if (ticket.assignedTo) {
      await session.abortTransaction();
      return res.status(400).json({ 
        message: "Ticket already assigned" 
      });
    }

    ticket.assignedTo = req.user._id;
    ticket.status = "In Progress";
    ticket.canUserModify = false;
    ticket.statusHistory.push({
      status: "In Progress",
      changedBy: req.user._id,
      reason: "Agent assigned ticket"
    });

    await ticket.save({ session });

    // Update agent metrics
    await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { "performanceMetrics.totalTicketsAssigned": 1 } },
      { session }
    );

    await logAudit("TICKET_ASSIGNED", req.user._id, {
      targetTicket: ticket._id
    });

    await session.commitTransaction();

    res.json({
      message: "Ticket assigned successfully",
      ticket
    });
  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ 
      message: error.message 
    });
  } finally {
    session.endSession();
  }
};

export const addInvestigationNote = async (req, res) => {
  try {
    const { id } = req.params;
    const { note } = req.body;

    const ticket = await Ticket.findOne({ _id: id, isDeleted: false });

    if (!ticket) {
      return res.status(404).json({ 
        message: "Ticket not found" 
      });
    }

    if (ticket.assignedTo.toString() !== req.user._id.toString()) {
      return res.status(403).json({ 
        message: "Only assigned agent can add notes" 
      });
    }

    ticket.investigationNotes.push({
      note,
      addedBy: req.user._id
    });

    await ticket.save();

    res.json({
      message: "Note added successfully",
      ticket
    });
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

// FIXED: Correct average calculation with transaction
export const resolveTicket = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    const { summary } = req.body;

    const ticket = await Ticket.findOne({ 
      _id: id, 
      isDeleted: false 
    }).session(session);

    if (!ticket) {
      await session.abortTransaction();
      return res.status(404).json({ 
        message: "Ticket not found" 
      });
    }

    if (ticket.assignedTo.toString() !== req.user._id.toString()) {
      await session.abortTransaction();
      return res.status(403).json({ 
        message: "Only assigned agent can resolve" 
      });
    }

    ticket.status = "Resolved";
    ticket.resolution = {
      summary,
      resolvedBy: req.user._id,
      resolvedAt: new Date()
    };
    ticket.statusHistory.push({
      status: "Resolved",
      changedBy: req.user._id,
      reason: "Ticket resolved"
    });

    await ticket.save({ session });

    // FIXED: Calculate running average correctly
    const agent = await User.findById(req.user._id).session(session);
    const resolutionTime = (new Date() - ticket.createdAt) / (1000 * 60 * 60);
    
    const newAverage = calculateRunningAverage(
      agent.performanceMetrics.averageResolutionTime,
      agent.performanceMetrics.totalTicketsResolved,
      resolutionTime
    );

    await User.findByIdAndUpdate(
      req.user._id,
      {
        $inc: { "performanceMetrics.totalTicketsResolved": 1 },
        $set: { "performanceMetrics.averageResolutionTime": newAverage }
      },
      { session }
    );

    await logAudit("TICKET_RESOLVED", req.user._id, {
      targetTicket: ticket._id
    });

    await session.commitTransaction();

    res.json({
      message: "Ticket resolved successfully",
      ticket
    });
  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ 
      message: error.message 
    });
  } finally {
    session.endSession();
  }
};

// ============================================
// SUPER ADMIN OPERATIONS
// ============================================

export const getAllTickets = async (req, res) => {
  try {
    const { status, category, priority, assignedTo } = req.query;

    let query = { isDeleted: false };
    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;
    if (assignedTo) query.assignedTo = assignedTo;

    const tickets = await Ticket.find(query)
      .populate("createdBy", "name email")
      .populate("assignedTo", "name email department")
      .sort({ createdAt: -1 });

    res.json(tickets);
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};



// Soft delete ticket
export const softDeleteTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const ticket = await Ticket.findById(id);
    if (!ticket) {
      return res.status(404).json({ 
        message: "Ticket not found" 
      });
    }

    ticket.isDeleted = true;
    ticket.deletedAt = new Date();
    ticket.deletedBy = req.user._id;
    ticket.statusHistory.push({
      status: "Closed",
      changedBy: req.user._id,
      reason: reason || "Deleted by Super Admin"
    });

    await ticket.save();

    res.json({
      message: "Ticket deleted successfully",
      ticket
    });
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};





// ─────────────────────────────────────────────────────────────────────────────
// PATCH: Replace the existing `reassignTicket` export in ticket.controller.js
// with this version. It:
//   1. Wraps everything in a Mongoose transaction (matches the pattern used by
//      assignTicketToSelf and resolveTicket).
//   2. Decrements totalTicketsAssigned for the PREVIOUS agent (if any).
//   3. Increments totalTicketsAssigned for the NEW agent.
//   4. Sets ticket status to "In Progress" and canUserModify = false so the
//      behaviour matches a normal self-assignment.
// ─────────────────────────────────────────────────────────────────────────────

export const reassignTicket = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    const { agentId } = req.body;

    // ── Validate new agent exists ────────────────────────────────────────────
    const agent = await User.findOne({ _id: agentId, role: "agent", isDeleted: false }).session(session);
    if (!agent) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Agent not found" });
    }

    // ── Load ticket ──────────────────────────────────────────────────────────
    const ticket = await Ticket.findOne({ _id: id, isDeleted: false }).session(session);
    if (!ticket) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Ticket not found" });
    }

    const previousAgentId = ticket.assignedTo;

    // ── Decrement previous agent's assigned count (if there was one) ─────────
    // Uses an aggregation pipeline update with $max to floor at 0,
    // preventing the counter from going negative if data was previously inconsistent.
    if (previousAgentId && previousAgentId.toString() !== agentId.toString()) {
      await User.findByIdAndUpdate(
        previousAgentId,
        [{ $set: {
          "performanceMetrics.totalTicketsAssigned": {
            $max: [0, { $subtract: ["$performanceMetrics.totalTicketsAssigned", 1] }]
          }
        }}],
        { session }
      );
    }

    // ── Increment new agent's assigned count only if truly a new assignment ──
    const isNewAgent = !previousAgentId || previousAgentId.toString() !== agentId.toString();
    if (isNewAgent) {
      await User.findByIdAndUpdate(
        agentId,
        { $inc: { "performanceMetrics.totalTicketsAssigned": 1 } },
        { session }
      );
    }

    // ── Update ticket ────────────────────────────────────────────────────────
    ticket.assignedTo    = agentId;
    ticket.status        = "In Progress";
    ticket.canUserModify = false;
    ticket.statusHistory.push({
      status:    "In Progress",
      changedBy: req.user._id,
      reason:    `Reassigned by Super Admin${isNewAgent && previousAgentId ? ` from agent ${previousAgentId}` : ""}`,
    });

    await ticket.save({ session });

    await logAudit("TICKET_REASSIGNED", req.user._id, {
      targetTicket: ticket._id,
      details: { previousAgentId, newAgentId: agentId },
    });

    await session.commitTransaction();

    // Populate for response
    const populated = await Ticket.findById(ticket._id)
      .populate("createdBy",  "name email")
      .populate("assignedTo", "name email department");

    res.json({ message: "Ticket reassigned successfully", ticket: populated });
  } catch (error) {
    await session.abortTransaction();
    res.status(500).json({ message: error.message });
  } finally {
    session.endSession();
  }
};
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.model.js";
import { logAudit } from "../utils/auditLogger.js";

export const createAgent = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { name, email, password, department } = req.body;

    const exists = await User.findOne({ email }).session(session);
    if (exists) {
      await session.abortTransaction();
      return res.status(400).json({ 
        message: "Agent already exists" 
      });
    }

    const hashed = await bcrypt.hash(password, 12);

    const [agent] = await User.create([{
      name,
      email,
      password: hashed,
      role: "agent",
      department
    }], { session });

    await logAudit("AGENT_CREATED", req.user._id, {
      targetUser: agent._id,
      details: { department }
    });

    await session.commitTransaction();

    res.status(201).json({
      message: "Agent created successfully",
      agent: {
        id: agent._id,
        name: agent.name,
        email: agent.email,
        role: agent.role,
        department: agent.department
      }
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

export const getAllAgents = async (req, res) => {
  try {
    const agents = await User.find({ role: "agent", isDeleted: false })
      .select("-password")
      .sort({ createdAt: -1 });

    res.json(agents);
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

// Soft delete agent
export const deactivateAgent = async (req, res) => {
  try {
    const { id } = req.params;

    const agent = await User.findOneAndUpdate(
      { _id: id, role: "agent" },
      { 
        isActive: false,
        isDeleted: true,
        deletedAt: new Date()
      },
      { new: true }
    ).select("-password");

    if (!agent) {
      return res.status(404).json({ 
        message: "Agent not found" 
      });
    }

    res.json({ 
      message: "Agent deactivated",
      agent
    });
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");
    res.json(user);
  } catch (error) {
    res.status(500).json({ 
      message: error.message 
    });
  }
};

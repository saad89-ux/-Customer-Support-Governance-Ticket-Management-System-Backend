import mongoose from "mongoose";
import { nanoid } from "nanoid";

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      unique: true
      // ❌ removed required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      required: true
    },
    category: {
      type: String,
      enum: ["Technical", "Billing", "General", "Sales", "Product"],
      required: true
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium"
    },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Resolved", "Closed", "Reopened"],
      default: "Open"
    },
    attachments: [
      {
        url: String,
        publicId: String,
        fileName: String,
        uploadedAt: { type: Date, default: Date.now }
      }
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    investigationNotes: [
      {
        note: String,
        addedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User"
        },
        addedAt: { type: Date, default: Date.now }
      }
    ],
    resolution: {
      summary: String,
      resolvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      },
      resolvedAt: Date
    },
    sla: {
      dueDate: Date,
      isBreached: { type: Boolean, default: false },
      breachedAt: Date
    },
    canUserModify: {
      type: Boolean,
      default: true
    },
    statusHistory: [
      {
        status: String,
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User"
        },
        changedAt: { type: Date, default: Date.now },
        reason: String
      }
    ],
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: Date,
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);



// ✅ FIX 1: Generate ticket number BEFORE validation
ticketSchema.pre("validate", function (next) {
  if (!this.ticketNumber) {
    this.ticketNumber = `TKT-${Date.now()}-${nanoid(8)}`;
  }
  next();
});



// ✅ FIX 2: Set SLA before saving
ticketSchema.pre("save", function (next) {
  if (this.isNew && !this.sla?.dueDate) {
    const now = new Date();
    let hours = 72;

    switch (this.priority) {
      case "Critical":
        hours = 4;
        break;
      case "High":
        hours = 24;
        break;
      case "Medium":
        hours = 48;
        break;
      case "Low":
        hours = 72;
        break;
    }

    this.sla = {
      ...this.sla,
      dueDate: new Date(now.getTime() + hours * 60 * 60 * 1000)
    };
  }

  next();
});

ticketSchema.index({ isDeleted: 1 });

export default mongoose.model("Ticket", ticketSchema);

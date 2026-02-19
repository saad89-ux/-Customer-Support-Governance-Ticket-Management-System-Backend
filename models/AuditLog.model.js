import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        "TICKET_CREATED",
        "TICKET_UPDATED",
        "TICKET_ASSIGNED",
        "TICKET_STATUS_CHANGED",
        "TICKET_RESOLVED",
        "TICKET_DELETED",
        "AGENT_CREATED",
        "AGENT_DEACTIVATED",
        "USER_LOGIN",
        "USER_LOGOUT",
        "SYSTEM_ACTION"
      ]
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    targetTicket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket"
    },
    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    details: {
      type: mongoose.Schema.Types.Mixed
    },
    ipAddress: String,
    userAgent: String
  },
  { timestamps: true }
);

// Index for querying
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ performedBy: 1, createdAt: -1 });
auditLogSchema.index({ targetTicket: 1 });

export default mongoose.model("AuditLog", auditLogSchema);

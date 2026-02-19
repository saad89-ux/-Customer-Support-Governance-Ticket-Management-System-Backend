import AuditLog from "../models/AuditLog.model.js";

export const logAudit = async (action, performedBy, details = {}) => {
  try {
    await AuditLog.create({
      action,
      performedBy,
      ...details,
      ipAddress: details.ipAddress || null,
      userAgent: details.userAgent || null
    });
  } catch (error) {
    console.error("Audit log error:", error);
    // Don't throw - audit logging should never break the main flow
  }
};

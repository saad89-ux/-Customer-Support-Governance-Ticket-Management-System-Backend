import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { 
      type: String, 
      required: true,
      trim: true
    },
    email: { 
      type: String, 
      required: true, 
      unique: true,
      lowercase: true,
      trim: true
    },
    password: { 
      type: String, 
      required: true 
    },
    role: {
      type: String,
      enum: ["superadmin", "agent", "user"],
      required: true,
    },
    department: {
      type: String,
      enum: ["Technical", "Billing", "General", "Sales", "Product"],
      required: function() {
        return this.role === "agent";
      }
    },
    isActive: {
      type: Boolean,
      default: true
    },
    // Performance tracking (for agents)
    performanceMetrics: {
      totalTicketsAssigned: { type: Number, default: 0 },
      totalTicketsResolved: { type: Number, default: 0 },
      averageResolutionTime: { type: Number, default: 0 }, // in hours
      rating: { type: Number, default: 0, min: 0, max: 5 }
    },
    // Soft delete
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: Date
  },
  { timestamps: true }
);

// Index for performance
userSchema.index({ email: 1 });
userSchema.index({ role: 1, isActive: 1 });

export default mongoose.model("User", userSchema);

import cron from "node-cron";
import Ticket from "../models/Ticket.model.js";

/**
 * SLA Breach Checker
 * Runs every 5 minutes to check for SLA breaches
 */
export const startSLAChecker = () => {
  // Run every 5 minutes
  cron.schedule("*/5 * * * *", async () => {
    try {
      const now = new Date();
      
      // Find tickets with overdue SLA
      const overdueTickets = await Ticket.find({
        "sla.dueDate": { $lt: now },
        "sla.isBreached": false,
        status: { $nin: ["Resolved", "Closed"] },
        isDeleted: false
      });

      if (overdueTickets.length > 0) {
        console.log(`⚠️  Found ${overdueTickets.length} SLA breached tickets`);

        // Mark as breached
        await Ticket.updateMany(
          {
            _id: { $in: overdueTickets.map(t => t._id) }
          },
          {
            $set: {
              "sla.isBreached": true,
              "sla.breachedAt": now
            }
          }
        );

        console.log("✅ SLA breach status updated");
      }
    } catch (error) {
      console.error("❌ SLA Checker Error:", error);
    }
  });

  console.log("✅ SLA Checker started (runs every 5 minutes)");
};

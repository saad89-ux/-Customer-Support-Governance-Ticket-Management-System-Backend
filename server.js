import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import connectDB from "./config/db.js";
import { startSLAChecker } from "./jobs/slaChecker.js";

const PORT = process.env.PORT || 5000;

// Connect to database
connectDB();

// Start SLA checker cron job
startSLAChecker();

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════╗
║                                       ║
║   🎫 Support System API v2.0          ║
║                                       ║
║   Server: http://localhost:${PORT}     ║
║   Status: ✅ Running                   ║
║   Environment: ${process.env.NODE_ENV || 'development'}              ║
║   Features: ✅ Enhanced                ║
║                                       ║
╚═══════════════════════════════════════╝
  `);
});
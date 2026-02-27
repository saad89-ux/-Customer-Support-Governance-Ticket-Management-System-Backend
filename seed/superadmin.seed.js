import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Ensure .env loads from project root even if run from seed/
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.model.js";
import connectDB from "../config/db.js";

const seedSuperAdmin = async () => {
  try {
    await connectDB();

    const exists = await User.findOne({ 
      email: "superadmin@support.com" 
    });

    if (exists) {
      console.log("⚠️  Super Admin already exists");
      console.log("Email:", exists.email);
      console.log("Role:", exists.role);
      await mongoose.connection.close();
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash("SuperAdmin@123", 12);

    const superadmin = await User.create({
      name: "Super Administrator",
      email: "superadmin@support.com",
      password: hashedPassword,
      role: "superadmin",
      isActive: true
    });

    console.log("\n✅ Super Admin created successfully!");
    console.log("═══════════════════════════════════");
    console.log("Email:    superadmin@support.com");
    console.log("Password: SuperAdmin@123");
    console.log("Role:     superadmin");
    console.log("═══════════════════════════════════");
    console.log("\n⚠️  IMPORTANT: Change password after first login!\n");

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error.message);
    await mongoose.connection.close();
    process.exit(1);
  }
};

seedSuperAdmin();

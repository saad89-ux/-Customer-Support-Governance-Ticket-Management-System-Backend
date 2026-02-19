import fs from "fs";
import Ticket from "../models/Ticket.model.js";
import {  uploadToCloudinary } from "../utils/cloudinaryUpload.js"; // make sure your uploader is exported

export const uploadTicketAttachments = async (req, res) => {
  try {
    const { ticketId } = req.body;

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: "No files provided" });
    }

    if (!ticketId) {
      return res.status(400).json({ message: "Ticket ID required" });
    }

    const ticket = await Ticket.findOne({ _id: ticketId, isDeleted: false });
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });

    // Check ownership or agent assignment
    const isOwner = ticket.createdBy.toString() === req.user._id.toString();
    const isAssignedAgent =
      ticket.assignedTo &&
      ticket.assignedTo.toString() === req.user._id.toString();
    if (!isOwner && !isAssignedAgent && req.user.role !== "superadmin") {
      return res.status(403).json({ message: "Access denied" });
    }

    // Upload each file to Cloudinary
    const attachments = [];
    for (const file of req.files) {
      const uploadRes = await uploadToCloudinary(
  file.path,
  `support-tickets/${ticketId}`
);

      attachments.push({
        url: uploadRes.secure_url,
        publicId: uploadRes.public_id,
        fileName: file.originalname,
      });

      // Delete local file after upload
      fs.unlinkSync(file.path);
    }

    // Save attachments to ticket
    ticket.attachments.push(...attachments);
    await ticket.save();

    res.status(201).json({
      message: "Files uploaded successfully",
      attachments,
    });
  } catch (error) {
    console.error("Ticket Upload Error:", error);
    res.status(500).json({ message: error.message || "Upload failed" });
  }
};

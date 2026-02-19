import express from "express";
import verifyToken from "../middleware/verifyToken.js";
import upload from "../middleware/upload.js";
import { uploadTicketAttachments } from "../controllers/upload.controller.js";

const router = express.Router();

router.use(verifyToken);

// Upload attachments to ticket
router.post(
  "/ticket-attachments",
  upload.array("files", 5),
  uploadTicketAttachments
);

export default router;

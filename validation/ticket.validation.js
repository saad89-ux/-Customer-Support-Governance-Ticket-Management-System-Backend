import { z } from "zod";

export const createTicketSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters").max(200),
  description: z.string().min(20, "Description must be at least 20 characters"),
  category: z.enum(["Technical", "Billing", "General", "Sales", "Product"]),
  priority: z.enum(["Low", "Medium", "High", "Critical"]).optional()
});

export const updateTicketSchema = z.object({
  title: z.string().min(5).max(200).optional(),
  description: z.string().min(20).optional(),
  category: z.enum(["Technical", "Billing", "General", "Sales", "Product"]).optional(),
  priority: z.enum(["Low", "Medium", "High", "Critical"]).optional()
});

export const resolveTicketSchema = z.object({
  summary: z.string().min(20, "Resolution summary must be at least 20 characters")
});

export const investigationNoteSchema = z.object({
  note: z.string().min(10, "Note must be at least 10 characters")
});

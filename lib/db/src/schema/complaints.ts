import { pgTable, text, serial, timestamp, integer, real, boolean, doublePrecision, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const complaintsTable = pgTable("complaints", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull().default("General"),
  severity: text("severity").notNull().default("Medium"),
  status: text("status").notNull().default("Pending"),
  priorityScore: real("priority_score").notNull().default(0),
  department: text("department").notNull().default("General Administration"),
  peopleAffected: integer("people_affected").notNull().default(0),
  safetyRisk: text("safety_risk").notNull().default("Low"),
  environmentalRisk: text("environmental_risk").notNull().default("Low"),
  environmentalImpactSummary: text("environmental_impact_summary"),
  duplicateCount: integer("duplicate_count").notNull().default(0),
  upvotes: integer("upvotes").notNull().default(0),
  location: text("location").notNull().default("Unknown"),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  imageBase64: text("image_base64"),
  imageMimeType: text("image_mime_type"),
  masterComplaintId: integer("master_complaint_id"),
  isMaster: boolean("is_master").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertComplaintSchema = createInsertSchema(complaintsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertComplaint = z.infer<typeof insertComplaintSchema>;
export type Complaint = typeof complaintsTable.$inferSelect;

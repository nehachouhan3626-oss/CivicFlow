import { Router, type IRouter } from "express";
import { eq, desc, and, sql } from "drizzle-orm";
import { db, complaintsTable } from "@workspace/db";
import {
  ListComplaintsQueryParams,
  CreateComplaintBody,
  GetComplaintParams,
  UpdateComplaintStatusParams,
  UpdateComplaintStatusBody,
  DeleteComplaintParams,
  UpvoteComplaintParams,
  SimulateDuplicatesBody,
} from "@workspace/api-zod";
import { logger } from "../../lib/logger";

const router: IRouter = Router();

router.get("/complaints", async (req, res): Promise<void> => {
  const parsed = ListComplaintsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { status, severity, category } = parsed.data;
  const conditions = [];
  if (status) conditions.push(eq(complaintsTable.status, status));
  if (severity) conditions.push(eq(complaintsTable.severity, severity));
  if (category) conditions.push(eq(complaintsTable.category, category));

  const complaints = await db
    .select()
    .from(complaintsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(
      sql`CASE severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END ASC`,
      desc(complaintsTable.createdAt)
    );

  res.json(complaints);
});

router.post("/complaints", async (req, res): Promise<void> => {
  const parsed = CreateComplaintBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;

  // Check for duplicates by location + category
  if (data.location && data.category) {
    const existing = await db
      .select()
      .from(complaintsTable)
      .where(
        and(
          eq(complaintsTable.location, data.location),
          eq(complaintsTable.category, data.category),
          eq(complaintsTable.isMaster, true),
          sql`${complaintsTable.status} != 'Resolved'`
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const master = existing[0];
      const newDuplicateCount = master.duplicateCount + 1;
      const newPriorityScore = calculatePriorityBoost(master.priorityScore, newDuplicateCount);

      const [updated] = await db
        .update(complaintsTable)
        .set({
          duplicateCount: newDuplicateCount,
          priorityScore: newPriorityScore,
        })
        .where(eq(complaintsTable.id, master.id))
        .returning();

      res.status(201).json(updated);
      return;
    }
  }

  const userId = req.isAuthenticated() ? req.user.id : null;

  const anyData = data as Record<string, unknown>;
  const [complaint] = await db
    .insert(complaintsTable)
    .values({
      userId: userId ?? null,
      title: data.title,
      description: data.description,
      location: data.location ?? "Unknown",
      latitude: anyData.latitude as number ?? null,
      longitude: anyData.longitude as number ?? null,
      category: data.category ?? "General",
      severity: data.severity ?? "Medium",
      department: data.department ?? "General Administration",
      peopleAffected: data.peopleAffected ?? 0,
      safetyRisk: data.safetyRisk ?? "Low",
      environmentalRisk: data.environmentalRisk ?? "Low",
      environmentalImpactSummary: anyData.environmentalImpactSummary as string ?? null,
      priorityScore: data.priorityScore ?? computePriorityScore(data.severity ?? "Medium", data.peopleAffected ?? 0),
      imageBase64: data.imageBase64 ?? null,
      imageMimeType: data.imageMimeType ?? null,
      duplicateCount: 0,
      upvotes: 0,
      isMaster: true,
      status: "Pending",
    })
    .returning();

  res.status(201).json(complaint);
});

router.get("/complaints/dashboard/stats", async (_req, res): Promise<void> => {
  const all = await db.select().from(complaintsTable).where(eq(complaintsTable.isMaster, true));

  const total = all.length;
  const critical = all.filter(c => c.severity === "Critical").length;
  const pending = all.filter(c => c.status === "Pending").length;
  const inProgress = all.filter(c => c.status === "In Progress").length;
  const resolved = all.filter(c => c.status === "Resolved").length;
  const avgPriorityScore = total > 0 ? all.reduce((s, c) => s + c.priorityScore, 0) / total : 0;
  const totalPeopleAffected = all.reduce((s, c) => s + c.peopleAffected, 0);
  const duplicatesMerged = all.reduce((s, c) => s + c.duplicateCount, 0);

  res.json({ total, critical, pending, inProgress, resolved, avgPriorityScore, totalPeopleAffected, duplicatesMerged });
});

router.get("/complaints/dashboard/department-workload", async (_req, res): Promise<void> => {
  const all = await db.select().from(complaintsTable).where(eq(complaintsTable.isMaster, true));

  const deptMap: Record<string, { total: number; critical: number; pending: number; inProgress: number }> = {};
  for (const c of all) {
    if (!deptMap[c.department]) deptMap[c.department] = { total: 0, critical: 0, pending: 0, inProgress: 0 };
    deptMap[c.department].total++;
    if (c.severity === "Critical") deptMap[c.department].critical++;
    if (c.status === "Pending") deptMap[c.department].pending++;
    if (c.status === "In Progress") deptMap[c.department].inProgress++;
  }

  const result = Object.entries(deptMap).map(([department, stats]) => ({ department, ...stats }));
  res.json(result);
});

router.get("/complaints/dashboard/heatmap", async (_req, res): Promise<void> => {
  const all = await db.select().from(complaintsTable).where(eq(complaintsTable.isMaster, true));

  const locationMap: Record<string, { count: number; severity: string; complaints: typeof all }> = {};
  for (const c of all) {
    if (!locationMap[c.location]) locationMap[c.location] = { count: 0, severity: "Low", complaints: [] };
    locationMap[c.location].count++;
    locationMap[c.location].complaints.push(c);
  }

  const severityRank: Record<string, number> = { Low: 1, Medium: 2, High: 3, Critical: 4 };
  const result = Object.entries(locationMap).map(([location, data]) => {
    const maxSeverity = data.complaints.reduce((max, c) =>
      (severityRank[c.severity] ?? 0) > (severityRank[max] ?? 0) ? c.severity : max, "Low");
    // Deterministic fake lat/lng from location name hash for demo
    const hash = location.split("").reduce((h, c) => ((h << 5) - h) + c.charCodeAt(0), 0);
    const lat = 28.6 + (Math.abs(hash % 100) / 1000);
    const lng = 77.2 + (Math.abs((hash >> 8) % 100) / 1000);
    return { location, count: data.count, severity: maxSeverity, lat, lng };
  });

  res.json(result);
});

router.get("/complaints/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetComplaintParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [complaint] = await db.select().from(complaintsTable).where(eq(complaintsTable.id, params.data.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }
  res.json(complaint);
});

router.patch("/complaints/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateComplaintStatusParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateComplaintStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [complaint] = await db
    .update(complaintsTable)
    .set(parsed.data)
    .where(eq(complaintsTable.id, params.data.id))
    .returning();

  if (!complaint) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }
  res.json(complaint);
});

router.delete("/complaints/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteComplaintParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db.delete(complaintsTable).where(eq(complaintsTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }
  res.sendStatus(204);
});

router.post("/complaints/:id/upvote", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpvoteComplaintParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [existing] = await db.select().from(complaintsTable).where(eq(complaintsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }

  const newUpvotes = existing.upvotes + 1;
  const newPriorityScore = calculatePriorityBoost(existing.priorityScore, newUpvotes * 0.1);

  const [complaint] = await db
    .update(complaintsTable)
    .set({ upvotes: newUpvotes, priorityScore: newPriorityScore })
    .where(eq(complaintsTable.id, params.data.id))
    .returning();

  res.json(complaint);
});

router.post("/ai/simulate-duplicates", async (req, res): Promise<void> => {
  const parsed = SimulateDuplicatesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { complaintId, count } = parsed.data;
  const [existing] = await db.select().from(complaintsTable).where(eq(complaintsTable.id, complaintId));
  if (!existing) {
    res.status(404).json({ error: "Complaint not found" });
    return;
  }

  const newDuplicateCount = existing.duplicateCount + count;
  const newPriorityScore = calculatePriorityBoost(existing.priorityScore, newDuplicateCount);

  const [updated] = await db
    .update(complaintsTable)
    .set({ duplicateCount: newDuplicateCount, priorityScore: newPriorityScore })
    .where(eq(complaintsTable.id, complaintId))
    .returning();

  logger.info({ complaintId, count, newDuplicateCount }, "Simulated duplicate complaints");
  res.json(updated);
});

function computePriorityScore(severity: string, peopleAffected: number): number {
  const severityMap: Record<string, number> = { Low: 10, Medium: 30, High: 60, Critical: 90 };
  const base = severityMap[severity] ?? 30;
  const peopleBonus = Math.min(peopleAffected / 10, 20);
  return Math.min(base + peopleBonus, 100);
}

function calculatePriorityBoost(currentScore: number, duplicates: number): number {
  const boost = Math.min(duplicates * 0.5, 20);
  return Math.min(currentScore + boost, 100);
}

export default router;

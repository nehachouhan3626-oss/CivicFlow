import { Router, type IRouter } from "express";
import { ai } from "@workspace/integrations-gemini-ai";
import {
  AnalyzeComplaintTextBody,
  AnalyzeComplaintImageBody,
} from "@workspace/api-zod";
import { logger } from "../../lib/logger";

const router: IRouter = Router();

const ANALYSIS_PROMPT_SUFFIX = `
Respond ONLY with a valid JSON object (no markdown, no code fences) with these exact fields:
{
  "title": "Short descriptive title (max 10 words)",
  "description": "Clear structured description of the issue (2-3 sentences)",
  "category": "One of: Roads, Water Infrastructure, Sanitation, Public Safety, Electricity, Parks & Recreation, General",
  "severity": "One of: Low, Medium, High, Critical",
  "department": "One of: Public Works Department, Municipal Water Department, Sanitation Department, Public Safety Department, Electricity Department, Parks Department, General Administration",
  "peopleAffected": <integer estimate>,
  "safetyRisk": "One of: Low, Medium, High, Critical",
  "environmentalRisk": "One of: Low, Medium, High, Critical",
  "environmentalImpactSummary": "2-3 sentence assessment of environmental consequences — e.g. water wastage, toxic stagnation, ecosystem damage, soil contamination, air pollution. Write 'None detected.' if no environmental risk.",
  "priorityScore": <number 0-100 based on severity, people affected, safety risk>
}`;

router.post("/ai/analyze-text", async (req, res): Promise<void> => {
  const parsed = AnalyzeComplaintTextBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { text, location } = parsed.data;
  const locationContext = location ? ` Location: ${location}.` : "";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are a civic complaint analysis AI for a smart city governance system.
Analyze this complaint text and extract structured information.${locationContext}

Complaint: "${text}"
${ANALYSIS_PROMPT_SUFFIX}`,
            },
          ],
        },
      ],
      config: { maxOutputTokens: 8192 },
    });

    const raw = response.text ?? "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      req.log.error({ raw }, "No JSON in Gemini response");
      res.status(500).json({ error: "AI analysis failed to return valid JSON" });
      return;
    }

    const result = JSON.parse(jsonMatch[0]);
    res.json(result);
  } catch (err) {
    logger.error({ err }, "Gemini text analysis failed");
    res.status(500).json({ error: "AI analysis failed" });
  }
});

router.post("/ai/analyze-image", async (req, res): Promise<void> => {
  const parsed = AnalyzeComplaintImageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { imageBase64, mimeType, location } = parsed.data;
  const locationContext = location ? ` Location: ${location}.` : "";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: mimeType,
                data: imageBase64,
              },
            },
            {
              text: `You are a civic complaint analysis AI for a smart city governance system.
Analyze this image of a civic issue and extract structured complaint information.${locationContext}
Look for issues like potholes, garbage dumps, broken roads, water leakage, damaged infrastructure, etc.
${ANALYSIS_PROMPT_SUFFIX}`,
            },
          ],
        },
      ],
      config: { maxOutputTokens: 8192 },
    });

    const raw = response.text ?? "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      req.log.error({ raw }, "No JSON in Gemini image response");
      res.status(500).json({ error: "AI image analysis failed to return valid JSON" });
      return;
    }

    const result = JSON.parse(jsonMatch[0]);
    res.json(result);
  } catch (err) {
    logger.error({ err }, "Gemini image analysis failed");
    res.status(500).json({ error: "AI image analysis failed" });
  }
});

export default router;

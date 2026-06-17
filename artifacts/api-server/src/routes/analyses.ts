import { Router, type IRouter } from "express";
import { eq, count, avg } from "drizzle-orm";
import { db, analysesTable } from "@workspace/db";
import {
  CreateAnalysisBody,
  GetAnalysisParams,
  DeleteAnalysisParams,
  GetAnalysisStatusParams,
} from "@workspace/api-zod";
import { runAnalysis } from "../lib/agents";

const router: IRouter = Router();

// GET /analyses
router.get("/analyses", async (_req, res): Promise<void> => {
  const analyses = await db
    .select()
    .from(analysesTable)
    .orderBy(analysesTable.createdAt);

  res.json(
    analyses.map((a) => ({
      id: a.id,
      startupIdea: a.startupIdea,
      industry: a.industry,
      targetMarket: a.targetMarket,
      status: a.status,
      investmentScore: a.investmentScore,
      verdict: a.verdict,
      fundingRecommendation: a.fundingRecommendation,
      marketResearch: a.marketResearch,
      competitorAnalysis: a.competitorAnalysis,
      financialProjections: a.financialProjections,
      riskAnalysis: a.riskAnalysis,
      investorSummary: a.investorSummary,
      chartData: a.chartData,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt ? a.updatedAt.toISOString() : null,
    }))
  );
});

// POST /analyses
router.post("/analyses", async (req, res): Promise<void> => {
  const parsed = CreateAnalysisBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [analysis] = await db
    .insert(analysesTable)
    .values({
      startupIdea: parsed.data.startupIdea,
      industry: parsed.data.industry ?? null,
      targetMarket: parsed.data.targetMarket ?? null,
      status: "pending",
      progress: 0,
    })
    .returning();

  res.status(201).json({
    id: analysis.id,
    startupIdea: analysis.startupIdea,
    industry: analysis.industry,
    targetMarket: analysis.targetMarket,
    status: analysis.status,
    investmentScore: analysis.investmentScore,
    verdict: analysis.verdict,
    fundingRecommendation: analysis.fundingRecommendation,
    marketResearch: analysis.marketResearch,
    competitorAnalysis: analysis.competitorAnalysis,
    financialProjections: analysis.financialProjections,
    riskAnalysis: analysis.riskAnalysis,
    investorSummary: analysis.investorSummary,
    chartData: analysis.chartData,
    createdAt: analysis.createdAt.toISOString(),
    updatedAt: analysis.updatedAt ? analysis.updatedAt.toISOString() : null,
  });
});

// GET /analyses/stats
router.get("/analyses/stats", async (_req, res): Promise<void> => {
  const all = await db.select().from(analysesTable);

  const total = all.length;
  const completed = all.filter((a) => a.status === "completed").length;
  const running = all.filter((a) => a.status === "running" || a.status === "pending").length;

  const completedWithScore = all.filter((a) => a.investmentScore != null);
  const averageScore =
    completedWithScore.length > 0
      ? completedWithScore.reduce((sum, a) => sum + (a.investmentScore ?? 0), 0) / completedWithScore.length
      : null;

  const go = all.filter((a) => a.verdict === "Go").length;
  const noGo = all.filter((a) => a.verdict === "No-Go").length;
  const maybe = all.filter((a) => a.verdict === "Maybe").length;

  res.json({ total, completed, running, averageScore, verdictCounts: { go, noGo, maybe } });
});

// GET /analyses/:id
router.get("/analyses/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetAnalysisParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [analysis] = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.id, params.data.id));

  if (!analysis) {
    res.status(404).json({ error: "Analysis not found" });
    return;
  }

  res.json({
    id: analysis.id,
    startupIdea: analysis.startupIdea,
    industry: analysis.industry,
    targetMarket: analysis.targetMarket,
    status: analysis.status,
    investmentScore: analysis.investmentScore,
    verdict: analysis.verdict,
    fundingRecommendation: analysis.fundingRecommendation,
    marketResearch: analysis.marketResearch,
    competitorAnalysis: analysis.competitorAnalysis,
    financialProjections: analysis.financialProjections,
    riskAnalysis: analysis.riskAnalysis,
    investorSummary: analysis.investorSummary,
    chartData: analysis.chartData,
    createdAt: analysis.createdAt.toISOString(),
    updatedAt: analysis.updatedAt ? analysis.updatedAt.toISOString() : null,
  });
});

// DELETE /analyses/:id
router.delete("/analyses/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteAnalysisParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(analysesTable).where(eq(analysesTable.id, params.data.id));
  res.sendStatus(204);
});

// GET /analyses/:id/status
router.get("/analyses/:id/status", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetAnalysisStatusParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [analysis] = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.id, params.data.id));

  if (!analysis) {
    res.status(404).json({ error: "Analysis not found" });
    return;
  }

  res.json({
    id: analysis.id,
    status: analysis.status,
    currentAgent: analysis.currentAgent,
    progress: analysis.progress,
    error: analysis.errorMessage,
  });
});

// POST /analyses/:id/run  — SSE streaming endpoint
router.post("/analyses/:id/run", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [analysis] = await db
    .select()
    .from(analysesTable)
    .where(eq(analysesTable.id, id));

  if (!analysis) {
    res.status(404).json({ error: "Analysis not found" });
    return;
  }

  if (analysis.status === "running") {
    res.status(409).json({ error: "Analysis already running" });
    return;
  }

  // Set up SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  await runAnalysis(
    id,
    analysis.startupIdea,
    analysis.industry,
    analysis.targetMarket,
    (event) => {
      send(event);
    }
  );

  res.end();
});

export default router;

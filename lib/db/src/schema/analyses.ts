import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const analysesTable = pgTable("analyses", {
  id: serial("id").primaryKey(),
  startupIdea: text("startup_idea").notNull(),
  industry: text("industry"),
  targetMarket: text("target_market"),
  status: text("status").notNull().default("pending"),
  currentAgent: text("current_agent"),
  progress: integer("progress").notNull().default(0),
  investmentScore: integer("investment_score"),
  verdict: text("verdict"),
  fundingRecommendation: text("funding_recommendation"),
  marketResearch: text("market_research"),
  competitorAnalysis: text("competitor_analysis"),
  financialProjections: text("financial_projections"),
  riskAnalysis: text("risk_analysis"),
  investorSummary: text("investor_summary"),
  chartData: text("chart_data"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertAnalysisSchema = createInsertSchema(analysesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAnalysis = z.infer<typeof insertAnalysisSchema>;
export type Analysis = typeof analysesTable.$inferSelect;

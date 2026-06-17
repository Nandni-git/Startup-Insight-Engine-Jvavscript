import * as zod from "zod";
const HealthCheckResponse = zod.object({
  "status": zod.string()
});
const ListAnalysesResponseItem = zod.object({
  "id": zod.number(),
  "startupIdea": zod.string(),
  "industry": zod.string().nullish(),
  "targetMarket": zod.string().nullish(),
  "status": zod.enum(["pending", "running", "completed", "failed"]),
  "investmentScore": zod.number().nullish(),
  "verdict": zod.string().nullish(),
  "fundingRecommendation": zod.string().nullish(),
  "marketResearch": zod.string().nullish(),
  "competitorAnalysis": zod.string().nullish(),
  "financialProjections": zod.string().nullish(),
  "riskAnalysis": zod.string().nullish(),
  "investorSummary": zod.string().nullish(),
  "chartData": zod.string().nullish().describe("JSON string with structured chart data for visualization"),
  "createdAt": zod.string(),
  "updatedAt": zod.string().nullish()
});
const ListAnalysesResponse = zod.array(ListAnalysesResponseItem);
const createAnalysisBodyStartupIdeaMin = 10;
const CreateAnalysisBody = zod.object({
  "startupIdea": zod.string().min(createAnalysisBodyStartupIdeaMin),
  "industry": zod.string().nullish(),
  "targetMarket": zod.string().nullish()
});
const GetAnalysisParams = zod.object({
  "id": zod.coerce.number()
});
const GetAnalysisResponse = zod.object({
  "id": zod.number(),
  "startupIdea": zod.string(),
  "industry": zod.string().nullish(),
  "targetMarket": zod.string().nullish(),
  "status": zod.enum(["pending", "running", "completed", "failed"]),
  "investmentScore": zod.number().nullish(),
  "verdict": zod.string().nullish(),
  "fundingRecommendation": zod.string().nullish(),
  "marketResearch": zod.string().nullish(),
  "competitorAnalysis": zod.string().nullish(),
  "financialProjections": zod.string().nullish(),
  "riskAnalysis": zod.string().nullish(),
  "investorSummary": zod.string().nullish(),
  "chartData": zod.string().nullish().describe("JSON string with structured chart data for visualization"),
  "createdAt": zod.string(),
  "updatedAt": zod.string().nullish()
});
const DeleteAnalysisParams = zod.object({
  "id": zod.coerce.number()
});
const GetAnalysisStatusParams = zod.object({
  "id": zod.coerce.number()
});
const GetAnalysisStatusResponse = zod.object({
  "id": zod.number(),
  "status": zod.enum(["pending", "running", "completed", "failed"]),
  "currentAgent": zod.string().nullable(),
  "progress": zod.number().describe("0-100 progress percentage"),
  "error": zod.string().nullish()
});
const GetAnalysisStatsResponse = zod.object({
  "total": zod.number(),
  "completed": zod.number(),
  "running": zod.number(),
  "averageScore": zod.number().nullable(),
  "verdictCounts": zod.object({
    "go": zod.number(),
    "noGo": zod.number(),
    "maybe": zod.number()
  })
});
export {
  CreateAnalysisBody,
  DeleteAnalysisParams,
  GetAnalysisParams,
  GetAnalysisResponse,
  GetAnalysisStatsResponse,
  GetAnalysisStatusParams,
  GetAnalysisStatusResponse,
  HealthCheckResponse,
  ListAnalysesResponse,
  ListAnalysesResponseItem,
  createAnalysisBodyStartupIdeaMin
};

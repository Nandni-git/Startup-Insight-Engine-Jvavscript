import OpenAI from "openai";
import { db, analysesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export type AgentProgressEvent = {
  agent: string;
  progress: number;
  message: string;
  done?: boolean;
  error?: string;
};

const AGENTS = [
  "Market Research",
  "Competitor Analysis",
  "Financial",
  "Risk Analysis",
  "Investor (Decision)",
];

async function callAgent(systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    max_tokens: 2000,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });
  return response.choices[0]?.message?.content ?? "";
}

export async function runAnalysis(
  analysisId: number,
  startupIdea: string,
  industry: string | null,
  targetMarket: string | null,
  onProgress: (event: AgentProgressEvent) => void
): Promise<void> {
  const context = [
    `Startup Idea: ${startupIdea}`,
    industry ? `Industry: ${industry}` : null,
    targetMarket ? `Target Market: ${targetMarket}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    // --- Market Research Agent ---
    await db
      .update(analysesTable)
      .set({ status: "running", currentAgent: "Market Research", progress: 5 })
      .where(eq(analysesTable.id, analysisId));

    onProgress({ agent: "Market Research", progress: 5, message: "Analyzing total addressable market and growth trends..." });

    const marketResearch = await callAgent(
      `You are a senior market research analyst. Provide a concise but thorough market analysis including:
1. TAM/SAM/SOM estimation with realistic numbers
2. Market growth rate and trends
3. Key market drivers and headwinds
4. Target customer segments
5. Google Trends-style interest analysis
Be specific with numbers. Format with clear sections using markdown headers.`,
      `Analyze the market for this startup:\n${context}`
    );

    await db
      .update(analysesTable)
      .set({ marketResearch, currentAgent: "Competitor Analysis", progress: 30 })
      .where(eq(analysesTable.id, analysisId));

    onProgress({ agent: "Competitor Analysis", progress: 30, message: "Identifying competitors and analyzing competitive landscape..." });

    // --- Competitor Analysis Agent ---
    const competitorAnalysis = await callAgent(
      `You are a competitive intelligence analyst. Provide a detailed competitor analysis including:
1. Top 3-5 direct competitors with estimated pricing
2. Key indirect competitors
3. Competitive positioning matrix
4. SWOT analysis (Strengths, Weaknesses, Opportunities, Threats)
5. Competitive moat assessment — what differentiates this startup
Be specific about competitor names and pricing. Format with clear markdown sections.`,
      `Analyze competitors for this startup:\n${context}\n\nMarket context:\n${marketResearch}`
    );

    await db
      .update(analysesTable)
      .set({ competitorAnalysis, currentAgent: "Financial", progress: 50 })
      .where(eq(analysesTable.id, analysisId));

    onProgress({ agent: "Financial", progress: 50, message: "Building revenue projections and burn rate models..." });

    // --- Financial Agent ---
    const financialProjections = await callAgent(
      `You are a startup financial analyst. Provide realistic financial projections including:
1. 3-year revenue projections (Year 1, 2, 3) with assumptions
2. Estimated burn rate and runway needs
3. Break-even analysis (months to break even)
4. Key financial metrics (LTV, CAC, gross margin estimates)
5. Funding requirements and use of funds
Use specific dollar amounts. Format with clear markdown sections and include a simple financial table.`,
      `Create financial projections for this startup:\n${context}\n\nMarket data:\n${marketResearch}`
    );

    await db
      .update(analysesTable)
      .set({ financialProjections, currentAgent: "Risk Analysis", progress: 70 })
      .where(eq(analysesTable.id, analysisId));

    onProgress({ agent: "Risk Analysis", progress: 70, message: "Evaluating regulatory risks and market-entry barriers..." });

    // --- Risk Analysis Agent ---
    const riskAnalysis = await callAgent(
      `You are a startup risk analyst. Provide a comprehensive risk assessment including:
1. Regulatory risks and compliance requirements
2. Market-entry barriers and how to overcome them
3. Technical/execution risks
4. Financial risks
5. Competitive risks
6. Risk mitigation strategies for each category
Rate each risk as Low/Medium/High. Format with clear markdown sections.`,
      `Analyze risks for this startup:\n${context}\n\nCompetitive landscape:\n${competitorAnalysis}`
    );

    await db
      .update(analysesTable)
      .set({ riskAnalysis, currentAgent: "Investor (Decision)", progress: 85 })
      .where(eq(analysesTable.id, analysisId));

    onProgress({ agent: "Investor (Decision)", progress: 85, message: "Making investment decision and calculating score..." });

    // --- Investor Decision Agent ---
    const investorRaw = await callAgent(
      `You are a top-tier venture capital partner making an investment decision. Based on all the analysis provided, give:

1. INVESTMENT SCORE: A single integer from 0-100 (0=terrible, 100=exceptional). Be objective and realistic.
2. VERDICT: Exactly one of: "Go", "No-Go", or "Maybe"
3. FUNDING RECOMMENDATION: One paragraph recommending funding stage, amount, and key conditions
4. EXECUTIVE SUMMARY: 3-4 paragraph compelling investor memo summarizing the opportunity

IMPORTANT: Start your response with EXACTLY this format (these lines must be first):
SCORE: [number]
VERDICT: [Go/No-Go/Maybe]

Then continue with the funding recommendation and executive summary in markdown.`,
      `Make an investment decision on this startup:\n${context}\n\nMarket Research:\n${marketResearch}\n\nCompetitor Analysis:\n${competitorAnalysis}\n\nFinancial Projections:\n${financialProjections}\n\nRisk Analysis:\n${riskAnalysis}`
    );

    // Parse score and verdict from the investor response
    const scoreMatch = investorRaw.match(/^SCORE:\s*(\d+)/m);
    const verdictMatch = investorRaw.match(/^VERDICT:\s*(Go|No-Go|Maybe)/m);

    const investmentScore = scoreMatch ? Math.min(100, Math.max(0, parseInt(scoreMatch[1], 10))) : 50;
    const verdict = verdictMatch ? verdictMatch[1] : "Maybe";

    // Extract funding recommendation and summary (everything after the first two lines)
    const summaryStart = investorRaw.indexOf("\n", investorRaw.indexOf("VERDICT:"));
    const investorSummary = investorRaw.slice(summaryStart).trim();

    // Extract funding recommendation (first paragraph after headers)
    const fundingMatch = investorSummary.match(/(?:funding recommendation|recommendation)[^\n]*\n+([\s\S]+?)(?:\n\n|\n#|$)/i);
    const fundingRecommendation = fundingMatch ? fundingMatch[1].trim() : investorSummary.slice(0, 300);

    await db
      .update(analysesTable)
      .set({
        status: "completed",
        currentAgent: null,
        progress: 100,
        investmentScore,
        verdict,
        fundingRecommendation,
        investorSummary,
      })
      .where(eq(analysesTable.id, analysisId));

    onProgress({ agent: "Investor (Decision)", progress: 100, message: "Analysis complete!", done: true });
  } catch (err) {
    logger.error({ err, analysisId }, "Analysis failed");
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    await db
      .update(analysesTable)
      .set({ status: "failed", errorMessage, currentAgent: null })
      .where(eq(analysesTable.id, analysisId));

    onProgress({ agent: "Error", progress: 0, message: errorMessage, error: errorMessage, done: true });
  }
}

import { GoogleGenAI } from "@google/genai";
import { db, analysesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";
const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });
async function callAgent(systemPrompt, userPrompt, retries = 4) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        config: {
          systemInstruction: systemPrompt,
          maxOutputTokens: 8192
        }
      });
      return response.text ?? "";
    } catch (err) {
      const isRetryable = err instanceof Error && (err.message.includes("503") || err.message.includes("429") || err.message.includes("UNAVAILABLE") || err.message.includes("high demand"));
      if (isRetryable && attempt < retries) {
        const delay = Math.min(2e3 * 2 ** attempt, 3e4);
        logger.warn({ attempt, delay }, "Gemini rate limited \u2014 retrying");
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw new Error("callAgent: exhausted retries");
}
async function extractChartData(startupIdea, marketResearch, competitorAnalysis, financialProjections, riskAnalysis, investmentScore, verdict) {
  const raw = await callAgent(
    `You are a data extraction specialist. Extract key numeric data from startup analysis text and return ONLY a valid JSON object with no markdown, no explanation, no code fences \u2014 just raw JSON.

The JSON must follow this exact structure:
{
  "market": {
    "tam": <number in millions USD>,
    "sam": <number in millions USD>,
    "som": <number in millions USD>,
    "growthRate": <annual % growth as number>,
    "yearlySize": [
      { "year": "2025", "size": <number in millions> },
      { "year": "2026", "size": <number in millions> },
      { "year": "2027", "size": <number in millions> }
    ]
  },
  "competitors": [
    { "name": "<name>", "monthlyPrice": <number>, "marketShare": <number 0-100>, "threatScore": <number 1-10> }
  ],
  "financial": {
    "projections": [
      { "year": "Year 1", "revenue": <number USD>, "expenses": <number USD> },
      { "year": "Year 2", "revenue": <number USD>, "expenses": <number USD> },
      { "year": "Year 3", "revenue": <number USD>, "expenses": <number USD> }
    ],
    "burnRate": <monthly burn in USD>,
    "runway": <months of runway>,
    "breakEvenMonth": <month number when profitable>,
    "ltv": <lifetime value USD>,
    "cac": <customer acquisition cost USD>,
    "grossMargin": <percentage 0-100>
  },
  "risks": [
    { "category": "<name>", "score": <1-10>, "level": "<Low|Medium|High>" }
  ],
  "scoreBreakdown": [
    { "category": "Market Opportunity", "score": <0-100> },
    { "category": "Competitive Edge", "score": <0-100> },
    { "category": "Financial Viability", "score": <0-100> },
    { "category": "Risk Profile", "score": <0-100> },
    { "category": "Execution Potential", "score": <0-100> }
  ]
}

Use realistic estimates based on the analysis text. If a value is not explicitly stated, derive a reasonable estimate from context. Always return exactly 5 risks and exactly 5 scoreBreakdown items. Return ONLY JSON.`,
    `Startup: ${startupIdea}

Market Research:
${marketResearch}

Competitor Analysis:
${competitorAnalysis}

Financial Projections:
${financialProjections}

Risk Analysis:
${riskAnalysis}

Overall Score: ${investmentScore}/100, Verdict: ${verdict}`
  );
  const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
  JSON.parse(cleaned);
  return cleaned;
}
async function runAnalysis(analysisId, startupIdea, industry, targetMarket, onProgress) {
  const context = [
    `Startup Idea: ${startupIdea}`,
    industry ? `Industry: ${industry}` : null,
    targetMarket ? `Target Market: ${targetMarket}` : null
  ].filter(Boolean).join("\n");
  try {
    await db.update(analysesTable).set({ status: "running", currentAgent: "Market Research", progress: 5 }).where(eq(analysesTable.id, analysisId));
    onProgress({ agent: "Market Research", progress: 5, message: "Analyzing total addressable market and growth trends..." });
    const marketResearch = await callAgent(
      `You are a senior market research analyst. Provide a concise but thorough market analysis including:
1. TAM/SAM/SOM estimation with realistic numbers (in USD millions)
2. Market growth rate and trends
3. Key market drivers and headwinds
4. Target customer segments
5. Demand signals and adoption indicators
Be specific with numbers. Format with clear sections using markdown headers.`,
      `Analyze the market for this startup:
${context}`
    );
    await db.update(analysesTable).set({ marketResearch, currentAgent: "Competitor Analysis", progress: 25 }).where(eq(analysesTable.id, analysisId));
    onProgress({ agent: "Competitor Analysis", progress: 25, message: "Identifying competitors and analyzing competitive landscape..." });
    const competitorAnalysis = await callAgent(
      `You are a competitive intelligence analyst. Provide a detailed competitor analysis including:
1. Top 4-5 direct competitors with their monthly pricing (specific dollar amounts)
2. Estimated market share % for each competitor
3. Competitive positioning \u2014 what differentiates this startup
4. SWOT analysis (Strengths, Weaknesses, Opportunities, Threats \u2014 3 bullets each)
5. Threat level assessment for each competitor (1-10 scale)
Be specific about competitor names, pricing, and market share. Format with clear markdown sections.`,
      `Analyze competitors for this startup:
${context}

Market context:
${marketResearch}`
    );
    await db.update(analysesTable).set({ competitorAnalysis, currentAgent: "Financial", progress: 45 }).where(eq(analysesTable.id, analysisId));
    onProgress({ agent: "Financial", progress: 45, message: "Building revenue projections and burn rate models..." });
    const financialProjections = await callAgent(
      `You are a startup financial analyst. Provide realistic financial projections including:
1. 3-year revenue projections (Year 1, 2, 3) in USD \u2014 state both revenue AND expenses for each year
2. Monthly burn rate (USD) and runway (months)
3. Break-even analysis \u2014 which month becomes profitable
4. Key financial metrics: LTV (USD), CAC (USD), gross margin (%)
5. Funding requirements and use of funds
Use specific dollar amounts throughout. Format with clear markdown sections.`,
      `Create financial projections for this startup:
${context}

Market data:
${marketResearch}`
    );
    await db.update(analysesTable).set({ financialProjections, currentAgent: "Risk Analysis", progress: 65 }).where(eq(analysesTable.id, analysisId));
    onProgress({ agent: "Risk Analysis", progress: 65, message: "Evaluating regulatory risks and market-entry barriers..." });
    const riskAnalysis = await callAgent(
      `You are a startup risk analyst. Provide a comprehensive risk assessment including exactly these 5 categories:
1. Regulatory Risk \u2014 compliance requirements, legal barriers (rate Low/Medium/High, score 1-10)
2. Market Entry Risk \u2014 barriers to adoption, distribution challenges (rate Low/Medium/High, score 1-10)
3. Technical Risk \u2014 build complexity, scalability, IP (rate Low/Medium/High, score 1-10)
4. Financial Risk \u2014 capital requirements, cash flow sensitivity (rate Low/Medium/High, score 1-10)
5. Competitive Risk \u2014 threat of incumbents and new entrants (rate Low/Medium/High, score 1-10)

For each: give a rating (Low/Medium/High), a numeric score (1-10), and 2-3 bullet mitigation strategies.
Format with clear markdown sections.`,
      `Analyze risks for this startup:
${context}

Competitive landscape:
${competitorAnalysis}`
    );
    await db.update(analysesTable).set({ riskAnalysis, currentAgent: "Investor (Decision)", progress: 80 }).where(eq(analysesTable.id, analysisId));
    onProgress({ agent: "Investor (Decision)", progress: 80, message: "Making investment decision and calculating score..." });
    const investorRaw = await callAgent(
      `You are a top-tier venture capital partner making an investment decision. Based on all the analysis provided, give:

1. INVESTMENT SCORE: A single integer from 0-100. Be objective and realistic.
2. VERDICT: Exactly one of: "Go", "No-Go", or "Maybe"
3. FUNDING RECOMMENDATION: One paragraph on funding stage, amount, and key conditions
4. EXECUTIVE SUMMARY: 3-4 paragraphs as a compelling investor memo

IMPORTANT: Start your response with EXACTLY this format (first two lines):
SCORE: [number]
VERDICT: [Go/No-Go/Maybe]

Then continue with the rest in markdown.`,
      `Investment decision:
${context}

Market Research:
${marketResearch}

Competitor Analysis:
${competitorAnalysis}

Financial Projections:
${financialProjections}

Risk Analysis:
${riskAnalysis}`
    );
    const scoreMatch = investorRaw.match(/^SCORE:\s*(\d+)/m);
    const verdictMatch = investorRaw.match(/^VERDICT:\s*(Go|No-Go|Maybe)/m);
    const investmentScore = scoreMatch ? Math.min(100, Math.max(0, parseInt(scoreMatch[1], 10))) : 50;
    const verdict = verdictMatch ? verdictMatch[1] : "Maybe";
    const summaryStart = investorRaw.indexOf("\n", investorRaw.indexOf("VERDICT:"));
    const investorSummary = investorRaw.slice(summaryStart).trim();
    const fundingMatch = investorSummary.match(/(?:funding recommendation|recommendation)[^\n]*\n+([\s\S]+?)(?:\n\n|\n#|$)/i);
    const fundingRecommendation = fundingMatch ? fundingMatch[1].trim() : investorSummary.slice(0, 300);
    onProgress({ agent: "Investor (Decision)", progress: 90, message: "Generating visual data and charts..." });
    let chartData = null;
    try {
      chartData = await extractChartData(
        startupIdea,
        marketResearch,
        competitorAnalysis,
        financialProjections,
        riskAnalysis,
        investmentScore,
        verdict
      );
    } catch (chartErr) {
      logger.warn({ chartErr }, "Chart data extraction failed, continuing without charts");
    }
    await db.update(analysesTable).set({
      status: "completed",
      currentAgent: null,
      progress: 100,
      investmentScore,
      verdict,
      fundingRecommendation,
      investorSummary,
      chartData
    }).where(eq(analysesTable.id, analysisId));
    onProgress({ agent: "Investor (Decision)", progress: 100, message: "Analysis complete!", done: true });
  } catch (err) {
    logger.error({ err, analysisId }, "Analysis failed");
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    await db.update(analysesTable).set({ status: "failed", errorMessage, currentAgent: null }).where(eq(analysesTable.id, analysisId));
    onProgress({ agent: "Error", progress: 0, message: errorMessage, error: errorMessage, done: true });
  }
}
export {
  runAnalysis
};

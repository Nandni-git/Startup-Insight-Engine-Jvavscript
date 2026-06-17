import { useEffect, useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetAnalysis,
  useGetAnalysisStatus,
  getGetAnalysisQueryKey,
  getGetAnalysisStatusQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AreaChart, Area, BarChart, Bar, RadarChart, Radar, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Activity, CheckCircle2, BrainCircuit, Search, Crosshair,
  TrendingUp, ShieldAlert, Gavel, ChevronLeft, DollarSign,
  Users, Target, BarChart2,
} from "lucide-react";

interface AgentEvent {
  agent: string;
  progress: number;
  message: string;
  done: boolean;
  error?: string;
}

interface ChartData {
  market: {
    tam: number;
    sam: number;
    som: number;
    growthRate: number;
    yearlySize: { year: string; size: number }[];
  };
  competitors: { name: string; monthlyPrice: number; marketShare: number; threatScore: number }[];
  financial: {
    projections: { year: string; revenue: number; expenses: number }[];
    burnRate: number;
    runway: number;
    breakEvenMonth: number;
    ltv: number;
    cac: number;
    grossMargin: number;
  };
  risks: { category: string; score: number; level: string }[];
  scoreBreakdown: { category: string; score: number }[];
}

const AGENTS = [
  { id: "Market Research", icon: Search },
  { id: "Competitor Analysis", icon: Crosshair },
  { id: "Financial", icon: TrendingUp },
  { id: "Risk Analysis", icon: ShieldAlert },
  { id: "Investor (Decision)", icon: Gavel },
];

const RISK_COLORS: Record<string, string> = {
  Low: "#10b981",
  Medium: "#f59e0b",
  High: "#ef4444",
};

const fmtM = (v: number) =>
  v >= 1000 ? `$${(v / 1000).toFixed(1)}B` : `$${v}M`;

const fmtUSD = (v: number) =>
  v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(1)}M` : `$${(v / 1000).toFixed(0)}K`;

function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-background/60 border border-border rounded-lg p-4 space-y-1">
      <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">{label}</p>
      <p className="text-xl font-bold font-mono text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="font-mono text-[11px] tracking-widest text-muted-foreground uppercase mb-4">
      {children}
    </h3>
  );
}

function MarkdownText({ text }: { text: string | null | undefined }) {
  if (!text) return null;
  return (
    <div className="space-y-2">
      {text.split("\n").filter(Boolean).map((line, i) => {
        if (line.startsWith("## "))
          return <h2 key={i} className="text-base font-bold font-mono mt-6 mb-2 text-foreground tracking-tight">{line.slice(3)}</h2>;
        if (line.startsWith("### "))
          return <h3 key={i} className="text-sm font-bold font-mono mt-4 mb-1 text-primary">{line.slice(4)}</h3>;
        if (line.startsWith("**") && line.endsWith("**"))
          return <p key={i} className="text-sm font-semibold text-foreground mt-3">{line.slice(2, -2)}</p>;
        if (line.startsWith("- ") || line.startsWith("* "))
          return <li key={i} className="text-sm text-foreground/80 ml-4 list-disc">{line.slice(2)}</li>;
        return <p key={i} className="text-sm text-foreground/80 leading-relaxed">{line}</p>;
      })}
    </div>
  );
}

export default function AnalysisPage() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const id = parseInt(params.id || "0", 10);
  const queryClient = useQueryClient();

  const [streamEvents, setStreamEvents] = useState<AgentEvent[]>([]);
  const [sseActive, setSseActive] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current)
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [streamEvents]);

  const { data: status } = useGetAnalysisStatus(id, {
    query: {
      enabled: !!id && !sseActive,
      refetchInterval: (q) =>
        q.state.data?.status === "running" || q.state.data?.status === "pending" ? 2000 : false,
      queryKey: getGetAnalysisStatusQueryKey(id),
    },
  });

  const isDone = status?.status === "completed" || status?.status === "failed";

  const { data: analysis, isLoading: loadingAnalysis } = useGetAnalysis(id, {
    query: {
      enabled: !!id && isDone,
      queryKey: getGetAnalysisQueryKey(id),
    },
  });

  useEffect(() => {
    if (!id || isDone) return;
    let mounted = true;
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

    const startStream = async () => {
      try {
        setSseActive(true);
        const response = await fetch(`/api/analyses/${id}/run`, { method: "POST" });
        if (!response.body) throw new Error("No body");
        reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (mounted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6)) as AgentEvent;
                setStreamEvents((prev) => [...prev, data]);
                if (data.done) {
                  queryClient.invalidateQueries({ queryKey: getGetAnalysisStatusQueryKey(id) });
                  queryClient.invalidateQueries({ queryKey: getGetAnalysisQueryKey(id) });
                }
              } catch (_) {}
            }
          }
        }
      } catch (_) {
      } finally {
        if (mounted) setSseActive(false);
      }
    };

    startStream();
    return () => {
      mounted = false;
      if (reader) reader.cancel();
    };
  }, [id, isDone, queryClient]);

  const currentAgentEvent = streamEvents.at(-1) ?? null;
  const activeAgentName = currentAgentEvent?.agent || status?.currentAgent;
  const isRunning = !isDone;

  const getAgentStatus = (agentId: string) => {
    if (!isRunning) return "done";
    const ai = AGENTS.findIndex((a) => a.id === agentId);
    const ci = AGENTS.findIndex((a) => a.id === activeAgentName);
    if (agentId === activeAgentName) return "active";
    if (ci > -1 && ai < ci) return "done";
    if (ci === -1 && streamEvents.some((e) => e.done)) return "done";
    return "waiting";
  };

  let charts: ChartData | null = null;
  if (analysis?.chartData) {
    try { charts = JSON.parse(analysis.chartData); } catch (_) {}
  }

  if (!id) return <div>Invalid ID</div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setLocation("/")}
        className="font-mono text-xs text-muted-foreground hover:text-foreground -ml-2"
        data-testid="button-back"
      >
        <ChevronLeft className="w-4 h-4 mr-1" />
        BACK TO COMMAND CENTER
      </Button>

      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight mb-2">
            Analysis #{id.toString().padStart(4, "0")}
          </h1>
          {analysis ? (
            <p className="text-muted-foreground max-w-2xl">{analysis.startupIdea}</p>
          ) : (
            <Skeleton className="h-4 w-[300px]" />
          )}
        </div>
        <div>
          {isRunning ? (
            <Badge variant="outline" className="font-mono bg-primary/10 text-primary border-primary/20 flex gap-2 py-1 px-3">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              PROCESSING
            </Badge>
          ) : status?.status === "failed" ? (
            <Badge variant="destructive" className="font-mono">FAILED</Badge>
          ) : (
            <Badge variant="outline" className="font-mono bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
              COMPLETE
            </Badge>
          )}
        </div>
      </div>

      {/* LIVE PROGRESS */}
      {isRunning && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4">
          <Card className="bg-card/50 border-border">
            <CardHeader>
              <CardTitle className="font-mono text-xs tracking-widest uppercase flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-primary" /> Agent Pipeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="relative">
                <div className="absolute left-[15px] top-4 bottom-4 w-px bg-border z-0" />
                <div className="space-y-6 relative z-10">
                  {AGENTS.map((agent) => {
                    const s = getAgentStatus(agent.id);
                    const Icon = agent.icon;
                    return (
                      <div key={agent.id} className="flex gap-4">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 bg-background transition-all duration-500 ${
                          s === "active" ? "border-primary text-primary shadow-[0_0_15px_rgba(0,184,217,0.4)]"
                          : s === "done" ? "border-emerald-500 text-emerald-500"
                          : "border-muted text-muted-foreground"
                        }`}>
                          {s === "done" ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 pt-1">
                          <div className={`font-mono text-sm font-bold ${
                            s === "active" ? "text-primary" : s === "done" ? "text-foreground" : "text-muted-foreground"
                          }`}>
                            {agent.id}
                          </div>
                          {s === "active" && (
                            <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary transition-all duration-300"
                                style={{ width: `${currentAgentEvent?.progress || 0}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 border-border lg:col-span-2 flex flex-col h-[420px]">
            <CardHeader className="border-b border-border/50 bg-background/50">
              <CardTitle className="font-mono text-xs tracking-widest uppercase flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" /> Live Telemetry
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0 relative">
              <div ref={scrollRef} className="absolute inset-0 overflow-y-auto p-4 space-y-2 font-mono text-xs">
                {streamEvents.length === 0 && (
                  <div className="text-muted-foreground animate-pulse">Initializing neural pathways...</div>
                )}
                {streamEvents.map((evt, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="text-muted-foreground shrink-0 w-[52px]">{(evt.progress / 100).toFixed(2)}</span>
                    <span className="text-primary shrink-0 w-[170px] truncate">[{evt.agent}]</span>
                    <span className={evt.error ? "text-destructive" : "text-foreground/80"}>
                      {evt.error ? `ERROR: ${evt.error}` : evt.message}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* FINAL REPORT */}
      {isDone && analysis && (
        <div className="space-y-8 animate-in slide-in-from-bottom-8 duration-700">

          {/* Score Hero */}
          <Card className="border-border overflow-hidden relative">
            <div className={`absolute top-0 left-0 w-1.5 h-full ${
              analysis.verdict === "Go" ? "bg-emerald-500"
              : analysis.verdict === "No-Go" ? "bg-red-500"
              : "bg-amber-500"
            }`} />
            <CardContent className="p-6 md:p-8 flex flex-col md:flex-row items-center gap-8">
              {/* Gauge */}
              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="10" className="text-muted/20" />
                  <circle
                    cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="10"
                    strokeDasharray={`${(analysis.investmentScore || 0) * 2.639} 263.9`}
                    strokeLinecap="round"
                    className={`transition-all duration-1000 ease-out ${
                      (analysis.investmentScore || 0) >= 70 ? "text-emerald-500"
                      : (analysis.investmentScore || 0) >= 45 ? "text-amber-500"
                      : "text-red-500"
                    }`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-4xl font-bold font-mono">{analysis.investmentScore}</span>
                  <span className="text-[10px] font-mono text-muted-foreground tracking-widest">/ 100</span>
                </div>
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <p className="text-[10px] font-mono tracking-widest text-muted-foreground uppercase mb-1">Final Verdict</p>
                  <span className={`text-5xl font-bold tracking-tight uppercase ${
                    analysis.verdict === "Go" ? "text-emerald-500"
                    : analysis.verdict === "No-Go" ? "text-red-500"
                    : "text-amber-500"
                  }`}>
                    {analysis.verdict}
                  </span>
                </div>
                <div className="border-t border-border/50 pt-4">
                  <p className="text-[10px] font-mono tracking-widest text-muted-foreground uppercase mb-2">Funding Recommendation</p>
                  <p className="text-sm text-foreground/90">{analysis.fundingRecommendation}</p>
                </div>
              </div>

              {/* Score Breakdown Radar */}
              {charts?.scoreBreakdown && (
                <div className="w-full md:w-64 h-52 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={charts.scoreBreakdown}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis dataKey="category" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }} />
                      <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                      <Radar name="Score" dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} strokeWidth={2} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Charts Grid */}
          {charts && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Market Size TAM/SAM/SOM */}
              <Card className="border-border bg-card/50">
                <CardHeader className="pb-2">
                  <CardTitle className="font-mono text-xs tracking-widest uppercase flex items-center gap-2 text-muted-foreground">
                    <Target className="w-4 h-4" /> Market Opportunity
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <MetricCard label="TAM" value={fmtM(charts.market.tam)} sub="Total addressable" />
                    <MetricCard label="SAM" value={fmtM(charts.market.sam)} sub="Serviceable" />
                    <MetricCard label="SOM" value={fmtM(charts.market.som)} sub="Obtainable" />
                  </div>
                  <div>
                    <SectionLabel>Market Size Projection ({charts.market.growthRate}% YoY)</SectionLabel>
                    <ResponsiveContainer width="100%" height={160}>
                      <AreaChart data={charts.market.yearlySize}>
                        <defs>
                          <linearGradient id="mktGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="year" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}M`} />
                        <Tooltip formatter={(v: number) => [`$${v}M`, "Market Size"]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11, fontFamily: "monospace" }} />
                        <Area type="monotone" dataKey="size" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#mktGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Financial Projections */}
              <Card className="border-border bg-card/50">
                <CardHeader className="pb-2">
                  <CardTitle className="font-mono text-xs tracking-widest uppercase flex items-center gap-2 text-muted-foreground">
                    <DollarSign className="w-4 h-4" /> Financial Projections
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <MetricCard label="Burn Rate" value={fmtUSD(charts.financial.burnRate)} sub="per month" />
                    <MetricCard label="Runway" value={`${charts.financial.runway}mo`} sub="at current burn" />
                    <MetricCard label="Break-even" value={`Mo ${charts.financial.breakEvenMonth}`} sub="becomes profitable" />
                  </div>
                  <div>
                    <SectionLabel>Revenue vs Expenses (3-Year)</SectionLabel>
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={charts.financial.projections} barGap={4}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis dataKey="year" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }} axisLine={false} tickLine={false} tickFormatter={fmtUSD} />
                        <Tooltip formatter={(v: number) => [fmtUSD(v)]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11, fontFamily: "monospace" }} />
                        <Legend wrapperStyle={{ fontSize: 10, fontFamily: "monospace" }} />
                        <Bar dataKey="revenue" name="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Competitor Analysis */}
              <Card className="border-border bg-card/50">
                <CardHeader className="pb-2">
                  <CardTitle className="font-mono text-xs tracking-widest uppercase flex items-center gap-2 text-muted-foreground">
                    <Users className="w-4 h-4" /> Competitive Landscape
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <SectionLabel>Market Share by Competitor</SectionLabel>
                  <div className="flex gap-4 items-center">
                    <ResponsiveContainer width="50%" height={160}>
                      <PieChart>
                        <Pie data={charts.competitors} dataKey="marketShare" nameKey="name" cx="50%" cy="50%" outerRadius={65} strokeWidth={0}>
                          {charts.competitors.map((_, i) => (
                            <Cell key={i} fill={["#06b6d4","#8b5cf6","#f59e0b","#10b981","#ef4444"][i % 5]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: number) => [`${v}%`, "Market Share"]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11, fontFamily: "monospace" }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex-1 space-y-2">
                      {charts.competitors.map((c, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ background: ["#06b6d4","#8b5cf6","#f59e0b","#10b981","#ef4444"][i % 5] }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-mono font-medium truncate">{c.name}</p>
                            <p className="text-[10px] text-muted-foreground">${c.monthlyPrice}/mo · {c.marketShare}% share</p>
                          </div>
                          <Badge variant="outline" className={`text-[9px] font-mono shrink-0 ${
                            c.threatScore >= 7 ? "border-red-500/40 text-red-400"
                            : c.threatScore >= 4 ? "border-amber-500/40 text-amber-400"
                            : "border-emerald-500/40 text-emerald-400"
                          }`}>
                            T{c.threatScore}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Risk Matrix */}
              <Card className="border-border bg-card/50">
                <CardHeader className="pb-2">
                  <CardTitle className="font-mono text-xs tracking-widest uppercase flex items-center gap-2 text-muted-foreground">
                    <ShieldAlert className="w-4 h-4" /> Risk Matrix
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={charts.risks} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                      <XAxis type="number" domain={[0, 10]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="category" width={90} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(v: number) => [v, "Risk Score (1-10)"]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11, fontFamily: "monospace" }} />
                      <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                        {charts.risks.map((r, i) => (
                          <Cell key={i} fill={RISK_COLORS[r.level] ?? "#94a3b8"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex gap-4 text-[10px] font-mono">
                    {["Low", "Medium", "High"].map((l) => (
                      <div key={l} className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-sm" style={{ background: RISK_COLORS[l] }} />
                        <span className="text-muted-foreground">{l}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Unit Economics */}
              <Card className="border-border bg-card/50 lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="font-mono text-xs tracking-widest uppercase flex items-center gap-2 text-muted-foreground">
                    <BarChart2 className="w-4 h-4" /> Unit Economics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <MetricCard label="LTV" value={fmtUSD(charts.financial.ltv)} sub="Lifetime value" />
                    <MetricCard label="CAC" value={fmtUSD(charts.financial.cac)} sub="Acquisition cost" />
                    <MetricCard
                      label="LTV/CAC"
                      value={`${(charts.financial.ltv / Math.max(charts.financial.cac, 1)).toFixed(1)}x`}
                      sub={charts.financial.ltv / charts.financial.cac >= 3 ? "Healthy ratio" : "Needs improvement"}
                    />
                    <MetricCard label="Gross Margin" value={`${charts.financial.grossMargin}%`} sub="Revenue retained" />
                    <MetricCard label="Y3 Revenue" value={fmtUSD(charts.financial.projections[2]?.revenue ?? 0)} sub="Year 3 target" />
                    <MetricCard label="Y3 Profit" value={fmtUSD((charts.financial.projections[2]?.revenue ?? 0) - (charts.financial.projections[2]?.expenses ?? 0))} sub={((charts.financial.projections[2]?.revenue ?? 0) - (charts.financial.projections[2]?.expenses ?? 0)) > 0 ? "Profitable" : "Still investing"} />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Detail Tabs */}
          <Tabs defaultValue="summary" className="w-full">
            <TabsList className="w-full flex justify-start h-auto p-1 bg-card/50 border border-border overflow-x-auto overflow-y-hidden">
              {["summary", "market", "competitor", "financial", "risk"].map((tab) => (
                <TabsTrigger key={tab} value={tab} className="font-mono text-[10px] uppercase tracking-widest py-2 shrink-0">
                  {{ summary: "Executive Summary", market: "Market Research", competitor: "Competitors", financial: "Financials", risk: "Risks" }[tab]}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="mt-4 bg-card/30 border border-border rounded-lg p-6 min-h-[300px]">
              <TabsContent value="summary" className="mt-0 outline-none">
                <MarkdownText text={analysis.investorSummary} />
              </TabsContent>
              <TabsContent value="market" className="mt-0 outline-none">
                <MarkdownText text={analysis.marketResearch} />
              </TabsContent>
              <TabsContent value="competitor" className="mt-0 outline-none">
                <MarkdownText text={analysis.competitorAnalysis} />
              </TabsContent>
              <TabsContent value="financial" className="mt-0 outline-none">
                <MarkdownText text={analysis.financialProjections} />
              </TabsContent>
              <TabsContent value="risk" className="mt-0 outline-none">
                <MarkdownText text={analysis.riskAnalysis} />
              </TabsContent>
            </div>
          </Tabs>
        </div>
      )}

      {/* Loading skeleton when fetching completed analysis */}
      {isDone && loadingAnalysis && (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      )}
    </div>
  );
}

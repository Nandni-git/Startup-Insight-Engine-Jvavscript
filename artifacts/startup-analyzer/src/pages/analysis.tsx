import { useEffect, useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { 
  useGetAnalysis, 
  useGetAnalysisStatus,
  getGetAnalysisQueryKey,
  getGetAnalysisStatusQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Activity, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  BrainCircuit,
  Search,
  Crosshair,
  TrendingUp,
  ShieldAlert,
  Gavel,
  ChevronLeft
} from "lucide-react";

// Types matching SSE stream
interface AgentEvent {
  agent: string;
  progress: number;
  message: string;
  done: boolean;
  error?: string;
}

const AGENTS = [
  { id: "Market Research", icon: Search },
  { id: "Competitor Analysis", icon: Crosshair },
  { id: "Financial", icon: TrendingUp },
  { id: "Risk Analysis", icon: ShieldAlert },
  { id: "Investor (Decision)", icon: Gavel },
];

export default function AnalysisPage() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const id = parseInt(params.id || "0", 10);
  const queryClient = useQueryClient();
  
  const [streamEvents, setStreamEvents] = useState<AgentEvent[]>([]);
  const [sseActive, setSseActive] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll stream
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [streamEvents]);

  // Polling for status just in case SSE drops
  const { data: status, isLoading: loadingStatus } = useGetAnalysisStatus(id, {
    query: {
      enabled: !!id && !sseActive, // Don't poll heavily if SSE is working
      refetchInterval: (query) => {
        return query.state.data?.status === 'running' || query.state.data?.status === 'pending' ? 2000 : false;
      },
      queryKey: getGetAnalysisStatusQueryKey(id)
    }
  });

  // Main data fetch - only enabled when status is completed
  const isDone = status?.status === 'completed' || status?.status === 'failed';
  
  const { data: analysis, isLoading: loadingAnalysis } = useGetAnalysis(id, {
    query: {
      enabled: !!id && isDone,
      queryKey: getGetAnalysisQueryKey(id)
    }
  });

  // Start SSE stream when component mounts and status is pending/running
  useEffect(() => {
    if (!id || isDone) return;
    
    let eventSource: EventSource | null = null;
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    let mounted = true;

    const startStream = async () => {
      try {
        setSseActive(true);
        const response = await fetch(`/api/analyses/${id}/run`, { method: 'POST' });
        
        if (!response.body) throw new Error("No body in response");
        
        reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (mounted) {
          const { value, done } = await reader.read();
          if (done) break;
          
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || ""; // Keep the last incomplete line

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6)) as AgentEvent;
                setStreamEvents(prev => [...prev, data]);
                
                if (data.done) {
                  // Invalidate to trigger final fetch
                  queryClient.invalidateQueries({ queryKey: getGetAnalysisStatusQueryKey(id) });
                  queryClient.invalidateQueries({ queryKey: getGetAnalysisQueryKey(id) });
                }
              } catch (e) {
                console.error("Failed to parse SSE JSON", e);
              }
            }
          }
        }
      } catch (error) {
        console.error("SSE Stream error:", error);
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

  // View helpers
  const currentAgentEvent = streamEvents.length > 0 ? streamEvents[streamEvents.length - 1] : null;
  const activeAgentName = currentAgentEvent?.agent || status?.currentAgent;
  const isRunning = !isDone;

  const getAgentStatus = (agentId: string) => {
    if (!isRunning) return 'done';
    
    const agentIndex = AGENTS.findIndex(a => a.id === agentId);
    const currentIndex = AGENTS.findIndex(a => a.id === activeAgentName);
    
    if (agentId === activeAgentName) return 'active';
    if (currentIndex > -1 && agentIndex < currentIndex) return 'done';
    if (currentIndex === -1 && streamEvents.some(e => e.done)) return 'done';
    return 'waiting';
  };

  if (!id) return <div>Invalid ID</div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <Button 
        variant="ghost" 
        size="sm" 
        onClick={() => setLocation('/')}
        className="font-mono text-xs text-muted-foreground hover:text-foreground -ml-2"
      >
        <ChevronLeft className="w-4 h-4 mr-1" />
        BACK TO COMMAND CENTER
      </Button>

      {/* STATUS HEADER */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight mb-2">Analysis Execution #{id.toString().padStart(4, '0')}</h1>
          {analysis ? (
            <p className="text-muted-foreground max-w-2xl">{analysis.startupIdea}</p>
          ) : (
            <Skeleton className="h-4 w-[300px]" />
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          {isRunning ? (
            <Badge variant="outline" className="font-mono bg-primary/10 text-primary border-primary/20 flex gap-2 py-1 px-3">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
              PROCESSING
            </Badge>
          ) : status?.status === 'failed' ? (
            <Badge variant="destructive" className="font-mono">EXECUTION FAILED</Badge>
          ) : (
            <Badge variant="outline" className="font-mono bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
              EXECUTION COMPLETE
            </Badge>
          )}
        </div>
      </div>

      {/* LIVE PROGRESS VIEW */}
      {isRunning && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4">
          <Card className="bg-card/50 border-border lg:col-span-1">
            <CardHeader>
              <CardTitle className="font-mono text-sm tracking-wider uppercase flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-primary" />
                Agent Pipeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="relative">
                <div className="absolute left-[15px] top-4 bottom-4 w-px bg-border z-0" />
                <div className="space-y-6 relative z-10">
                  {AGENTS.map((agent, i) => {
                    const agentStatus = getAgentStatus(agent.id);
                    const Icon = agent.icon;
                    
                    return (
                      <div key={agent.id} className="flex gap-4">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 bg-background transition-all duration-500 ${
                          agentStatus === 'active' ? 'border-primary text-primary shadow-[0_0_15px_rgba(0,184,217,0.4)]' : 
                          agentStatus === 'done' ? 'border-emerald-500 text-emerald-500' : 
                          'border-muted text-muted-foreground'
                        }`}>
                          {agentStatus === 'done' ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 pt-1">
                          <div className={`font-mono text-sm font-bold ${
                            agentStatus === 'active' ? 'text-primary' : 
                            agentStatus === 'done' ? 'text-foreground' : 
                            'text-muted-foreground'
                          }`}>
                            {agent.id}
                          </div>
                          {agentStatus === 'active' && (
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

          <Card className="bg-card/50 border-border lg:col-span-2 flex flex-col h-[500px]">
            <CardHeader className="border-b border-border/50 bg-background/50">
              <CardTitle className="font-mono text-sm tracking-wider uppercase flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                Live Telemetry
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0 relative">
              <div 
                ref={scrollRef}
                className="absolute inset-0 overflow-y-auto p-4 space-y-2 font-mono text-xs"
              >
                {streamEvents.length === 0 && (
                  <div className="text-muted-foreground animate-pulse">Initializing neural pathways...</div>
                )}
                {streamEvents.map((evt, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="text-muted-foreground shrink-0 w-[60px]">
                      {(evt.progress / 100).toFixed(2)}
                    </span>
                    <span className="text-primary shrink-0 w-[180px] truncate">
                      [{evt.agent}]
                    </span>
                    <span className={`${evt.error ? 'text-destructive' : 'text-foreground/80'}`}>
                      {evt.error ? `ERROR: ${evt.error}` : evt.message}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* FINAL REPORT VIEW */}
      {isDone && analysis && (
        <div className="space-y-6 animate-in slide-in-from-bottom-8 duration-700">
          
          {/* Top Score Card */}
          <Card className="bg-card border-border overflow-hidden relative">
            <div className={`absolute top-0 left-0 w-1 h-full ${
              analysis.verdict === 'Go' ? 'bg-emerald-500' :
              analysis.verdict === 'No-Go' ? 'bg-red-500' :
              'bg-amber-500'
            }`} />
            <CardContent className="p-6 md:p-8 flex flex-col md:flex-row items-center gap-8">
              
              {/* Score Gauge */}
              <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/30" />
                  <circle 
                    cx="50" 
                    cy="50" 
                    r="45" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth="8" 
                    strokeDasharray={`${(analysis.investmentScore || 0) * 2.827} 282.7`}
                    className={`transition-all duration-1000 ease-out ${
                      (analysis.investmentScore || 0) >= 75 ? 'text-emerald-500' :
                      (analysis.investmentScore || 0) >= 50 ? 'text-amber-500' :
                      'text-red-500'
                    }`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold font-mono">{analysis.investmentScore}</span>
                </div>
              </div>

              <div className="flex-1 space-y-4">
                <div>
                  <h2 className="text-sm font-mono tracking-widest text-muted-foreground uppercase mb-1">Final Verdict</h2>
                  <div className="flex items-center gap-4">
                    <span className={`text-4xl font-bold tracking-tight uppercase ${
                      analysis.verdict === 'Go' ? 'text-emerald-500' :
                      analysis.verdict === 'No-Go' ? 'text-red-500' :
                      'text-amber-500'
                    }`}>
                      {analysis.verdict}
                    </span>
                  </div>
                </div>
                
                <div className="pt-4 border-t border-border/50">
                  <h3 className="text-sm font-mono tracking-widest text-muted-foreground uppercase mb-2">Funding Recommendation</h3>
                  <p className="text-foreground/90 font-medium">{analysis.fundingRecommendation}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Details Tabs */}
          <Tabs defaultValue="summary" className="w-full">
            <TabsList className="w-full flex justify-start h-auto p-1 bg-card/50 border border-border overflow-x-auto overflow-y-hidden">
              <TabsTrigger value="summary" className="font-mono text-xs uppercase tracking-wider py-2">Executive Summary</TabsTrigger>
              <TabsTrigger value="market" className="font-mono text-xs uppercase tracking-wider py-2">Market Research</TabsTrigger>
              <TabsTrigger value="competitor" className="font-mono text-xs uppercase tracking-wider py-2">Competitors</TabsTrigger>
              <TabsTrigger value="financial" className="font-mono text-xs uppercase tracking-wider py-2">Financials</TabsTrigger>
              <TabsTrigger value="risk" className="font-mono text-xs uppercase tracking-wider py-2">Risks</TabsTrigger>
            </TabsList>
            
            <div className="mt-6 bg-card/30 border border-border rounded-lg p-6 min-h-[400px]">
              <TabsContent value="summary" className="mt-0 outline-none">
                <div className="prose prose-invert max-w-none prose-headings:font-mono prose-headings:tracking-tight prose-a:text-primary">
                  {analysis.investorSummary?.split('\n').map((para, i) => (
                    <p key={i} className="mb-4 text-foreground/80 leading-relaxed">{para}</p>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="market" className="mt-0 outline-none">
                <div className="prose prose-invert max-w-none prose-headings:font-mono prose-headings:tracking-tight">
                  {analysis.marketResearch?.split('\n').map((para, i) => (
                    <p key={i} className="mb-4 text-foreground/80 leading-relaxed">{para}</p>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="competitor" className="mt-0 outline-none">
                <div className="prose prose-invert max-w-none prose-headings:font-mono prose-headings:tracking-tight">
                  {analysis.competitorAnalysis?.split('\n').map((para, i) => (
                    <p key={i} className="mb-4 text-foreground/80 leading-relaxed">{para}</p>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="financial" className="mt-0 outline-none">
                <div className="prose prose-invert max-w-none prose-headings:font-mono prose-headings:tracking-tight">
                  {analysis.financialProjections?.split('\n').map((para, i) => (
                    <p key={i} className="mb-4 text-foreground/80 leading-relaxed">{para}</p>
                  ))}
                </div>
              </TabsContent>
              <TabsContent value="risk" className="mt-0 outline-none">
                <div className="prose prose-invert max-w-none prose-headings:font-mono prose-headings:tracking-tight">
                  {analysis.riskAnalysis?.split('\n').map((para, i) => (
                    <p key={i} className="mb-4 text-foreground/80 leading-relaxed">{para}</p>
                  ))}
                </div>
              </TabsContent>
            </div>
          </Tabs>

        </div>
      )}
    </div>
  );
}

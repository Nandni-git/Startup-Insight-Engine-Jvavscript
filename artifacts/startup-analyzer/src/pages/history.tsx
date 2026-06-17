import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useListAnalyses, 
  useGetAnalysisStats,
  useDeleteAnalysis,
  getListAnalysesQueryKey,
  getGetAnalysisStatsQueryKey
} from "@workspace/api-client-react";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Target, Activity, CheckCircle2, XCircle, AlertTriangle, Trash2, ArrowRight } from "lucide-react";

export default function HistoryPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const { data: analyses, isLoading: loadingAnalyses } = useListAnalyses({
    query: { queryKey: getListAnalysesQueryKey() }
  });
  
  const { data: stats, isLoading: loadingStats } = useGetAnalysisStats({
    query: { queryKey: getGetAnalysisStatsQueryKey() }
  });

  const deleteAnalysis = useDeleteAnalysis({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAnalysesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAnalysisStatsQueryKey() });
      }
    }
  });

  const getScoreColor = (score?: number | null) => {
    if (score === null || score === undefined) return "text-muted-foreground";
    if (score >= 75) return "text-emerald-500";
    if (score >= 50) return "text-amber-500";
    return "text-red-500";
  };

  const getVerdictBadge = (verdict?: string | null) => {
    if (!verdict) return null;
    if (verdict === 'Go') return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 font-mono text-[10px]" variant="outline">GO</Badge>;
    if (verdict === 'No-Go') return <Badge className="bg-red-500/10 text-red-500 border-red-500/20 font-mono text-[10px]" variant="outline">NO-GO</Badge>;
    return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 font-mono text-[10px]" variant="outline">MAYBE</Badge>;
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="space-y-2">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">System History</h1>
        <p className="text-muted-foreground text-lg">Comprehensive log of all agent executions and investment verdicts.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-xs font-mono tracking-wider text-muted-foreground uppercase">Total Executions</p>
              <Target className="h-4 w-4 text-primary" />
            </div>
            {loadingStats ? <Skeleton className="h-8 w-16 mt-2" /> : (
              <div className="text-3xl font-bold font-mono">{stats?.total || 0}</div>
            )}
          </CardContent>
        </Card>
        
        <Card className="bg-card/50 border-border">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-xs font-mono tracking-wider text-muted-foreground uppercase">Avg Score</p>
              <Activity className="h-4 w-4 text-primary" />
            </div>
            {loadingStats ? <Skeleton className="h-8 w-16 mt-2" /> : (
              <div className={`text-3xl font-bold font-mono ${getScoreColor(stats?.averageScore)}`}>
                {stats?.averageScore ? stats.averageScore.toFixed(1) : '--'}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border md:col-span-2">
          <CardContent className="p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <p className="text-xs font-mono tracking-wider text-muted-foreground uppercase">Verdict Distribution</p>
            </div>
            {loadingStats ? <Skeleton className="h-8 w-full mt-2" /> : (
              <div className="flex items-center gap-6 mt-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  <span className="text-2xl font-bold font-mono text-emerald-500">{stats?.verdictCounts?.go || 0}</span>
                </div>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  <span className="text-2xl font-bold font-mono text-amber-500">{stats?.verdictCounts?.maybe || 0}</span>
                </div>
                <div className="flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-red-500" />
                  <span className="text-2xl font-bold font-mono text-red-500">{stats?.verdictCounts?.noGo || 0}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 border-border">
        <CardHeader>
          <CardTitle className="font-mono text-sm tracking-wider uppercase">Execution Log</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="font-mono text-xs">DATE</TableHead>
                <TableHead className="font-mono text-xs w-[40%]">VENTURE</TableHead>
                <TableHead className="font-mono text-xs">STATUS</TableHead>
                <TableHead className="font-mono text-xs">SCORE</TableHead>
                <TableHead className="font-mono text-xs">VERDICT</TableHead>
                <TableHead className="text-right font-mono text-xs">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingAnalyses ? (
                [1,2,3,4,5].map(i => (
                  <TableRow key={i} className="border-border">
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-full max-w-[300px]" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-8" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : analyses?.length === 0 ? (
                <TableRow className="border-border hover:bg-transparent">
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground font-mono text-sm">
                    NO EXECUTIONS FOUND
                  </TableCell>
                </TableRow>
              ) : (
                analyses?.map((analysis) => (
                  <TableRow 
                    key={analysis.id} 
                    className="border-border hover:bg-muted/30 cursor-pointer transition-colors group"
                    onClick={() => setLocation(`/analysis/${analysis.id}`)}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {format(new Date(analysis.createdAt), "yyyy-MM-dd HH:mm")}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium line-clamp-1">{analysis.startupIdea}</div>
                      <div className="text-xs text-muted-foreground mt-1 flex gap-2">
                        {analysis.industry && <span>{analysis.industry}</span>}
                        {analysis.industry && analysis.targetMarket && <span>&middot;</span>}
                        {analysis.targetMarket && <span>{analysis.targetMarket}</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={analysis.status === 'completed' ? 'default' : analysis.status === 'failed' ? 'destructive' : 'secondary'} className="font-mono text-[10px]">
                        {analysis.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className={`font-mono font-bold ${getScoreColor(analysis.investmentScore)}`}>
                        {analysis.investmentScore ?? '--'}
                      </span>
                    </TableCell>
                    <TableCell>
                      {getVerdictBadge(analysis.verdict) || '--'}
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => setLocation(`/analysis/${analysis.id}`)}
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="border-destructive/20">
                            <AlertDialogHeader>
                              <AlertDialogTitle>Purge record?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will permanently delete this analysis execution from the database. This action cannot be reversed.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="font-mono text-sm">CANCEL</AlertDialogCancel>
                              <AlertDialogAction 
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90 font-mono text-sm"
                                onClick={() => deleteAnalysis.mutate({ id: analysis.id })}
                              >
                                PURGE
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

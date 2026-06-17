import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useCreateAnalysis, 
  useListAnalyses, 
  getListAnalysesQueryKey 
} from "@workspace/api-client-react";

import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Play, TrendingUp, AlertCircle, ArrowRight } from "lucide-react";

const formSchema = z.object({
  startupIdea: z.string().min(10, "Idea must be at least 10 characters long").max(1000),
  industry: z.string().optional(),
  targetMarket: z.string().optional(),
});

export default function Home() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  const { data: analyses, isLoading } = useListAnalyses({
    query: {
      queryKey: getListAnalysesQueryKey()
    }
  });

  const createAnalysis = useCreateAnalysis({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListAnalysesQueryKey() });
        // Start SSE run implicitly via page component
        setLocation(`/analysis/${data.id}`);
      }
    }
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      startupIdea: "",
      industry: "",
      targetMarket: "",
    },
  });

  function onSubmit(values: z.infer<typeof formSchema>) {
    createAnalysis.mutate({
      data: {
        startupIdea: values.startupIdea,
        industry: values.industry || null,
        targetMarket: values.targetMarket || null,
      }
    });
  }

  const recentAnalyses = analyses?.slice(0, 3) || [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="space-y-2">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Initiate Analysis</h1>
        <p className="text-muted-foreground text-lg">Deploy the multi-agent system to evaluate a new venture.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Card className="border-border bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Play className="w-5 h-5 text-primary" />
                Venture Parameters
              </CardTitle>
              <CardDescription>Input the core parameters of the startup idea for evaluation.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="startupIdea"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground">Core Thesis (Required)</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="e.g., A B2B SaaS platform that uses AI to optimize supply chain logistics for mid-market manufacturers..." 
                            className="min-h-[120px] font-mono text-sm resize-none bg-background/50" 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="industry"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground">Industry (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., Supply Chain, Fintech" className="bg-background/50 font-mono text-sm" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="targetMarket"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground">Target Market (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., Mid-market US manufacturers" className="bg-background/50 font-mono text-sm" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <Button 
                    type="submit" 
                    className="w-full font-mono font-bold tracking-wide" 
                    size="lg"
                    disabled={createAnalysis.isPending}
                  >
                    {createAnalysis.isPending ? "INITIALIZING AGENTS..." : "EXECUTE ANALYSIS"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-sm tracking-wider text-muted-foreground uppercase">Recent Executions</h3>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1,2,3].map(i => (
                <Card key={i} className="bg-card/30 border-border/50">
                  <CardContent className="p-4 space-y-3">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <div className="flex justify-between items-center pt-2">
                      <Skeleton className="h-6 w-16" />
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : recentAnalyses.length === 0 ? (
            <Card className="bg-card/30 border-border/50 border-dashed">
              <CardContent className="p-8 text-center flex flex-col items-center text-muted-foreground">
                <AlertCircle className="w-8 h-8 mb-3 opacity-50" />
                <p className="text-sm">No prior executions found.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {recentAnalyses.map(analysis => (
                <Card 
                  key={analysis.id} 
                  className="bg-card/30 border-border/50 hover:bg-card/50 hover:border-primary/50 transition-all cursor-pointer group"
                  onClick={() => setLocation(`/analysis/${analysis.id}`)}
                >
                  <CardContent className="p-4">
                    <p className="text-sm font-medium line-clamp-2 mb-3 text-foreground/90 group-hover:text-foreground">
                      {analysis.startupIdea}
                    </p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {analysis.status === 'completed' && analysis.investmentScore !== null && analysis.investmentScore !== undefined ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-lg font-bold" style={{ 
                              color: analysis.investmentScore >= 75 ? 'hsl(150 100% 40%)' : 
                                     analysis.investmentScore >= 50 ? 'hsl(45 93% 47%)' : 
                                     'hsl(0 62.8% 30.6%)' 
                            }}>
                              {analysis.investmentScore}
                            </span>
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">SCORE</span>
                          </div>
                        ) : (
                          <Badge variant={analysis.status === 'failed' ? 'destructive' : 'outline'} className="font-mono text-[10px]">
                            {analysis.status}
                          </Badge>
                        )}
                      </div>
                      
                      {analysis.verdict && (
                        <Badge className={`font-mono text-[10px] ${
                          analysis.verdict === 'Go' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 
                          analysis.verdict === 'No-Go' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 
                          'bg-amber-500/10 text-amber-500 border-amber-500/20'
                        }`} variant="outline">
                          {analysis.verdict}
                        </Badge>
                      )}
                      
                      {!analysis.verdict && (
                        <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity -translate-x-2 group-hover:translate-x-0" />
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

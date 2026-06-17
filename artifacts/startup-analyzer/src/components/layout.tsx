import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Activity, History, LayoutDashboard } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  // Force dark mode
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <div className="flex min-h-screen bg-background text-foreground font-sans">
      <aside className="w-64 border-r border-border bg-card flex flex-col hidden md:flex">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <Activity className="w-5 h-5" />
            <span className="font-bold font-mono tracking-tight text-lg">NEXUS_</span>
          </div>
        </div>
        
        <nav className="flex-1 py-6 px-4 space-y-2">
          <Link href="/">
            <div className={`flex items-center gap-3 px-3 py-2.5 rounded-md cursor-pointer transition-colors ${
              location === "/" ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}>
              <LayoutDashboard className="w-4 h-4" />
              <span className="text-sm">New Analysis</span>
            </div>
          </Link>
          <Link href="/history">
            <div className={`flex items-center gap-3 px-3 py-2.5 rounded-md cursor-pointer transition-colors ${
              location === "/history" ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}>
              <History className="w-4 h-4" />
              <span className="text-sm">History Log</span>
            </div>
          </Link>
        </nav>
        
        <div className="p-4 border-t border-border">
          <div className="text-xs text-muted-foreground font-mono">v1.0.4 // ONLINE</div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-h-[100dvh] overflow-hidden">
        <div className="h-16 border-b border-border bg-card/50 backdrop-blur md:hidden flex items-center px-4">
          <div className="flex items-center gap-2 text-primary">
            <Activity className="w-5 h-5" />
            <span className="font-bold font-mono tracking-tight">NEXUS_</span>
          </div>
          <div className="ml-auto flex gap-4">
            <Link href="/"><div className={`text-sm ${location === "/" ? "text-primary" : "text-muted-foreground"}`}>New</div></Link>
            <Link href="/history"><div className={`text-sm ${location === "/history" ? "text-primary" : "text-muted-foreground"}`}>History</div></Link>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4 md:p-8">
          <div className="max-w-6xl mx-auto w-full">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { useWebSocket } from "@/hooks/use-websocket";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Register from "@/pages/register";
import Dashboard from "@/pages/dashboard";
import AdminDashboard from "@/pages/admin-dashboard";

function AuthenticatedRoute({
  component: Component,
  adminOnly = false,
  ...props
}: any) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (adminOnly && !isAdmin) {
    return <Redirect to="/dashboard" />;
  }

  return <Component {...props} />;
}

function AppRouter() {
  const { isAuthenticated, isAdmin } = useAuth();
  useWebSocket(); // Move WebSocket hook inside the QueryClientProvider

  return (
    <Switch>
      <Route path="/login">
        {isAuthenticated ? (
          <Redirect to={isAdmin ? "/admin" : "/dashboard"} />
        ) : (
          <Login />
        )}
      </Route>

      <Route path="/register">
        {isAuthenticated ? (
          <Redirect to={isAdmin ? "/admin" : "/dashboard"} />
        ) : (
          <Register />
        )}
      </Route>

      <Route path="/dashboard">
        <AuthenticatedRoute component={Dashboard} />
      </Route>

      <Route path="/admin">
        <AuthenticatedRoute component={AdminDashboard} adminOnly={true} />
      </Route>

      <Route path="/">
        {isAuthenticated ? (
          <Redirect to={isAdmin ? "/admin" : "/dashboard"} />
        ) : (
          <Redirect to="/login" />
        )}
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen bg-background text-foreground">
          <Toaster />
          <AppRouter />

          {/* Legal Disclaimer */}
          <div className="fixed bottom-0 left-0 right-0 bg-muted/90 backdrop-blur-sm border-t border-border p-3 text-center z-10">
            <p className="text-xs text-muted-foreground">
              <i className="fas fa-info-circle mr-1"></i>
              Denme dinero. Nico
            </p>
          </div>
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

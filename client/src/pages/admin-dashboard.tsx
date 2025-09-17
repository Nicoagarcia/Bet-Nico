import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminSidebar } from "@/components/admin-sidebar";
import { TopHeader } from "@/components/top-header";
import { MarketCard } from "@/components/market-card";
import { CreateMarketModal } from "@/components/create-market-modal";
import { ManageChipsModal } from "@/components/manage-chips-modal";
import { ResolveMarketModal } from "@/components/resolve-market-modal";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, XCircle, Clock, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Market, User } from "@shared/schema";

export default function AdminDashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isChipsModalOpen, setIsChipsModalOpen] = useState(false);
  const [selectedMarketForResolve, setSelectedMarketForResolve] = useState<
    string | null
  >(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: markets = [], isLoading: marketsLoading } = useQuery<Market[]>({
    queryKey: ["/api/markets"],
  });

  const { data: pendingUsers = [] } = useQuery<User[]>({
    queryKey: ["/api/admin/pending-users"],
  });

  const approveMutation = useMutation({
    mutationFn: async ({
      userId,
      approved,
    }: {
      userId: string;
      approved: boolean;
    }) => {
      return apiRequest("POST", "/api/admin/approve-user", {
        userId,
        approved,
      });
    },
    onSuccess: (_, { approved }) => {
      toast({
        title: approved ? "Usuario aprobado" : "Usuario rechazado",
        description: approved
          ? "El usuario ahora puede acceder a la plataforma."
          : "El usuario no podrá acceder a la plataforma.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/pending-users"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo procesar la aprobación del usuario.",
        variant: "destructive",
      });
    },
  });

  const handleCreateMarket = () => {
    setIsCreateModalOpen(true);
    setIsSidebarOpen(false);
  };

  const handleManageChips = () => {
    setIsChipsModalOpen(true);
    setIsSidebarOpen(false);
  };

  const handleResolveMarket = (marketId: string) => {
    setSelectedMarketForResolve(marketId);
  };

  const selectedMarket =
    markets.find((m) => m.id === selectedMarketForResolve) || null;

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Acceso Denegado</h1>
          <p className="text-muted-foreground">
            No tienes permisos para acceder a esta página.
          </p>
        </div>
      </div>
    );
  }

  if (marketsLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">
            Cargando panel administrativo...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background pb-16">
      {/* Admin Sidebar */}
      <AdminSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onCreateMarket={handleCreateMarket}
        onManageChips={handleManageChips}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:ml-0">
        <TopHeader
          title="Panel de Administración"
          onMenuClick={() => setIsSidebarOpen(true)}
          showMenuButton={true}
        />

        <main className="flex-1 p-6">
          {/* Admin Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-card p-6 rounded-xl border border-border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Mercados Activos
                  </p>
                  <p
                    className="text-2xl font-bold"
                    data-testid="stat-active-markets"
                  >
                    {markets.filter((m) => m.isActive && !m.isResolved).length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-primary/20 rounded-lg flex items-center justify-center">
                  <i className="fas fa-store text-primary"></i>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Mercados Resueltos
                  </p>
                  <p
                    className="text-2xl font-bold"
                    data-testid="stat-resolved-markets"
                  >
                    {markets.filter((m) => m.isResolved).length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-accent/20 rounded-lg flex items-center justify-center">
                  <i className="fas fa-check-circle text-accent"></i>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Total en Juego
                  </p>
                  <p
                    className="text-2xl font-bold"
                    data-testid="stat-total-pool"
                  >
                    {markets
                      .reduce((sum, m) => sum + m.totalPool, 0)
                      .toLocaleString("es-ES")}
                  </p>
                </div>
                <div className="w-10 h-10 bg-yellow-500/20 rounded-lg flex items-center justify-center">
                  <i className="fas fa-coins text-yellow-500"></i>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">
                    Usuarios Pendientes
                  </p>
                  <p
                    className="text-2xl font-bold"
                    data-testid="stat-pending-users"
                  >
                    {pendingUsers.length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-orange-500/20 rounded-lg flex items-center justify-center">
                  <Users className="h-5 w-5 text-orange-500" />
                </div>
              </div>
            </div>
          </div>

          {/* User Approval Management */}
          {pendingUsers.length > 0 && (
            <div className="space-y-6 mb-8">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">
                  Usuarios Pendientes de Aprobación
                </h2>
                <Badge
                  variant="outline"
                  className="bg-orange-50 text-orange-700 border-orange-200"
                >
                  {pendingUsers.length} pendiente
                  {pendingUsers.length !== 1 ? "s" : ""}
                </Badge>
              </div>

              <div className="grid gap-4">
                {pendingUsers.map((pendingUser) => (
                  <Card key={pendingUser.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-lg">
                            {pendingUser.username}
                          </CardTitle>
                          <CardDescription>
                            Registrado el{" "}
                            {new Date(pendingUser.createdAt).toLocaleDateString(
                              "es-ES",
                              {
                                year: "numeric",
                                month: "long",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </CardDescription>
                        </div>
                        <Badge
                          variant="secondary"
                          className="bg-orange-50 text-orange-700"
                        >
                          <Clock className="h-3 w-3 mr-1" />
                          Pendiente
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex space-x-3">
                        <Button
                          onClick={() =>
                            approveMutation.mutate({
                              userId: pendingUser.id,
                              approved: true,
                            })
                          }
                          disabled={approveMutation.isPending}
                          className="bg-green-600 hover:bg-green-700 text-white"
                          data-testid={`button-approve-${pendingUser.id}`}
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Aprobar
                        </Button>
                        <Button
                          onClick={() =>
                            approveMutation.mutate({
                              userId: pendingUser.id,
                              approved: false,
                            })
                          }
                          disabled={approveMutation.isPending}
                          variant="destructive"
                          data-testid={`button-reject-${pendingUser.id}`}
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Rechazar
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Markets Management */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Gestión de Mercados</h2>
              <div className="flex space-x-3">
                <button
                  onClick={handleManageChips}
                  className="bg-accent hover:bg-accent/90 text-accent-foreground px-4 py-2 rounded-lg font-medium transition-colors"
                  data-testid="button-manage-chips-header"
                >
                  <i className="fas fa-coins mr-2"></i>
                  Gestionar Nicoins
                </button>
                <button
                  onClick={handleCreateMarket}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded-lg font-medium transition-colors"
                  data-testid="button-create-market-header"
                >
                  <i className="fas fa-plus mr-2"></i>
                  Crear Mercado
                </button>
              </div>
            </div>

            {markets.length === 0 ? (
              <div className="text-center py-12 bg-card rounded-xl border border-border">
                <i className="fas fa-store text-4xl text-muted-foreground mb-4"></i>
                <h3 className="text-lg font-semibold mb-2">
                  No hay mercados creados
                </h3>
                <p className="text-muted-foreground mb-4">
                  Comienza creando tu primer mercado de apuestas.
                </p>
                <button
                  onClick={handleCreateMarket}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-lg font-medium transition-colors"
                >
                  Crear Primer Mercado
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {markets.map((market) => (
                  <MarketCard
                    key={market.id}
                    market={market}
                    onBetClick={() => {}} // Admin doesn't bet
                    onResolveClick={handleResolveMarket}
                    isAdmin={true}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Modals */}
      <CreateMarketModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <ManageChipsModal
        isOpen={isChipsModalOpen}
        onClose={() => setIsChipsModalOpen(false)}
      />

      <ResolveMarketModal
        market={selectedMarket}
        isOpen={!!selectedMarketForResolve}
        onClose={() => setSelectedMarketForResolve(null)}
      />

      {/* Sidebar Overlay for Mobile */}
      {isSidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/50 backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
}

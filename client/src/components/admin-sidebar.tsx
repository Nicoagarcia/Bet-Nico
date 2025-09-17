import { useState } from "react";
import {
  BarChart3,
  Calendar,
  Store,
  Coins,
  Users,
  History,
  Plus,
  Gift,
  Dice1,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { BettingCalculator } from "@/lib/betting";

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateMarket: () => void;
  onManageChips: () => void;
}

interface TreasuryData {
  balance: number;
  totalIssued: number;
  totalReclaimed: number;
}

export function AdminSidebar({
  isOpen,
  onClose,
  onCreateMarket,
  onManageChips,
}: AdminSidebarProps) {
  const { user } = useAuth();
  const [quickChipsAmount, setQuickChipsAmount] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");

  const { data: treasury } = useQuery<TreasuryData>({
    queryKey: ["/api/treasury"],
    enabled: user?.role === "admin",
  });

  const { data: users = [] } = useQuery<any[]>({
    queryKey: ["/api/users"],
    enabled: user?.role === "admin",
  });

  const { data: rankings = [] } = useQuery<any[]>({
    queryKey: ["/api/rankings"],
    enabled: user?.role === "admin",
  });

  const activeUsers = rankings.filter((u) => u.weeklyWinnings !== 0).length;

  if (user?.role !== "admin") {
    return null;
  }

  return (
    <div
      className={`admin-sidebar fixed lg:relative z-40 w-80 h-screen bg-card border-r border-border overflow-y-auto transition-transform duration-300 ${
        isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      }`}
    >
      <div className="p-6">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
              <Dice1 className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Nicoins</h1>
              <p className="text-sm text-muted-foreground">Panel Admin</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="lg:hidden p-2"
            data-testid="button-close-sidebar"
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </Button>
        </div>

        {/* Admin Stats */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-muted p-4 rounded-lg">
            <div
              className="text-2xl font-bold text-accent"
              data-testid="text-treasury-balance"
            >
              {treasury ? BettingCalculator.formatChips(treasury.balance) : "0"}
            </div>
            <div className="text-sm text-muted-foreground">
              Nicoins en Tesorería
            </div>
          </div>
          <div className="bg-muted p-4 rounded-lg">
            <div
              className="text-2xl font-bold text-primary"
              data-testid="text-active-users"
            >
              {activeUsers}
            </div>
            <div className="text-sm text-muted-foreground">
              Usuarios Activos
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-2">
          <Button
            variant="ghost"
            className="w-full justify-start bg-primary/20 text-primary hover:bg-primary/30"
            data-testid="link-dashboard"
          >
            <BarChart3 className="h-4 w-4 mr-3" />
            <span className="font-medium">Dashboard</span>
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onCreateMarket}
            data-testid="button-create-event"
          >
            <Calendar className="h-4 w-4 mr-3" />
            <span className="font-medium">Crear Evento</span>
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:bg-muted hover:text-foreground"
            data-testid="link-markets"
          >
            <Store className="h-4 w-4 mr-3" />
            <span className="font-medium">Mercados</span>
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onManageChips}
            data-testid="button-manage-chips"
          >
            <Coins className="h-4 w-4 mr-3" />
            <span className="font-medium">Gestionar Nicoins</span>
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:bg-muted hover:text-foreground"
            data-testid="link-users"
          >
            <Users className="h-4 w-4 mr-3" />
            <span className="font-medium">Usuarios</span>
          </Button>

          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground hover:bg-muted hover:text-foreground"
            data-testid="link-audit"
          >
            <History className="h-4 w-4 mr-3" />
            <span className="font-medium">Auditoría</span>
          </Button>
        </nav>

        {/* Quick Actions */}
        <div className="mt-8 space-y-3">
          <Button
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
            onClick={onCreateMarket}
            data-testid="button-new-market"
          >
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Mercado
          </Button>
          <Button
            className="w-full bg-accent hover:bg-accent/90 text-accent-foreground"
            onClick={onManageChips}
            data-testid="button-assign-chips"
          >
            <Gift className="h-4 w-4 mr-2" />
            Asignar Nicoins
          </Button>
        </div>

        {/* User Balance Management */}
        <div className="mt-8 p-4 bg-muted rounded-lg">
          <h3 className="font-semibold mb-3">Gestión Rápida</h3>
          <div className="space-y-3">
            {users.slice(0, 3).map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between text-sm"
              >
                <span data-testid={`text-user-name-${user.id}`}>
                  {user.username}
                </span>
                <span
                  className="text-accent font-medium"
                  data-testid={`text-user-balance-${user.id}`}
                >
                  {BettingCalculator.formatChips(user.balance)}
                </span>
              </div>
            ))}
            <div className="flex space-x-2 mt-4">
              <Input
                type="number"
                placeholder="Monto"
                value={quickChipsAmount}
                onChange={(e) => setQuickChipsAmount(e.target.value)}
                className="flex-1 bg-background"
                data-testid="input-quick-chips"
              />
              <Button
                size="sm"
                className="bg-primary text-primary-foreground px-3"
                data-testid="button-quick-add-chips"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

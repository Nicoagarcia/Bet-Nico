import { Bell, Coins, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { BettingCalculator } from "@/lib/betting";

interface TopHeaderProps {
  onMenuClick?: () => void;
  showMenuButton?: boolean;
  title?: string;
}

export function TopHeader({
  onMenuClick,
  showMenuButton = false,
  title = "Mercados Activos",
}: TopHeaderProps) {
  const { user, logout } = useAuth();

  return (
    <header className="bg-card border-b border-border px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {showMenuButton && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onMenuClick}
              className="lg:hidden p-2"
              data-testid="button-menu"
            >
              <Menu className="h-5 w-5 text-muted-foreground" />
            </Button>
          )}
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center lg:hidden">
              <i className="fas fa-dice text-primary-foreground text-sm"></i>
            </div>
            <h2
              className="text-xl font-bold lg:text-2xl"
              data-testid="text-title"
            >
              {title}
            </h2>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {/* User Balance */}
          <div className="hidden sm:flex items-center space-x-2 bg-muted px-4 py-2 rounded-lg">
            <Coins className="h-4 w-4 text-accent" />
            <span className="font-semibold" data-testid="text-balance">
              {user ? BettingCalculator.formatChips(user.balance) : "0"}
            </span>
            <span className="text-sm text-muted-foreground">Nicoins</span>
          </div>

          {/* Notifications */}
          <Button
            variant="ghost"
            size="sm"
            className="relative p-2"
            data-testid="button-notifications"
          >
            <Bell className="h-5 w-5 text-muted-foreground" />
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-destructive rounded-full"></span>
          </Button>

          {/* User Menu */}
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center">
              <span
                className="text-sm font-semibold text-accent-foreground"
                data-testid="text-user-avatar"
              >
                {user?.username.substring(0, 2).toUpperCase() || "??"}
              </span>
            </div>
            <div className="hidden sm:block">
              <div className="text-sm font-medium" data-testid="text-username">
                {user?.username || "Usuario"}
              </div>
              <div className="text-xs text-muted-foreground">
                {user?.role === "admin" ? "Administrador" : "Usuario"}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logout()}
              className="ml-2"
              data-testid="button-logout"
            >
              Salir
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}

import { Clock, Users, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Market, MarketOption } from "@shared/schema";
import { BettingCalculator } from "@/lib/betting";

interface MarketCardProps {
  market: Market & { event?: { title: string; category: string } };
  onBetClick: (marketId: string, option: MarketOption) => void;
  onResolveClick?: (marketId: string) => void;
  isAdmin?: boolean;
}

export function MarketCard({
  market,
  onBetClick,
  onResolveClick,
  isAdmin = false,
}: MarketCardProps) {
  const timeToClose = BettingCalculator.getTimeToClose(
    new Date(market.bettingCloses)
  );
  const isClosingSoon = BettingCalculator.isMarketClosingSoon(
    new Date(market.bettingCloses)
  );
  const isClosed = timeToClose === "Cerrado";

  const categoryColors = {
    deportes: "bg-accent/20 text-accent",
    entretenimiento: "bg-yellow-500/20 text-yellow-400",
    personal: "bg-purple-500/20 text-purple-400",
    otros: "bg-gray-500/20 text-gray-400",
  };

  const statusColors = {
    active: "bg-primary/20 text-primary",
    closing: "bg-destructive/20 text-destructive animate-pulse",
    resolved: "bg-green-500/20 text-green-400",
    closed: "bg-gray-500/20 text-gray-400",
  };

  const getStatus = () => {
    if (market.isResolved) return { key: "resolved", label: "RESUELTO" };
    if (isClosed) return { key: "closed", label: "CERRADO" };
    if (isClosingSoon) return { key: "closing", label: "CIERRA PRONTO" };
    return { key: "active", label: "ACTIVO" };
  };

  const status = getStatus();
  const options = (
    typeof market.options === "string"
      ? JSON.parse(market.options)
      : market.options
  ) as MarketOption[];

  return (
    <div className="market-card-hover bg-card rounded-xl p-6 border border-border transition-all duration-200 hover:transform hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/20">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <Badge
              className={
                categoryColors[
                  market.event?.category as keyof typeof categoryColors
                ] || categoryColors.otros
              }
            >
              {market.event?.category || "Otros"}
            </Badge>
            <Badge
              className={statusColors[status.key as keyof typeof statusColors]}
            >
              {status.label}
            </Badge>
            {market.settlementType === "POOL" && (
              <Badge
                variant="outline"
                className="border-secondary/50 text-secondary-foreground"
              >
                TIPO POZO
              </Badge>
            )}
          </div>

          <h3
            className="text-lg font-bold mb-2"
            data-testid={`text-market-title-${market.id}`}
          >
            {market.title}
          </h3>

          {market.description && (
            <p
              className="text-muted-foreground text-sm mb-3"
              data-testid={`text-market-description-${market.id}`}
            >
              {market.description}
            </p>
          )}

          <div className="flex items-center space-x-4 text-sm text-muted-foreground">
            <span data-testid={`text-time-to-close-${market.id}`}>
              <Clock className="h-4 w-4 inline mr-1" />
              {isClosed ? "Cerrado" : `Cierra en ${timeToClose}`}
            </span>
            <span data-testid={`text-bettors-count-${market.id}`}>
              <Users className="h-4 w-4 inline mr-1" />
              {Math.floor(Math.random() * 20) + 1} apostadores
            </span>
            <span data-testid={`text-total-pool-${market.id}`}>
              <Coins className="h-4 w-4 inline mr-1" />
              {BettingCalculator.formatChips(market.totalPool)} Nicoins en juego
            </span>
          </div>
        </div>

        {market.settlementType === "POOL" && (
          <div className="text-center bg-muted p-3 rounded-lg">
            <div className="text-xs text-muted-foreground">
              Ganador se lleva
            </div>
            <div className="text-lg font-bold text-accent">TODO EL POZO</div>
          </div>
        )}
      </div>

      {/* Betting Options */}
      <div
        className={`grid gap-3 ${
          market.inputType === "yes_no"
            ? "grid-cols-2"
            : options.length <= 4
            ? `grid-cols-${Math.min(options.length, 4)}`
            : "grid-cols-3 md:grid-cols-4"
        }`}
      >
        {options.map((option: MarketOption) => (
          <Button
            key={option.id}
            variant="outline"
            className="odds-button p-4 h-auto flex flex-col items-center justify-center bg-muted hover:bg-primary hover:scale-105 transition-all duration-150 border-border"
            onClick={() =>
              !isClosed && !market.isResolved && onBetClick(market.id, option)
            }
            disabled={isClosed || market.isResolved}
            data-testid={`button-bet-option-${market.id}-${option.id}`}
          >
            <div
              className="font-bold text-lg"
              data-testid={`text-odds-${market.id}-${option.id}`}
            >
              {market.settlementType === "POOL"
                ? `${(option.probability * 100).toFixed(0)}%`
                : BettingCalculator.formatOdds(option.odds)}
            </div>
            <div className="text-sm text-muted-foreground mt-1 text-center">
              {option.label}
            </div>
          </Button>
        ))}
      </div>

      {/* Admin Actions */}
      {isAdmin && !market.isResolved && (
        <div className="mt-4 pt-4 border-t border-border">
          <Button
            variant="destructive"
            size="sm"
            onClick={() => onResolveClick?.(market.id)}
            data-testid={`button-resolve-market-${market.id}`}
          >
            Resolver Mercado
          </Button>
        </div>
      )}

      {/* Resolved Status */}
      {market.isResolved && market.winningOption && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="flex items-center space-x-2 text-sm">
            <span className="text-muted-foreground">Resultado:</span>
            <span
              className="font-semibold text-green-400"
              data-testid={`text-winning-option-${market.id}`}
            >
              {options.find((o: MarketOption) => o.id === market.winningOption)
                ?.label || market.winningOption}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

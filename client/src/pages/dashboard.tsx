import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TopHeader } from "@/components/top-header";
import { MarketCard } from "@/components/market-card";
import { BetSlip } from "@/components/bet-slip";
import { useAuth } from "@/hooks/use-auth";
import { BettingCalculator } from "@/lib/betting";
import type { Market, MarketOption } from "@shared/schema";

interface RankingUser {
  id: string;
  username: string;
  balance: number;
  weeklyWinnings: number;
}

export default function Dashboard() {
  const [selectedCategory, setSelectedCategory] = useState("todos");
  const [isBetSlipOpen, setIsBetSlipOpen] = useState(false);
  const { user } = useAuth();

  const { data: markets = [], isLoading: marketsLoading } = useQuery<Market[]>({
    queryKey: ["/api/markets"],
  });

  const { data: rankings = [] } = useQuery<RankingUser[]>({
    queryKey: ["/api/rankings"],
  });

  // For now, all markets are in "todos" category since we don't have events properly linked
  const categories = [
    { id: "todos", label: "Todos", count: markets.length },
    { id: "deportes", label: "Deportes", count: 0 },
    { id: "entretenimiento", label: "Entretenimiento", count: 0 },
    { id: "personal", label: "Personales", count: 0 },
  ];

  const filteredMarkets = markets; // Show all markets for now

  const handleBetClick = (marketId: string, option: MarketOption) => {
    const market = markets.find((m) => m.id === marketId);
    if (!market) return;

    // Dispatch custom event to add bet to slip
    const event = new CustomEvent("addToBetSlip", {
      detail: {
        marketId,
        marketTitle: market.title,
        option,
      },
    });
    window.dispatchEvent(event);
    setIsBetSlipOpen(true);
  };

  const getRankPosition = (userId: string) => {
    const position = rankings.findIndex((r) => r.id === userId) + 1;
    return position || rankings.length + 1;
  };

  if (marketsLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando mercados...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background pb-16">
      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <TopHeader
          title="Mercados Activos"
          onMenuClick={() => {}}
          showMenuButton={false}
        />

        <main className="flex-1 flex">
          {/* Markets List */}
          <div className="flex-1 p-6">
            {/* Filter Tabs */}
            <div className="flex space-x-2 mb-6 overflow-x-auto">
              {categories.map((category) => (
                <Button
                  key={category.id}
                  variant={
                    selectedCategory === category.id ? "default" : "outline"
                  }
                  className="whitespace-nowrap"
                  onClick={() => setSelectedCategory(category.id)}
                  data-testid={`button-filter-${category.id}`}
                >
                  {category.label}
                  {category.count > 0 && (
                    <Badge variant="secondary" className="ml-2">
                      {category.count}
                    </Badge>
                  )}
                </Button>
              ))}
            </div>

            {/* Markets Grid */}
            <div className="space-y-6 mb-12">
              {filteredMarkets.length === 0 ? (
                <div className="text-center py-12">
                  <Filter className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">
                    No hay mercados disponibles
                  </h3>
                  <p className="text-muted-foreground">
                    {selectedCategory === "todos"
                      ? "No hay mercados activos en este momento."
                      : `No hay mercados en la categoría "${
                          categories.find((c) => c.id === selectedCategory)
                            ?.label
                        }".`}
                  </p>
                </div>
              ) : (
                filteredMarkets.map((market) => (
                  <MarketCard
                    key={market.id}
                    market={market}
                    onBetClick={handleBetClick}
                    isAdmin={false}
                  />
                ))
              )}
            </div>

            {/* Rankings Section */}
            <div className="bg-card rounded-xl p-6 border border-border">
              <h3 className="text-xl font-bold mb-6 flex items-center">
                <Trophy className="h-6 w-6 text-yellow-500 mr-3" />
                Rankings de la Semana
              </h3>

              {rankings.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">
                    No hay actividad esta semana aún.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {rankings.slice(0, 10).map((rankUser, index) => {
                    const isCurrentUser = user?.id === rankUser.id;
                    const position = index + 1;

                    return (
                      <div
                        key={rankUser.id}
                        className={`flex items-center justify-between p-4 rounded-lg ${
                          isCurrentUser
                            ? "bg-primary/10 border border-primary/30"
                            : "bg-muted"
                        }`}
                        data-testid={`ranking-item-${rankUser.id}`}
                      >
                        <div className="flex items-center space-x-4">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                              position === 1
                                ? "bg-yellow-500 text-yellow-50"
                                : position === 2
                                ? "bg-gray-400 text-white"
                                : position === 3
                                ? "bg-amber-600 text-white"
                                : "bg-muted-foreground text-background"
                            }`}
                          >
                            {position}
                          </div>
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center ${
                              isCurrentUser ? "bg-primary" : "bg-accent"
                            }`}
                          >
                            <span className="font-semibold text-sm">
                              {rankUser.username.substring(0, 2).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="font-semibold">
                              {rankUser.username}
                              {isCurrentUser && (
                                <span className="text-primary ml-2">(Tú)</span>
                              )}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Saldo actual:{" "}
                              {BettingCalculator.formatChips(rankUser.balance)}{" "}
                              Nicoins
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div
                            className={`text-lg font-bold ${
                              rankUser.weeklyWinnings >= 0
                                ? "text-accent"
                                : "text-destructive"
                            }`}
                          >
                            {rankUser.weeklyWinnings >= 0 ? "+" : ""}
                            {BettingCalculator.formatChips(
                              rankUser.weeklyWinnings
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Nicoins esta semana
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {user && getRankPosition(user.id) > 10 && (
                    <div className="border-t border-border pt-4">
                      <div className="text-sm text-muted-foreground mb-2">
                        Tu posición:
                      </div>
                      <div className="flex items-center justify-between p-4 bg-primary/10 border border-primary/30 rounded-lg">
                        <div className="flex items-center space-x-4">
                          <div className="w-8 h-8 bg-muted-foreground text-background rounded-full flex items-center justify-center font-bold">
                            {getRankPosition(user.id)}
                          </div>
                          <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                            <span className="font-semibold text-sm">
                              {user.username.substring(0, 2).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="font-semibold">
                              {user.username} (Tú)
                            </div>
                            <div className="text-sm text-muted-foreground">
                              Saldo actual:{" "}
                              {BettingCalculator.formatChips(user.balance)}{" "}
                              Nicoins
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-bold text-accent">
                            +{BettingCalculator.formatChips(0)}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Nicoins esta semana
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bet Slip - Desktop */}
          <div className="hidden lg:block">
            <BetSlip isOpen={true} onClose={() => {}} />
          </div>
        </main>
      </div>

      {/* Mobile Bet Slip Toggle */}
      <Button
        className="lg:hidden fixed bottom-20 right-4 z-30 w-14 h-14 rounded-full shadow-lg"
        onClick={() => setIsBetSlipOpen(true)}
        data-testid="button-open-betslip-mobile"
      >
        <span className="text-xs font-bold">Boleta</span>
      </Button>

      {/* Mobile Balance Display */}
      <div className="sm:hidden fixed bottom-20 left-4 bg-card border border-border px-4 py-2 rounded-full shadow-lg z-30">
        <div className="flex items-center space-x-2">
          <i className="fas fa-coins text-accent text-sm"></i>
          <span
            className="font-semibold text-sm"
            data-testid="text-mobile-balance"
          >
            {user ? BettingCalculator.formatChips(user.balance) : "0"}
          </span>
        </div>
      </div>

      {/* Mobile Bet Slip Overlay */}
      {isBetSlipOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm">
          <div className="absolute right-0 top-0 h-full">
            <BetSlip
              isOpen={isBetSlipOpen}
              onClose={() => setIsBetSlipOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

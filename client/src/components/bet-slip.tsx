import { useState, useEffect } from "react";
import { Trash2, X, Layers, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { BettingCalculator } from "@/lib/betting";
import type { BetSlipItem, ParlayBet, MarketOption } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

interface BetSlipProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BetSlip({ isOpen, onClose }: BetSlipProps) {
  const [betSlip, setBetSlip] = useState<BetSlipItem[]>([]);
  const [parlayBet, setParlayBet] = useState<ParlayBet | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: recentBets = [] } = useQuery<any[]>({
    queryKey: ["/api/bets/my"],
    enabled: !!user,
  });

  const placeBetMutation = useMutation({
    mutationFn: async (betData: any) => {
      const response = await apiRequest("POST", "/api/bets", betData);
      return response.json();
    },
    onSuccess: () => {
      setBetSlip([]);
      setParlayBet(null);
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bets/my"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions/my"] });
      toast({
        title: "¡Apuesta realizada!",
        description: "Tu apuesta ha sido procesada exitosamente.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "No se pudo procesar la apuesta",
      });
    },
  });

  // Listen for bet slip updates from parent components
  useEffect(() => {
    const handleAddToBetSlip = (event: CustomEvent) => {
      const { marketId, marketTitle, option } = event.detail;
      addToBetSlip(marketId, marketTitle, option);
    };

    window.addEventListener(
      "addToBetSlip",
      handleAddToBetSlip as EventListener
    );
    return () => {
      window.removeEventListener(
        "addToBetSlip",
        handleAddToBetSlip as EventListener
      );
    };
  }, []);

  const addToBetSlip = (
    marketId: string,
    marketTitle: string,
    option: MarketOption
  ) => {
    const newBet: BetSlipItem = {
      marketId,
      marketTitle,
      selectedOption: option.id,
      selectedOptionLabel: option.label,
      odds: option.odds,
    };

    setBetSlip((prev) => {
      // Remove existing bet for same market if any
      const filtered = prev.filter((bet) => bet.marketId !== marketId);
      return [...filtered, newBet];
    });
  };

  const removeBet = (marketId: string) => {
    setBetSlip((prev) => prev.filter((bet) => bet.marketId !== marketId));
  };

  const updateStake = (marketId: string, stake: number) => {
    setBetSlip((prev) =>
      prev.map((bet) => (bet.marketId === marketId ? { ...bet, stake } : bet))
    );
  };

  const createParlay = () => {
    if (betSlip.length < 2) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Necesitas al menos 2 apuestas para crear una combinada",
      });
      return;
    }

    const correlationFactor = BettingCalculator.detectCorrelation(betSlip);
    setParlayBet({
      items: [...betSlip],
      combinedOdds: betSlip.reduce((total, bet) => total * bet.odds, 1),
      adjustedOdds:
        betSlip.reduce((total, bet) => total * bet.odds, 1) * correlationFactor,
    });
    setBetSlip([]);
  };

  const clearAll = () => {
    setBetSlip([]);
    setParlayBet(null);
  };

  const calculateTotals = () => {
    const simpleBetsStake = betSlip.reduce(
      (sum, bet) => sum + (bet.stake || 0),
      0
    );
    const parlayStake = parlayBet?.stake || 0;
    const totalStake = simpleBetsStake + parlayStake;

    const simpleBetsPotential = betSlip.reduce((sum, bet) => {
      if (!bet.stake) return sum;
      return (
        sum +
        BettingCalculator.calculateSimpleBet(bet.stake, bet.odds).potentialWin
      );
    }, 0);

    const parlayPotential = parlayBet?.stake
      ? BettingCalculator.calculateParlay(parlayBet.items, parlayBet.stake)
          .potentialWin
      : 0;

    const totalPotential = simpleBetsPotential + parlayPotential;
    const netProfit = totalPotential - totalStake;

    return { totalStake, totalPotential, netProfit };
  };

  const placeBets = async () => {
    if (!user) return;

    const { totalStake } = calculateTotals();

    if (totalStake > user.balance) {
      toast({
        variant: "destructive",
        title: "Saldo insuficiente",
        description:
          "No tienes suficientes Nicoins para realizar estas apuestas",
      });
      return;
    }

    // Place simple bets
    for (const bet of betSlip) {
      if (bet.stake && bet.stake > 0) {
        const potentialWin = Math.floor(bet.stake * bet.odds);
        await placeBetMutation.mutateAsync({
          marketId: bet.marketId,
          betType: "simple",
          selectedOption: bet.selectedOption,
          stake: bet.stake,
          lockedOdds: bet.odds.toString(),
          potentialWin,
        });
      }
    }

    // Place parlay bet
    if (parlayBet?.stake && parlayBet.stake > 0) {
      const potentialWin = Math.floor(parlayBet.stake * parlayBet.adjustedOdds);
      await placeBetMutation.mutateAsync({
        marketId: parlayBet.items[0].marketId, // Primary market
        betType: "parlay",
        selectedOption: "parlay",
        stake: parlayBet.stake,
        lockedOdds: parlayBet.adjustedOdds.toString(),
        potentialWin,
        parlayBets: parlayBet.items.map((item) => ({
          marketId: item.marketId,
          selectedOption: item.selectedOption,
          odds: item.odds,
        })),
      });
    }
  };

  const { totalStake, totalPotential, netProfit } = calculateTotals();
  const hasValidBets =
    betSlip.some((bet) => bet.stake && bet.stake > 0) ||
    (parlayBet?.stake && parlayBet.stake > 0);

  if (!isOpen) return null;

  return (
    <div className="bet-slip-shadow w-80 bg-card border-l border-border flex flex-col h-screen">
      <div className="p-6 border-b border-border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">Boleta de Apuestas</h3>
          <div className="flex space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAll}
              disabled={betSlip.length === 0 && !parlayBet}
              data-testid="button-clear-all"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="lg:hidden"
              data-testid="button-close-betslip"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Create Parlay Button */}
        {betSlip.length >= 2 && !parlayBet && (
          <Button
            variant="outline"
            size="sm"
            onClick={createParlay}
            className="w-full mb-4"
            data-testid="button-create-parlay"
          >
            <Layers className="h-4 w-4 mr-2" />
            Crear Combinada ({betSlip.length})
          </Button>
        )}
      </div>

      <ScrollArea className="flex-1 p-6">
        {/* Simple Bets */}
        <div className="space-y-4 mb-6">
          {betSlip.map((bet) => (
            <div
              key={bet.marketId}
              className="bg-muted p-4 rounded-lg border border-border"
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <div
                    className="font-medium text-sm"
                    data-testid={`text-bet-title-${bet.marketId}`}
                  >
                    {bet.marketTitle}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {bet.selectedOptionLabel}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeBet(bet.marketId)}
                  className="p-1"
                  data-testid={`button-remove-bet-${bet.marketId}`}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
              <div className="flex items-center justify-between">
                <span
                  className="text-accent font-bold"
                  data-testid={`text-bet-odds-${bet.marketId}`}
                >
                  {BettingCalculator.formatOdds(bet.odds)}
                </span>
                <Input
                  type="number"
                  placeholder="Nicoins"
                  min="1"
                  max={user?.balance || 0}
                  value={bet.stake || ""}
                  onChange={(e) =>
                    updateStake(bet.marketId, parseInt(e.target.value) || 0)
                  }
                  className="w-20 bg-background text-right"
                  data-testid={`input-bet-stake-${bet.marketId}`}
                />
              </div>
              {bet.stake && bet.stake > 0 && (
                <div className="text-xs text-muted-foreground mt-2">
                  Ganancia potencial:{" "}
                  {BettingCalculator.formatChips(
                    BettingCalculator.calculateSimpleBet(bet.stake, bet.odds)
                      .potentialWin
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Parlay Bet */}
        {parlayBet && (
          <div className="bg-primary/10 border border-primary/30 p-4 rounded-lg mb-6">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center space-x-2">
                <Layers className="h-4 w-4 text-primary" />
                <span className="font-medium text-primary">
                  Combinada (Parlay)
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setParlayBet(null)}
                className="p-1 text-primary/70 hover:text-primary"
                data-testid="button-remove-parlay"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>

            <div className="space-y-2 mb-3">
              {parlayBet.items.map((item, index) => (
                <div
                  key={`${item.marketId}-${index}`}
                  className="text-xs flex justify-between"
                >
                  <span className="text-muted-foreground">
                    {item.selectedOptionLabel}
                  </span>
                  <span className="text-accent">
                    {BettingCalculator.formatOdds(item.odds)}
                  </span>
                </div>
              ))}
              <div className="border-t border-primary/30 pt-2">
                <div className="flex justify-between text-sm">
                  <span className="text-primary">Cuota original:</span>
                  <span
                    className="text-primary font-bold"
                    data-testid="text-parlay-combined-odds"
                  >
                    {BettingCalculator.formatOdds(parlayBet.combinedOdds)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-primary">Cuota ajustada:</span>
                  <span
                    className="text-primary font-bold"
                    data-testid="text-parlay-adjusted-odds"
                  >
                    {BettingCalculator.formatOdds(parlayBet.adjustedOdds)}
                  </span>
                </div>
              </div>
            </div>

            <Input
              type="number"
              placeholder="Nicoins"
              min="1"
              max={user?.balance || 0}
              value={parlayBet.stake || ""}
              onChange={(e) =>
                setParlayBet((prev) =>
                  prev
                    ? {
                        ...prev,
                        stake: parseInt(e.target.value) || 0,
                      }
                    : null
                )
              }
              className="w-full bg-background"
              data-testid="input-parlay-stake"
            />

            {parlayBet.stake && parlayBet.stake > 0 && (
              <div className="text-xs text-muted-foreground mt-2">
                Ganancia potencial:{" "}
                {BettingCalculator.formatChips(
                  BettingCalculator.calculateParlay(
                    parlayBet.items,
                    parlayBet.stake
                  ).potentialWin
                )}
              </div>
            )}
          </div>
        )}

        {/* Recent Activity */}
        <div className="mt-8">
          <h4 className="font-semibold mb-4 text-sm">Actividad Reciente</h4>
          <div className="space-y-3">
            {recentBets.slice(0, 5).map((bet) => (
              <div key={bet.id} className="bg-muted p-3 rounded-lg text-xs">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div
                      className="font-medium mb-1"
                      data-testid={`text-recent-bet-${bet.id}`}
                    >
                      {bet.selectedOption}
                    </div>
                    <div className="text-muted-foreground">
                      {bet.isResolved
                        ? bet.isWin
                          ? "Ganada"
                          : "Perdida"
                        : "Pendiente"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`font-medium ${
                        bet.isResolved
                          ? bet.isWin
                            ? "text-accent"
                            : "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {bet.isWin ? `+${bet.potentialWin}` : `-${bet.stake}`}
                    </div>
                    <div className="text-muted-foreground">
                      {new Date(bet.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </ScrollArea>

      {/* Bet Summary and Place Button */}
      <div className="p-6 border-t border-border">
        <div className="bg-muted p-4 rounded-lg mb-4">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Total apostado:</span>
              <span className="font-semibold" data-testid="text-total-stake">
                {BettingCalculator.formatChips(totalStake)} Nicoins
              </span>
            </div>
            <div className="flex justify-between">
              <span>Ganancia potencial:</span>
              <span
                className="font-semibold text-accent"
                data-testid="text-potential-win"
              >
                {BettingCalculator.formatChips(totalPotential)} Nicoins
              </span>
            </div>
            <div className="flex justify-between">
              <span>Beneficio neto:</span>
              <span
                className={`font-semibold ${
                  netProfit >= 0 ? "text-accent" : "text-destructive"
                }`}
                data-testid="text-net-profit"
              >
                {netProfit >= 0 ? "+" : ""}
                {BettingCalculator.formatChips(netProfit)} Nicoins
              </span>
            </div>
          </div>
        </div>

        <Button
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-4"
          onClick={placeBets}
          disabled={
            !hasValidBets ||
            placeBetMutation.isPending ||
            totalStake > (user?.balance || 0)
          }
          data-testid="button-place-bets"
        >
          {placeBetMutation.isPending ? (
            "Procesando..."
          ) : (
            <>
              <Check className="h-4 w-4 mr-2" />
              Confirmar Apuestas
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

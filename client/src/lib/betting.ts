import type { BetSlipItem, ParlayBet, MarketOption } from "@shared/schema";

export interface BetCalculation {
  stake: number;
  odds: number;
  potentialWin: number;
  netProfit: number;
}

export interface ParlayCalculation {
  combinedOdds: number;
  adjustedOdds: number;
  potentialWin: number;
  netProfit: number;
  correlationFactor: number;
}

export class BettingCalculator {
  static calculateSimpleBet(stake: number, odds: number): BetCalculation {
    const potentialWin = Math.floor(stake * odds);
    const netProfit = potentialWin - stake;

    return {
      stake,
      odds,
      potentialWin,
      netProfit,
    };
  }

  static calculateParlay(
    items: BetSlipItem[],
    stake: number,
    correlationFactor: number = 1.0
  ): ParlayCalculation {
    // Calculate combined odds
    const combinedOdds = items.reduce((total, item) => total * item.odds, 1);

    // Apply correlation factor (κ) to adjust for same-event correlations
    const adjustedOdds = combinedOdds * correlationFactor;

    const potentialWin = Math.floor(stake * adjustedOdds);
    const netProfit = potentialWin - stake;

    return {
      combinedOdds,
      adjustedOdds,
      potentialWin,
      netProfit,
      correlationFactor,
    };
  }

  static calculateHouseEdge(trueOdds: number, bookmakerOdds: number): number {
    return (1 / bookmakerOdds - 1 / trueOdds) / (1 / bookmakerOdds);
  }

  static probabilityToOdds(probability: number, margin: number = 0): number {
    // Apply house margin
    const adjustedProbability = probability * (1 + margin);
    return Math.max(1.01, 1 / Math.min(0.99, adjustedProbability));
  }

  static oddsToProbability(odds: number): number {
    return 1 / odds;
  }

  static validateBetSlip(
    items: BetSlipItem[],
    maxStake: number,
    userBalance: number
  ): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Check if items exist
    if (items.length === 0) {
      errors.push("La boleta de apuestas está vacía");
    }

    // Check stakes
    const totalStake = items.reduce((sum, item) => sum + (item.stake || 0), 0);

    if (totalStake > userBalance) {
      errors.push("Saldo insuficiente para realizar estas apuestas");
    }

    items.forEach((item, index) => {
      if (!item.stake || item.stake < 1) {
        errors.push(
          `La apuesta ${index + 1} debe tener un monto mínimo de 1 ficha`
        );
      }

      if (item.stake && item.stake > maxStake) {
        errors.push(
          `La apuesta ${
            index + 1
          } excede el límite máximo de ${maxStake} Nicoins`
        );
      }

      if (item.odds < 1.01) {
        errors.push(`Las cuotas de la apuesta ${index + 1} son inválidas`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  static formatOdds(odds: number): string {
    return `${odds.toFixed(2)}x`;
  }

  static formatChips(amount: number): string {
    return amount.toLocaleString("es-ES");
  }

  static getTimeToClose(closingTime: Date): string {
    const now = new Date();
    const timeLeft = closingTime.getTime() - now.getTime();

    if (timeLeft <= 0) {
      return "Cerrado";
    }

    const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
    const hours = Math.floor(
      (timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
    );
    const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));

    if (days > 0) {
      return `${days}d ${hours}h`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  }

  static isMarketClosingSoon(
    closingTime: Date,
    warningMinutes: number = 30
  ): boolean {
    const now = new Date();
    const timeLeft = closingTime.getTime() - now.getTime();
    return timeLeft > 0 && timeLeft <= warningMinutes * 60 * 1000;
  }

  static detectCorrelation(items: BetSlipItem[]): number {
    // Simple correlation detection - if multiple bets from same market
    const marketIds = items.map((item) => item.marketId);
    const uniqueMarkets = new Set(marketIds);

    if (uniqueMarkets.size < marketIds.length) {
      // Same market correlation - reduce expected payout
      return 0.85; // 15% reduction
    }

    // TODO: Add more sophisticated correlation detection
    // based on market categories, timing, etc.

    return 1.0; // No correlation detected
  }
}

export class MarketTemplates {
  static SPORTS_GOALS = {
    title: "¿Cuántos goles anotará {team}?",
    inputType: "multiple_choice" as const,
    settlementType: "FIXED" as const,
    options: [
      { id: "0", label: "0 goles", probability: 0.15 },
      { id: "1", label: "1 gol", probability: 0.35 },
      { id: "2", label: "2 goles", probability: 0.3 },
      { id: "3", label: "3+ goles", probability: 0.2 },
    ],
  };

  static YES_NO = {
    title: "{question}",
    inputType: "yes_no" as const,
    settlementType: "FIXED" as const,
    options: [
      { id: "yes", label: "Sí", probability: 0.5 },
      { id: "no", label: "No", probability: 0.5 },
    ],
  };

  static DATE_PREDICTION = {
    title: "¿Cuándo {event}?",
    inputType: "multiple_choice" as const,
    settlementType: "POOL" as const,
    options: [], // Will be populated with date options
  };

  static NUMERIC_RANGE = {
    title: "¿Cuánto {measurement}?",
    inputType: "multiple_choice" as const,
    settlementType: "NEAREST" as const,
    options: [], // Will be populated with numeric ranges
  };

  static generateDateOptions(startDate: Date, days: number): MarketOption[] {
    const options: MarketOption[] = [];

    for (let i = 0; i < days; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);

      options.push({
        id: date.toISOString().split("T")[0],
        label: date.toLocaleDateString("es-ES", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
        odds: 1 + Math.random() * 3, // Random odds for now
        probability: 1 / days, // Equal probability initially
      });
    }

    return options;
  }

  static generateNumericOptions(
    min: number,
    max: number,
    step: number
  ): MarketOption[] {
    const options: MarketOption[] = [];

    for (let value = min; value <= max; value += step) {
      const isLast = value + step > max;
      const label = isLast ? `${value}+` : `${value}`;

      options.push({
        id: value.toString(),
        label,
        odds: 1 + Math.random() * 2,
        probability: 1 / ((max - min) / step + 1),
      });
    }

    return options;
  }
}

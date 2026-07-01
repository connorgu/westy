import { money, sub, type Money } from "../lib/money";
import type { Comparison, PlatformQuote } from "../types";

/**
 * Rank available quotes cheapest-first. Tie-breakers: total → ETA → rating.
 * Unavailable platforms are appended at the end.
 */
export function buildComparison(quotes: PlatformQuote[]): Comparison {
  const available = quotes
    .filter((q) => q.available)
    .sort((a, b) => {
      if (a.grandTotal.cents !== b.grandTotal.cents)
        return a.grandTotal.cents - b.grandTotal.cents;
      if (a.etaMinutes !== b.etaMinutes) return a.etaMinutes - b.etaMinutes;
      return b.rating - a.rating;
    });

  const unavailable = quotes.filter((q) => !q.available);
  const ranked = [...available, ...unavailable];

  if (available.length === 0) {
    return {
      quotes: ranked,
      savingsVsWorst: money(0),
      savingsVsAverage: money(0),
    };
  }

  const winner = available[0];
  const worst = available[available.length - 1];
  const avgCents = Math.round(
    available.reduce((s, q) => s + q.grandTotal.cents, 0) / available.length,
  );

  const savingsVsWorst: Money = sub(worst.grandTotal, winner.grandTotal);
  const savingsVsAverage: Money = sub(money(avgCents), winner.grandTotal);

  return { quotes: ranked, winner, savingsVsWorst, savingsVsAverage };
}

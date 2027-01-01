"use client";

import { LEVERAGE_OPTIONS } from "@/lib/game/constants";
import { formatCurrency, cn } from "@/lib/utils";
import BottomSheet from "@/components/layout/BottomSheet";

const BET_OPTIONS = [0.1, 0.25, 0.5];

// Confidence scales the bet, and is tracked against results in the profile
export const CONFIDENCE_LEVELS = [
  { value: 1, label: "Low", multiplier: 0.5 },
  { value: 2, label: "Medium", multiplier: 1 },
  { value: 3, label: "High", multiplier: 1.5 },
];

export function getBetAmount(balance: number, fraction: number, confidence: number): number {
  const multiplier = CONFIDENCE_LEVELS.find((l) => l.value === confidence)?.multiplier ?? 1;
  return Math.round(balance * fraction * multiplier * 100) / 100;
}

/** Half the balance or more is riding on the trade, leverage included */
export function isHighRisk(balance: number, bet: number, leverage: number): boolean {
  return bet * leverage >= balance * 0.5;
}

interface OptionRowProps {
  title: string;
  hint: string;
  options: { value: number; label: string }[];
  value: number;
  onChange: (value: number) => void;
}

function OptionRow({ title, hint, options, value, onChange }: OptionRowProps) {
  return (
    <div role="group" aria-label={title}>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="text-xs text-text-muted">{hint}</p>
      </div>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={cn(
              "flex-1 rounded-xl border py-2.5 text-sm font-bold transition-all",
              value === o.value
                ? "border-accent/20 bg-accent text-white"
                : "border-border bg-surface-tertiary text-text-muted",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface TradeSettingsProps {
  open: boolean;
  onClose: () => void;
  balance: number;
  betFraction: number;
  onBetFractionChange: (fraction: number) => void;
  leverage: number;
  onLeverageChange: (leverage: number) => void;
  confidence: number;
  onConfidenceChange: (confidence: number) => void;
}

export default function TradeSettings({
  open,
  onClose,
  balance,
  betFraction,
  onBetFractionChange,
  leverage,
  onLeverageChange,
  confidence,
  onConfidenceChange,
}: TradeSettingsProps) {
  if (!open) return null;

  const bet = getBetAmount(balance, betFraction, confidence);

  return (
    <BottomSheet title="Trade Settings" onClose={onClose} doneButton>
      <div className="space-y-5 px-4 py-2">
        <OptionRow
          title="Bet size"
          hint="Share of your balance"
          options={BET_OPTIONS.map((f) => ({ value: f, label: `${f * 100}%` }))}
          value={betFraction}
          onChange={onBetFractionChange}
        />
        <OptionRow
          title="Leverage"
          hint="Multiplies wins and losses"
          options={LEVERAGE_OPTIONS.map((l) => ({ value: l, label: `${l}x` }))}
          value={leverage}
          onChange={onLeverageChange}
        />
        <OptionRow
          title="Confidence"
          hint="This trade only: 0.5x, 1x or 1.5x"
          options={CONFIDENCE_LEVELS}
          value={confidence}
          onChange={onConfidenceChange}
        />
        <p className="rounded-xl bg-surface-tertiary px-4 py-3 text-center text-xs text-text-secondary">
          Betting <b className={isHighRisk(balance, bet, leverage) ? "text-loss" : "text-text-primary"}>{formatCurrency(bet)}</b>. Each 1% the price moves is{" "}
          <b className="text-text-primary">{formatCurrency(bet * leverage * 0.01)}</b>.
        </p>
      </div>
    </BottomSheet>
  );
}

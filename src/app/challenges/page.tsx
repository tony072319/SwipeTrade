"use client";

import { useState, useCallback, useEffect } from "react";
import { useChart } from "@/hooks/useChart";
import { useGame } from "@/stores/game-store";
import { useHydration } from "@/hooks/useHydration";
import { useGameKeys } from "@/hooks/useGameKeys";
import { useRecap } from "@/hooks/useRecap";
import { calculateTrade } from "@/lib/game/engine";
import { SCENARIOS, type Scenario } from "@/lib/game/scenarios";
import { signedCurrency, cn } from "@/lib/utils";
import ChartError from "@/components/chart/ChartError";
import ChartReveal from "@/components/chart/ChartReveal";
import ChartOverlay from "@/components/chart/ChartOverlay";
import DirectionButtons from "@/components/game/DirectionButtons";
import SwipeHandler from "@/components/game/SwipeHandler";
import TradeResult from "@/components/game/TradeResult";
import type { Direction } from "@/types/trade";
import Link from "next/link";

const DIFFICULTY_COLORS = {
  beginner: "text-profit bg-profit/10 border-profit/20",
  intermediate: "text-accent bg-accent/10 border-accent/20",
  advanced: "text-loss bg-loss/10 border-loss/20",
};

export default function ChallengesPage() {
  const hydrated = useHydration();
  const { chart: chartData, loading, error, fetchChart } = useChart();
  const {
    phase,
    chart,
    direction,
    result,
    setChart,
    setLoading,
    submitSwipe,
    setRevealing,
    setResult,
    reset,
  } = useGame();

  const { recap, reviewMarkers } = useRecap(chart, result);
  const [activeScenario, setActiveScenario] = useState<Scenario | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [scenarioResults, setScenarioResults] = useState<Record<string, { pnl: number; won: boolean }>>({});

  // Load completed scenarios from localStorage
  useEffect(() => {
    if (!hydrated) return;
    const saved = localStorage.getItem("swipetrade-scenario-results");
    if (saved) {
      try {
        setScenarioResults(JSON.parse(saved));
      } catch {}
    }
  }, [hydrated]);

  useEffect(() => {
    if (chartData && !loading) setChart(chartData);
  }, [chartData, loading, setChart]);

  useEffect(() => {
    if (loading) setLoading();
  }, [loading, setLoading]);

  useEffect(() => {
    if (phase === "swiped") {
      const timer = setTimeout(() => setRevealing(), 200);
      return () => clearTimeout(timer);
    }
  }, [phase, setRevealing]);

  const startScenario = useCallback(
    (scenario: Scenario) => {
      setActiveScenario(scenario);
      setShowHint(false);
      reset();
      fetchChart({ scenario: scenario.id });
    },
    [reset, fetchChart],
  );

  const handleSwipe = useCallback(
    (dir: Direction) => {
      if (phase !== "viewing") return;
      submitSwipe(dir);
    },
    [phase, submitSwipe],
  );

  const handleRevealComplete = useCallback(() => {
    if (!chart || !direction || !activeScenario) return;
    const entryPrice = chart.visibleCandles[chart.visibleCandles.length - 1].close;
    const exitPrice = chart.hiddenCandles[chart.hiddenCandles.length - 1].close;
    const tradeResult = calculateTrade({
      direction,
      leverage: 1,
      entryPrice,
      exitPrice,
      betAmount: activeScenario.betAmount,
    });
    setResult(tradeResult);

    // Save result
    const newResults = {
      ...scenarioResults,
      [activeScenario.id]: { pnl: tradeResult.pnl, won: tradeResult.isWin },
    };
    setScenarioResults(newResults);
    localStorage.setItem("swipetrade-scenario-results", JSON.stringify(newResults));
  }, [chart, direction, activeScenario, setResult, scenarioResults]);

  const handleNext = useCallback(() => {
    setActiveScenario(null);
    reset();
  }, [reset]);

  const handleRetry = useCallback(() => {
    if (activeScenario) startScenario(activeScenario);
  }, [activeScenario, startScenario]);

  useGameKeys({
    onPick: activeScenario && phase === "viewing" ? handleSwipe : undefined,
    onNext: activeScenario && phase === "result" ? handleNext : undefined,
    onRetry: activeScenario && phase === "result" ? handleRetry : undefined,
  });

  if (!hydrated) {
    return (
      <main className="flex min-h-dvh items-center justify-center pb-safe-16">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-text-muted border-t-accent" />
      </main>
    );
  }

  // Active scenario — game view
  if (activeScenario) {
    return (
      <main className="flex h-dvh flex-col pb-safe-14">
        {/* Scenario header */}
        <div className="shrink-0 border-b border-border bg-surface-secondary/50 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-sm font-bold">{activeScenario.title}</h1>
              <p className="text-[10px] text-text-muted">{activeScenario.description}</p>
            </div>
            <button
              onClick={() => setShowHint(!showHint)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-bold transition-all",
                showHint ? "bg-accent text-white" : "bg-surface-tertiary text-text-muted",
              )}
            >
              Hint
            </button>
          </div>
          {showHint && (
            <div className="mt-2 rounded-lg bg-accent/10 border border-accent/20 px-3 py-2 animate-fade-in">
              <p className="text-[10px] text-accent">{activeScenario.hint}</p>
            </div>
          )}
        </div>

        {/* Chart area */}
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {error && <ChartError message={error} onRetry={handleRetry} />}

          {phase === "loading" && !error && (
            <div className="flex h-full items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-text-muted border-t-accent" />
            </div>
          )}

          {chart && phase !== "loading" && (
            <>
              <ChartOverlay
                asset={chart.asset}
                timeframe={chart.timeframe}
                candles={chart.visibleCandles}
              />

              <SwipeHandler enabled={phase === "viewing"} onSwipe={handleSwipe}>
                <div className="h-full px-1 pt-12 pb-2">
                  <ChartReveal
                    visibleCandles={chart.visibleCandles}
                    hiddenCandles={chart.hiddenCandles}
                    revealing={phase === "revealing"}
                    onRevealComplete={handleRevealComplete}
                    direction={direction}
                    reviewMarkers={reviewMarkers}
                  />
                </div>
              </SwipeHandler>
            </>
          )}
        </div>

        {/* Bottom controls. The minimum height keeps the chart still from loading to reveal */}
        <div className="flex min-h-20 shrink-0 flex-col justify-center border-t border-border bg-surface-secondary/30 px-4 py-3">
          {phase === "viewing" && (
            <DirectionButtons onPick={handleSwipe} />
          )}

          {(phase === "swiped" || phase === "revealing") && (
            <div className="flex items-center justify-center py-4">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                <p className="text-sm font-medium text-text-secondary">Revealing...</p>
              </div>
            </div>
          )}

          {phase === "result" && result && recap && chart && (
            <TradeResult
              asset={chart.asset}
              result={result}
              recap={recap}
              onNext={handleNext}
              nextLabel="Back to List"
              onRetry={handleRetry}
            />
          )}
        </div>
      </main>
    );
  }

  // Gauntlet mode — the first 5 scenarios
  const gauntletScenarios = SCENARIOS.filter((_, i) => i < 5);
  const gauntletCompleted = gauntletScenarios.filter((s) => scenarioResults[s.id]).length;
  const gauntletWins = gauntletScenarios.filter((s) => scenarioResults[s.id]?.won).length;
  const gauntletPnl = gauntletScenarios.reduce((sum, s) => sum + (scenarioResults[s.id]?.pnl ?? 0), 0);
  // Some may have been played from the list already, in any order
  const nextRound = gauntletScenarios.findIndex((s) => !scenarioResults[s.id]);

  // Scenario selection
  const completedCount = Object.keys(scenarioResults).length;

  return (
    <main className="min-h-dvh pb-safe-20">
      <div className="border-b border-border px-4 py-4">
        <h1 className="text-xl font-bold">Challenge Scenarios</h1>
        <p className="mt-0.5 text-xs text-text-muted">
          Practice specific trading situations
        </p>
      </div>

      {/* Gauntlet card */}
      <div className="mx-4 mt-4 rounded-2xl border border-accent/20 bg-gradient-to-r from-accent/5 to-purple-500/5 p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-lg">&#x1F3AF;</span>
          <h2 className="text-sm font-black">The Gauntlet</h2>
          <span className="rounded-md bg-accent/10 border border-accent/20 px-1.5 py-0.5 text-[8px] font-bold text-accent">
            5 ROUNDS
          </span>
        </div>
        <p className="text-[10px] text-text-muted mb-3">
          Play the first 5 scenarios in order. Can you profit on all 5?
        </p>
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {gauntletScenarios.map((s, i) => {
              const r = scenarioResults[s.id];
              return (
                <div
                  key={s.id}
                  className={cn(
                    "h-6 w-6 rounded-full flex items-center justify-center text-[9px] font-bold border",
                    r?.won ? "bg-profit/20 border-profit/30 text-profit" :
                    r ? "bg-loss/20 border-loss/30 text-loss" :
                    "bg-surface-tertiary border-border text-text-muted",
                  )}
                >
                  {r?.won ? "W" : r ? "L" : i + 1}
                </div>
              );
            })}
          </div>
          <div className="text-right">
            <p className="text-[10px] text-text-muted">{gauntletWins}/{gauntletCompleted} wins</p>
            {gauntletPnl !== 0 && (
              <p className={cn("text-xs font-bold", gauntletPnl >= 0 ? "text-profit" : "text-loss")}>
                {signedCurrency(gauntletPnl)}
              </p>
            )}
          </div>
        </div>
        {nextRound >= 0 && (
          <button
            onClick={() => startScenario(gauntletScenarios[nextRound])}
            className="mt-3 w-full rounded-xl bg-accent py-2.5 text-xs font-bold text-white transition-all hover:bg-accent/90 active:scale-[0.98]"
          >
            {gauntletCompleted === 0 ? "Start Gauntlet" : `Continue — Round ${nextRound + 1}/5`}
          </button>
        )}
        {nextRound < 0 && (
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1 rounded-lg bg-accent/10 border border-accent/20 px-3 py-2 text-center">
              <p className="text-xs font-bold text-accent">
                Complete! {gauntletWins}/5 wins ({signedCurrency(gauntletPnl)})
              </p>
            </div>
            <button
              onClick={() => {
                const newResults = { ...scenarioResults };
                gauntletScenarios.forEach((s) => delete newResults[s.id]);
                setScenarioResults(newResults);
                localStorage.setItem("swipetrade-scenario-results", JSON.stringify(newResults));
              }}
              className="rounded-lg border border-border bg-surface-tertiary px-3 py-2 text-[10px] font-bold text-text-muted hover:text-text-secondary"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Progress */}
      {completedCount > 0 && (
        <div className="mx-4 mt-4 rounded-xl border border-border bg-surface-secondary p-3 flex items-center justify-between">
          <div>
            <p className="text-[10px] text-text-muted">Completed</p>
            <p className="text-sm font-bold">{completedCount}/{SCENARIOS.length}</p>
          </div>
          <div className="h-2 flex-1 mx-4 rounded-full bg-surface-tertiary overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all"
              style={{ width: `${(completedCount / SCENARIOS.length) * 100}%` }}
            />
          </div>
          <p className="text-[10px] font-bold text-accent">
            {Math.round((completedCount / SCENARIOS.length) * 100)}%
          </p>
        </div>
      )}

      {/* Scenario cards */}
      <div className="px-4 mt-4 space-y-3">
        {SCENARIOS.map((scenario) => {
          const result = scenarioResults[scenario.id];
          return (
            <button
              key={scenario.id}
              onClick={() => startScenario(scenario)}
              className="w-full rounded-2xl border border-border bg-surface-secondary p-4 text-left transition-all hover:bg-surface-tertiary active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold">{scenario.title}</h3>
                    <span className={cn(
                      "rounded-md border px-1.5 py-0.5 text-[8px] font-bold uppercase",
                      DIFFICULTY_COLORS[scenario.difficulty],
                    )}>
                      {scenario.difficulty}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-text-muted leading-relaxed">
                    {scenario.description}
                  </p>
                  <div className="mt-2 flex items-center gap-3 text-[10px] text-text-muted">
                    {scenario.market && <span>{scenario.market}</span>}
                    <span>{scenario.timeframe}</span>
                    <span>${scenario.betAmount.toLocaleString("en-US")} bet</span>
                  </div>
                </div>
                {result ? (
                  <div className="text-right shrink-0">
                    <div className={cn(
                      "h-8 w-8 rounded-full flex items-center justify-center",
                      result.won ? "bg-profit/10" : "bg-loss/10",
                    )}>
                      {result.won ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-profit">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="text-loss">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      )}
                    </div>
                    <p className={cn(
                      "text-[10px] font-bold mt-0.5",
                      result.won ? "text-profit" : "text-loss",
                    )}>
                      {signedCurrency(result.pnl)}
                    </p>
                  </div>
                ) : (
                  <div className="shrink-0 flex items-center">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-text-muted">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Back link */}
      <div className="mx-4 mt-6 text-center">
        <Link
          href="/play"
          className="text-xs text-text-muted hover:text-text-secondary transition-colors"
        >
          Back to Free Play
        </Link>
      </div>
    </main>
  );
}

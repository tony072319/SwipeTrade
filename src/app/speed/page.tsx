"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useChart } from "@/hooks/useChart";
import { useGame } from "@/stores/game-store";
import { useHydration } from "@/hooks/useHydration";
import { useGameKeys } from "@/hooks/useGameKeys";
import { calculateTrade } from "@/lib/game/engine";
import { signedCurrency, cn } from "@/lib/utils";
import { speedShareText } from "@/lib/share";
import ChartError from "@/components/chart/ChartError";
import ChartReveal from "@/components/chart/ChartReveal";
import DirectionButtons from "@/components/game/DirectionButtons";
import ShareButton from "@/components/game/ShareButton";
import SwipeHandler from "@/components/game/SwipeHandler";
import type { Direction } from "@/types/trade";
import { useSpeedHighScore } from "@/hooks/useSpeedHighScore";
import Link from "next/link";

const SPEED_ROUND_TIME = 60; // seconds
const BET_AMOUNT = 500;

interface SpeedResult {
  direction: Direction;
  pnl: number;
  asset: string;
  multiplier: number;
}

export default function SpeedPage() {
  const hydrated = useHydration();
  const { chart: chartData, loading, error, fetchChart, prefetchNext } = useChart();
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

  const [gameState, setGameState] = useState<"idle" | "playing" | "finished">("idle");
  const [timeLeft, setTimeLeft] = useState(SPEED_ROUND_TIME);
  const [totalPnl, setTotalPnl] = useState(0);
  const [trades, setTrades] = useState<SpeedResult[]>([]);
  const [roundCount, setRoundCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { highScore, recordGame, isNewRecord: checkNewRecord } = useSpeedHighScore();
  // Wins in a row pay more: 1x, 1.5x, 2x, 2.5x...
  const winMultiplier = 1 + combo * 0.5;

  // Timer
  useEffect(() => {
    if (gameState !== "playing") return;

    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setGameState("finished");
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState]);

  // Stop timer and record score when finished
  useEffect(() => {
    if (gameState === "finished") {
      if (timerRef.current) clearInterval(timerRef.current);
      // Record high score after state updates
      setTimeout(() => {
        const wins = trades.filter((t) => t.pnl > 0).length;
        const wr = trades.length > 0 ? wins / trades.length : 0;
        setIsNewRecord(checkNewRecord(totalPnl));
        recordGame(totalPnl, trades.length, bestCombo, wr);
      }, 100);
    }
  }, [gameState]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (chartData && !loading) setChart(chartData);
  }, [chartData, loading, setChart]);

  useEffect(() => {
    if (loading) setLoading();
  }, [loading, setLoading]);

  useEffect(() => {
    if (phase === "swiped") {
      const timer = setTimeout(() => setRevealing(), 100);
      prefetchNext();
      return () => clearTimeout(timer);
    }
  }, [phase, setRevealing, prefetchNext]);

  const handleStart = useCallback(() => {
    setGameState("playing");
    setTimeLeft(SPEED_ROUND_TIME);
    setTotalPnl(0);
    setTrades([]);
    setRoundCount(0);
    setCombo(0);
    setBestCombo(0);
    setIsNewRecord(false);
    reset();
    fetchChart();
  }, [reset, fetchChart]);

  const handleSwipe = useCallback(
    (dir: Direction) => {
      if (phase !== "viewing" || gameState !== "playing") return;
      submitSwipe(dir);
    },
    [phase, gameState, submitSwipe],
  );

  const handleRevealComplete = useCallback(() => {
    if (!chart || !direction || gameState !== "playing") return;
    const entryPrice = chart.visibleCandles[chart.visibleCandles.length - 1].close;
    const exitPrice = chart.hiddenCandles[chart.hiddenCandles.length - 1].close;
    const tradeResult = calculateTrade({ direction, leverage: 1, entryPrice, exitPrice, betAmount: BET_AMOUNT });

    const isWin = tradeResult.pnl > 0;
    const currentCombo = isWin ? combo + 1 : 0;
    const multiplier = isWin ? winMultiplier : 1;
    const adjustedPnl = Math.round(tradeResult.pnl * multiplier * 100) / 100;

    setResult({ ...tradeResult, pnl: adjustedPnl });
    setCombo(currentCombo);
    if (currentCombo > bestCombo) setBestCombo(currentCombo);

    setTotalPnl((p) => Math.round((p + adjustedPnl) * 100) / 100);
    setTrades((t) => [...t, { direction, pnl: adjustedPnl, asset: chart.asset.symbol, multiplier }]);
    setRoundCount((c) => c + 1);
  }, [chart, direction, gameState, combo, winMultiplier, bestCombo, setResult]);

  // Auto-advance after brief pause
  useEffect(() => {
    if (phase !== "result" || gameState !== "playing") return;
    const timer = setTimeout(() => {
      reset();
      fetchChart();
    }, 800);
    return () => clearTimeout(timer);
  }, [phase, gameState, reset, fetchChart]);

  useGameKeys({
    onPick: gameState === "playing" && phase === "viewing" ? handleSwipe : undefined,
    onNext: gameState === "playing" ? undefined : handleStart,
  });

  if (!hydrated) {
    return (
      <main className="flex min-h-dvh items-center justify-center pb-safe-16">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-text-muted border-t-accent" />
      </main>
    );
  }

  // Idle / start screen
  if (gameState === "idle") {
    return (
      <main className="min-h-dvh pb-safe-20 flex flex-col items-center justify-center px-6">
        <div className="text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-accent/10">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-accent">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <h1 className="text-3xl font-black">Speed Round</h1>
          <p className="mt-3 text-sm text-text-secondary max-w-xs mx-auto">
            {SPEED_ROUND_TIME} seconds. As many trades as possible. How much can you make?
          </p>
          <div className="mt-3 flex justify-center gap-4 text-xs text-text-muted">
            <span>$500 per trade</span>
            <span>1x leverage</span>
            <span>Auto-advance</span>
          </div>

          {highScore.gamesPlayed > 0 && (
            <div className="mt-6 grid grid-cols-2 gap-2 w-full max-w-xs mx-auto">
              <div className="rounded-xl border border-border bg-surface-secondary p-2.5 text-center">
                <p className="text-[8px] uppercase text-text-muted">Best P&L</p>
                <p className={cn(
                  "text-sm font-black tabular-nums",
                  highScore.bestPnl >= 0 ? "text-profit" : "text-loss",
                )}>
                  {signedCurrency(highScore.bestPnl)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-secondary p-2.5 text-center">
                <p className="text-[8px] uppercase text-text-muted">Best Streak</p>
                <p className="text-sm font-black text-accent tabular-nums">{highScore.bestCombo}W</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-secondary p-2.5 text-center">
                <p className="text-[8px] uppercase text-text-muted">Most Trades</p>
                <p className="text-sm font-black tabular-nums">{highScore.bestTradeCount}</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-secondary p-2.5 text-center">
                <p className="text-[8px] uppercase text-text-muted">Games Played</p>
                <p className="text-sm font-black tabular-nums">{highScore.gamesPlayed}</p>
              </div>
            </div>
          )}

          <button
            onClick={handleStart}
            className="mt-6 rounded-2xl bg-accent px-12 py-4 text-base font-bold text-white shadow-lg shadow-accent/30 transition-all hover:bg-accent/90 active:scale-[0.98]"
          >
            {highScore.gamesPlayed > 0 ? "Play Again" : "GO!"}
          </button>
          <p className="mt-2 text-[10px] text-text-muted">Press Space to start</p>
        </div>
      </main>
    );
  }

  // Finished screen
  if (gameState === "finished") {
    const wins = trades.filter((t) => t.pnl > 0).length;
    const winRate = trades.length > 0 ? wins / trades.length : 0;

    return (
      <main className="min-h-dvh pb-safe-20">
        <div className="border-b border-border px-4 py-4">
          <h1 className="text-xl font-bold">Speed Round Results</h1>
        </div>

        <div className="mx-4 mt-6 rounded-2xl border border-accent/20 bg-accent-bg p-6 text-center">
          {isNewRecord && (
            <p className="text-xs font-black text-profit mb-1 animate-bounce-in">NEW RECORD!</p>
          )}
          <p className="text-[10px] font-bold uppercase tracking-widest text-accent">Final P&L</p>
          <p className={cn(
            "mt-2 text-4xl font-black tabular-nums",
            totalPnl >= 0 ? "text-profit" : "text-loss",
          )}>
            {signedCurrency(totalPnl)}
          </p>
        </div>

        <div className="mx-4 mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-surface-secondary p-3 text-center">
            <p className="text-[9px] uppercase text-text-muted">Trades</p>
            <p className="text-lg font-bold">{trades.length}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-secondary p-3 text-center">
            <p className="text-[9px] uppercase text-text-muted">Win Rate</p>
            <p className={cn("text-lg font-bold", winRate >= 0.5 ? "text-profit" : "text-loss")}>
              {(winRate * 100).toFixed(0)}%
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-secondary p-3 text-center">
            <p className="text-[9px] uppercase text-text-muted">Per Trade</p>
            <p className={cn("text-lg font-bold tabular-nums", totalPnl >= 0 ? "text-profit" : "text-loss")}>
              {trades.length > 0 ? signedCurrency(totalPnl / trades.length) : "$0"}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-secondary p-3 text-center">
            <p className="text-[9px] uppercase text-text-muted">Best Streak</p>
            <p className="text-lg font-bold text-accent">{bestCombo}W</p>
          </div>
        </div>

        {/* Trade list */}
        {trades.length > 0 && (
          <div className="mx-4 mt-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-text-primary">Trades</h3>
            {trades.map((t, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-border bg-surface-secondary px-3 py-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-text-muted font-bold">#{i + 1}</span>
                  <span className="text-xs font-medium">{t.asset}</span>
                  <span className={cn(
                    "rounded px-1.5 py-0.5 text-[9px] font-bold uppercase",
                    t.direction === "long" ? "bg-profit-bg text-profit" : "bg-loss-bg text-loss",
                  )}>
                    {t.direction}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {t.multiplier > 1 && (
                    <span className="text-[9px] font-bold text-accent">{t.multiplier}x</span>
                  )}
                  <span className={cn(
                    "text-xs font-semibold tabular-nums",
                    t.pnl > 0 ? "text-profit" : "text-loss",
                  )}>
                    {signedCurrency(t.pnl)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mx-4 mt-6 flex flex-col gap-3">
          <button
            onClick={handleStart}
            className="w-full rounded-xl bg-accent py-3.5 text-sm font-bold text-white transition-all hover:bg-accent/90 active:scale-[0.98]"
          >
            Play Again
          </button>
          <div className="flex gap-2">
            <ShareButton
              getText={() => speedShareText(totalPnl, trades.length, winRate, bestCombo, `${window.location.origin}/speed`)}
              className="flex-1 rounded-xl border border-border py-3.5 text-center text-sm font-medium text-text-secondary transition-all hover:bg-surface-secondary"
            >
              Share Results
            </ShareButton>
            <Link
              href="/play"
              className="flex-1 rounded-xl border border-border py-3.5 text-center text-sm font-medium text-text-secondary transition-all hover:bg-surface-secondary"
            >
              Free Play
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Playing
  return (
    <main className="flex h-dvh flex-col pb-safe-14">
      {/* Timer header */}
      <div className="flex shrink-0 items-center justify-between border-b border-border bg-surface-secondary/50 px-4 py-2">
        <div className="flex items-center gap-3">
          <div className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full font-mono text-lg font-black",
            timeLeft <= 10 ? "bg-loss/20 text-loss animate-pulse" : "bg-accent/20 text-accent",
          )}>
            {timeLeft}
          </div>
          <div>
            <h1 className="text-[9px] uppercase tracking-wider text-text-muted">Speed Round</h1>
            <p className="text-xs font-bold tabular-nums">
              Round {roundCount + 1}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {combo >= 1 && (
            <div className="text-right">
              <p className="text-[9px] uppercase tracking-wider text-text-muted">Next win</p>
              <p className="text-sm font-black text-accent animate-pulse tabular-nums">{winMultiplier}x</p>
            </div>
          )}
          <div className="text-right">
            <p className="text-[9px] uppercase tracking-wider text-text-muted">P&L</p>
            <p className={cn(
              "text-sm font-bold tabular-nums",
              totalPnl >= 0 ? "text-profit" : "text-loss",
            )}>
              {signedCurrency(totalPnl)}
            </p>
          </div>
        </div>
      </div>

      {/* Timer bar */}
      <div className="h-1 bg-border">
        <div
          className={cn(
            "h-full transition-all duration-1000 ease-linear",
            timeLeft <= 10 ? "bg-loss" : "bg-accent",
          )}
          style={{ width: `${(timeLeft / SPEED_ROUND_TIME) * 100}%` }}
        />
      </div>

      {/* Chart area */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {error && <ChartError message={error} onRetry={() => fetchChart()} />}

        {phase === "loading" && !error && (
          <div className="flex h-full items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-text-muted border-t-accent" />
          </div>
        )}

        {chart && phase !== "loading" && (
          <SwipeHandler enabled={phase === "viewing"} onSwipe={handleSwipe}>
            <div className="h-full px-1 pt-2 pb-2">
              <ChartReveal
                visibleCandles={chart.visibleCandles}
                hiddenCandles={chart.hiddenCandles}
                revealing={phase === "revealing"}
                onRevealComplete={handleRevealComplete}
                direction={direction}
                revealSpeed={4}
              />
            </div>
          </SwipeHandler>
        )}

        {/* Quick result flash */}
        {phase === "result" && result && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <div className={cn(
              "animate-scale-in rounded-2xl border bg-surface/90 px-8 py-4 text-center",
              result.isWin ? "border-profit/40" : "border-loss/40",
            )}>
              <p className={cn(
                "text-3xl font-black tabular-nums",
                result.isWin ? "text-profit" : "text-loss",
              )}>
                {signedCurrency(result.pnl)}
              </p>
              {combo >= 2 && result.isWin && (
                <p className="text-sm font-black text-accent mt-1 animate-bounce-in">
                  {combo} in a row!
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom controls. The minimum height keeps the chart still from loading to reveal */}
      <div className="flex min-h-20 shrink-0 flex-col justify-center border-t border-border bg-surface-secondary/30 px-4 py-3">
        {phase === "viewing" && (
          <DirectionButtons onPick={handleSwipe} />
        )}

        {(phase === "swiped" || phase === "revealing" || phase === "result") && (
          <div className="flex items-center justify-center py-4">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 animate-pulse rounded-full bg-accent" />
              <p className="text-sm font-medium text-text-secondary">
                {phase === "result" ? "Loading next..." : "Revealing..."}
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

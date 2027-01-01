"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Game } from "@/stores/game-store";
import { usePortfolioStore } from "@/stores/portfolio-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useChart } from "@/hooks/useChart";
import { useHydration } from "@/hooks/useHydration";
import { useGameKeys } from "@/hooks/useGameKeys";
import { useRecap } from "@/hooks/useRecap";
import { calculateTrade } from "@/lib/game/engine";
import { BET_FRACTION, STARTING_BALANCE } from "@/lib/game/constants";
import { calculateEMA } from "@/lib/indicators/ema";
import { calculateSMA } from "@/lib/indicators/sma";
import { calculateRSI } from "@/lib/indicators/rsi";
import { calculateMACD } from "@/lib/indicators/macd";
import { calculateBollinger } from "@/lib/indicators/bollinger";
import { calculateVWAP } from "@/lib/indicators/vwap";
import type { Direction, TradeResult as TradeResultType } from "@/types/trade";
import type { Asset, IndicatorData } from "@/types/chart";
import { TIMEFRAMES_BY_TYPE } from "@/lib/data/assets";
import { cn, formatCurrency } from "@/lib/utils";
import { DIFFICULTY_CONFIG } from "@/stores/settings-store";
import ChartReveal from "@/components/chart/ChartReveal";
import ChartError from "@/components/chart/ChartError";
import ChartSkeleton from "@/components/chart/ChartSkeleton";
import ChartOverlay from "@/components/chart/ChartOverlay";
import SwipeHandler from "@/components/game/SwipeHandler";
import DirectionButtons from "@/components/game/DirectionButtons";
import TradeSettings, { getBetAmount, isHighRisk } from "@/components/game/TradeSettings";
import TradeResult from "@/components/game/TradeResult";
import AssetPicker from "@/components/game/AssetPicker";
import TimeframePicker from "@/components/game/TimeframePicker";
import IndicatorSelector from "@/components/game/IndicatorSelector";
import { logConfidence } from "@/components/game/ConfidenceRating";

interface GameScreenProps {
  game: Game;
  balance: number;
  onTrade: (result: TradeResultType, betAmount: number) => void;
}

export default function GameScreen({ game, balance, onTrade }: GameScreenProps) {
  const hydrated = useHydration();
  const { chart: chartData, loading, error, fetchChart, prefetchNext } = useChart();
  const {
    phase, chart, direction, result,
    setChart, setLoading, submitSwipe, setRevealing, setResult, reset,
  } = game;

  const {
    selectedAsset, selectedTimeframe, enabledIndicators, revealSpeed,
    difficulty, betFraction, leverage,
    setSelectedAsset, setSelectedTimeframe, setRevealSpeed, setBetFraction, setLeverage,
  } = useSettingsStore();

  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [indicatorOpen, setIndicatorOpen] = useState(false);
  const [confidence, setConfidence] = useState(2);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [timeframesOpen, setTimeframesOpen] = useState(false);
  const streak = usePortfolioStore((s) => s.currentStreak);
  const { recap, reviewMarkers } = useRecap(chart, result);
  const bet = getBetAmount(balance, betFraction || BET_FRACTION, confidence);

  // Compute indicator data
  const { visibleIndicatorData, hiddenIndicatorData } = useMemo(() => {
    if (!chart) return { visibleIndicatorData: undefined, hiddenIndicatorData: undefined };
    const allCandles = [...chart.visibleCandles, ...chart.hiddenCandles];
    const splitIdx = chart.visibleCandles.length;
    // Averages also use the candles before the window, then drop those values
    const warmup = chart.warmupCandles ?? [];
    const closes = [...warmup, ...allCandles].map((c) => c.close);
    const trim = (values: (number | null)[]) => values.slice(warmup.length);
    const visible: IndicatorData = {};
    const hidden: IndicatorData = {};

    if (enabledIndicators.includes("volume")) {
      const volumes = allCandles.map((c) => c.volume ?? null);
      visible.volume = volumes.slice(0, splitIdx);
      hidden.volume = volumes.slice(splitIdx);
    }
    if (enabledIndicators.includes("vwap")) {
      const highs = allCandles.map((c) => c.high);
      const lows = allCandles.map((c) => c.low);
      const volumes = allCandles.map((c) => c.volume ?? null);
      const full = calculateVWAP(highs, lows, allCandles.map((c) => c.close), volumes);
      visible.vwap = full.slice(0, splitIdx);
      hidden.vwap = full.slice(splitIdx);
    }
    if (enabledIndicators.includes("ema9")) { const f = trim(calculateEMA(closes, 9)); visible.ema9 = f.slice(0, splitIdx); hidden.ema9 = f.slice(splitIdx); }
    if (enabledIndicators.includes("ema21")) { const f = trim(calculateEMA(closes, 21)); visible.ema21 = f.slice(0, splitIdx); hidden.ema21 = f.slice(splitIdx); }
    if (enabledIndicators.includes("sma50")) { const f = trim(calculateSMA(closes, 50)); visible.sma50 = f.slice(0, splitIdx); hidden.sma50 = f.slice(splitIdx); }
    if (enabledIndicators.includes("sma200")) { const f = trim(calculateSMA(closes, 200)); visible.sma200 = f.slice(0, splitIdx); hidden.sma200 = f.slice(splitIdx); }
    if (enabledIndicators.includes("rsi")) { const f = trim(calculateRSI(closes)); visible.rsi = f.slice(0, splitIdx); hidden.rsi = f.slice(splitIdx); }
    if (enabledIndicators.includes("macd")) {
      const m = calculateMACD(closes);
      const f = { macd: trim(m.macd), signal: trim(m.signal), histogram: trim(m.histogram) };
      visible.macd = { macd: f.macd.slice(0, splitIdx), signal: f.signal.slice(0, splitIdx), histogram: f.histogram.slice(0, splitIdx) };
      hidden.macd = { macd: f.macd.slice(splitIdx), signal: f.signal.slice(splitIdx), histogram: f.histogram.slice(splitIdx) };
    }
    if (enabledIndicators.includes("bollinger")) {
      const b = calculateBollinger(closes);
      const f = { upper: trim(b.upper), middle: trim(b.middle), lower: trim(b.lower) };
      visible.bollinger = { upper: f.upper.slice(0, splitIdx), middle: f.middle.slice(0, splitIdx), lower: f.lower.slice(0, splitIdx) };
      hidden.bollinger = { upper: f.upper.slice(splitIdx), middle: f.middle.slice(splitIdx), lower: f.lower.slice(splitIdx) };
    }
    return { visibleIndicatorData: visible, hiddenIndicatorData: hidden };
  }, [chart, enabledIndicators]);

  // Runs again whenever the asset, timeframe or difficulty changes
  const loadChart = useCallback(() => {
    if (!hydrated) return; // wait for the saved settings
    const params: { asset?: string; timeframe?: string; visible?: number; hidden?: number } = {};
    if (selectedAsset) params.asset = selectedAsset.symbol;
    if (selectedTimeframe) params.timeframe = selectedTimeframe;
    if (difficulty) {
      const config = DIFFICULTY_CONFIG[difficulty];
      params.visible = config.visible;
      params.hidden = config.hidden;
    }
    fetchChart(Object.keys(params).length > 0 ? params : undefined);
  }, [fetchChart, selectedAsset, selectedTimeframe, difficulty, hydrated]);

  useEffect(() => { loadChart(); }, [loadChart]);
  useEffect(() => { if (chartData && !loading) setChart(chartData); }, [chartData, loading, setChart]);
  useEffect(() => { if (loading) setLoading(); }, [loading, setLoading]);

  useEffect(() => {
    if (phase === "swiped") {
      const timer = setTimeout(() => setRevealing(), 200);
      prefetchNext();
      return () => clearTimeout(timer);
    }
  }, [phase, setRevealing, prefetchNext]);

  const handleSwipe = useCallback((dir: Direction) => {
    if (phase !== "viewing") return;
    setTimeframesOpen(false);
    submitSwipe(dir);
  }, [phase, submitSwipe]);

  const handleRevealComplete = useCallback(() => {
    if (!chart || !direction) return;
    if (chart.visibleCandles.length === 0 || chart.hiddenCandles.length === 0) return;
    const entryPrice = chart.visibleCandles[chart.visibleCandles.length - 1].close;
    const exitPrice = chart.hiddenCandles[chart.hiddenCandles.length - 1].close;
    const tradeResult = calculateTrade({ direction, leverage, entryPrice, exitPrice, betAmount: bet });
    setResult(tradeResult);
    onTrade(tradeResult, bet);
    logConfidence(confidence, tradeResult.isWin);
  }, [chart, direction, leverage, bet, confidence, setResult, onTrade]);

  const handleNext = useCallback(() => {
    reset();
    setConfidence(2);
    loadChart();
  }, [reset, loadChart]);

  const handleAssetSelect = useCallback((asset: Asset | null) => {
    setSelectedAsset(asset);
    if (asset && selectedTimeframe && !TIMEFRAMES_BY_TYPE[asset.type].includes(selectedTimeframe)) {
      setSelectedTimeframe(null);
    }
  }, [setSelectedAsset, setSelectedTimeframe, selectedTimeframe]);

  useGameKeys({
    onPick: phase === "viewing" ? handleSwipe : undefined,
    onNext: phase === "result" ? handleNext : undefined,
  });

  const isBankrupt = hydrated && balance < 100;

  return (
    <div className="flex h-full flex-col">
      {/* Bankruptcy warning */}
      {isBankrupt && phase === "viewing" && (
        <div className="shrink-0 bg-loss/10 border-b border-loss/20 px-4 py-1.5 text-center">
          <p className="text-[10px] font-bold text-loss">
            Low balance!{" "}
            <button
              onClick={() => { if (confirm(`Reset to $${STARTING_BALANCE.toLocaleString()}?`)) usePortfolioStore.getState().resetPortfolio(); }}
              className="underline hover:no-underline"
            >Reset</button>
          </p>
        </div>
      )}

      {/* Chart area — takes all available space */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* The skeleton is random, so it cannot be part of the prerendered page */}
        {hydrated && phase === "loading" && !error && <ChartSkeleton />}

        {error && <ChartError message={error} onRetry={handleNext} />}

        {chart && phase !== "loading" && (
          <>
            <ChartOverlay
              asset={chart.asset}
              timeframe={chart.timeframe}
              onAssetClick={phase === "viewing" ? () => setAssetPickerOpen(true) : undefined}
              onTimeframeClick={phase === "viewing" ? () => setTimeframesOpen((open) => !open) : undefined}
              candles={chart.visibleCandles}
              onIndicatorsClick={phase === "viewing" ? () => setIndicatorOpen(true) : undefined}
            >
              {phase === "viewing" && timeframesOpen && (
                <TimeframePicker
                  value={hydrated ? selectedTimeframe : null}
                  onChange={(tf) => { setTimeframesOpen(false); setSelectedTimeframe(tf); }}
                  assetType={chart.asset.type}
                />
              )}
            </ChartOverlay>

            <SwipeHandler enabled={phase === "viewing"} onSwipe={handleSwipe}>
              <div className="h-full px-1 pt-12 pb-2">
                <ChartReveal
                  visibleCandles={chart.visibleCandles}
                  hiddenCandles={chart.hiddenCandles}
                  revealing={phase === "revealing"}
                  onRevealComplete={handleRevealComplete}
                  direction={direction}
                  leverage={leverage}
                  enabledIndicators={hydrated ? enabledIndicators : []}
                  visibleIndicatorData={visibleIndicatorData}
                  hiddenIndicatorData={hiddenIndicatorData}
                  revealSpeed={hydrated ? revealSpeed : 1}
                  reviewMarkers={reviewMarkers}
                />
              </div>
            </SwipeHandler>
          </>
        )}
      </div>

      {/* Bottom controls. The minimum height keeps the chart still from loading to reveal */}
      <div className="flex min-h-24 shrink-0 flex-col justify-center border-t border-border bg-surface-secondary/30 px-4 py-3">
        {phase === "viewing" && (
          <div className="mx-auto w-full max-w-md">
            {/* The padding makes it hard to hit a trade button by mistake */}
            <button
              onClick={() => setSettingsOpen(true)}
              className="-mt-2 flex w-full items-center justify-between py-2 text-xs text-text-secondary"
            >
              <span>
                Bet{" "}
                <b className={cn("tabular-nums", isHighRisk(balance, bet, leverage) ? "text-loss" : "text-text-primary")}>
                  {formatCurrency(bet)}
                </b>
                {" · "}<b className="text-text-primary">{leverage}x</b> leverage
              </span>
              <span className="font-bold text-accent">Change</span>
            </button>
            <DirectionButtons onPick={handleSwipe} />
          </div>
        )}

        {(phase === "swiped" || phase === "revealing") && (
          <div className="mx-auto flex w-full max-w-md items-center justify-between">
            <p className="flex items-center gap-2 text-xs text-text-secondary">
              <span className={cn(
                "rounded px-2 py-0.5 text-[10px] font-black uppercase",
                direction === "long" ? "bg-profit/20 text-profit" : "bg-loss/20 text-loss",
              )}>
                {direction}
              </span>
              <span>Bet <b className="tabular-nums text-text-primary">{formatCurrency(bet)}</b></span>
            </p>
            <div role="group" aria-label="Reveal speed" className="flex items-center gap-1">
              <span className="mr-1 hidden text-xs text-text-muted min-[360px]:inline">Speed</span>
              {([1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setRevealSpeed(s)}
                  aria-label={`Reveal speed ${s}x`}
                  aria-pressed={revealSpeed === s}
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs font-bold transition-all",
                    revealSpeed === s ? "bg-accent text-white" : "bg-surface-tertiary text-text-muted",
                  )}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "result" && result && recap && chart && (
          <TradeResult asset={chart.asset} result={result} recap={recap} streak={streak} onNext={handleNext} />
        )}
      </div>

      {/* Modals */}
      <AssetPicker open={assetPickerOpen} onClose={() => setAssetPickerOpen(false)} onSelect={handleAssetSelect} selectedAsset={hydrated ? selectedAsset : null} />
      <TradeSettings
        open={settingsOpen && phase === "viewing"}
        onClose={() => setSettingsOpen(false)}
        balance={balance}
        betFraction={betFraction || BET_FRACTION}
        onBetFractionChange={setBetFraction}
        leverage={leverage}
        onLeverageChange={setLeverage}
        confidence={confidence}
        onConfidenceChange={setConfidence}
      />
      <IndicatorSelector open={indicatorOpen} onClose={() => setIndicatorOpen(false)} />
    </div>
  );
}

"use client";

import { useState, useCallback, useEffect } from "react";
import GameScreen from "@/components/game/GameScreen";
import PortfolioBar from "@/components/portfolio/PortfolioBar";
import TutorialOverlay from "@/components/game/TutorialOverlay";
import AchievementToast from "@/components/game/AchievementToast";
import Confetti from "@/components/game/Confetti";
import KeyboardHelp from "@/components/game/KeyboardHelp";
import StreakMilestone from "@/components/game/StreakMilestone";
import QuickStats from "@/components/portfolio/QuickStats";
import SessionSummary from "@/components/game/SessionSummary";
import PortfolioMilestone from "@/components/game/PortfolioMilestone";
import MiniRecap from "@/components/game/MiniRecap";
import { usePortfolioStore } from "@/stores/portfolio-store";
import { useAchievementsStore } from "@/stores/achievements-store";
import { useHydration } from "@/hooks/useHydration";
import { useAuth } from "@/hooks/useAuth";
import { useGame } from "@/stores/game-store";
import { STARTING_BALANCE } from "@/lib/game/constants";
import { checkAchievements } from "@/lib/achievements";
import type { TradeResult } from "@/types/trade";

export default function PlayPage() {
  const hydrated = useHydration();
  const { user } = useAuth();
  const portfolio = usePortfolioStore();
  const { balance, totalPnl, totalTrades, currentStreak, recordTrade } = portfolio;
  const { addUnlocked } = useAchievementsStore();
  const game = useGame();
  const { chart } = game;
  const [flash, setFlash] = useState<"profit" | "loss" | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [confettiIntensity, setConfettiIntensity] = useState<"low" | "medium" | "high">("medium");
  const [quickStatsOpen, setQuickStatsOpen] = useState(false);

  const currentBalance = hydrated ? balance : STARTING_BALANCE;

  // Show tutorial on first visit
  useEffect(() => {
    if (!hydrated) return;
    const seen = localStorage.getItem("swipetrade-tutorial-seen");
    if (!seen && totalTrades === 0) {
      setShowTutorial(true);
    }
  }, [hydrated, totalTrades]);

  const handleTutorialComplete = useCallback(() => {
    setShowTutorial(false);
    localStorage.setItem("swipetrade-tutorial-seen", "true");
  }, []);

  const handleTrade = useCallback(
    ({ direction, leverage, entryPrice, exitPrice, pnl }: TradeResult, betAmount: number) => {
      if (!chart) return;

      const tradeData = {
        asset: chart.asset.symbol,
        assetType: chart.asset.type,
        timeframe: chart.timeframe,
        direction,
        leverage,
        entryPrice,
        exitPrice,
        betAmount,
        pnl,
        isDailyChallenge: false,
      };

      recordTrade(tradeData);

      if (user) {
        fetch("/api/trade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(tradeData),
        }).catch(() => {});
      }

      setFlash(pnl > 0 ? "profit" : "loss");
      setTimeout(() => setFlash(null), 600);

      setTimeout(() => {
        const state = usePortfolioStore.getState();
        const ctx = {
          balance: state.balance,
          totalTrades: state.totalTrades,
          winningTrades: state.winningTrades,
          totalPnl: state.totalPnl,
          bestTrade: state.bestTrade,
          worstTrade: state.worstTrade,
          currentStreak: state.currentStreak,
          bestStreak: state.bestStreak,
          trades: state.trades,
        };
        const newAchievements = checkAchievements(ctx, useAchievementsStore.getState().unlocked);
        if (newAchievements.length > 0) {
          addUnlocked(newAchievements);
        }
      }, 100);

      if (pnl >= 200) {
        setConfettiIntensity(pnl >= 1000 ? "high" : pnl >= 500 ? "medium" : "low");
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 3000);
      }
    },
    [chart, recordTrade, user, addUnlocked],
  );

  return (
    <main className="flex h-dvh flex-col pb-safe-14">
      {/* Overlays — these are absolute/fixed positioned, don't affect layout */}
      {showTutorial && <TutorialOverlay onComplete={handleTutorialComplete} />}
      <AchievementToast />
      <Confetti active={showConfetti} intensity={confettiIntensity} />
      <StreakMilestone />
      <SessionSummary />
      <PortfolioMilestone />
      <MiniRecap phase={game.phase} />
      <KeyboardHelp />
      <QuickStats open={quickStatsOpen} onClose={() => setQuickStatsOpen(false)} />

      {/* Header — compact portfolio bar */}
      <PortfolioBar
        balance={currentBalance}
        totalPnl={hydrated ? totalPnl : 0}
        streak={hydrated ? currentStreak : 0}
        flash={flash}
        onBalanceTap={hydrated && totalTrades > 0 ? () => setQuickStatsOpen((open) => !open) : undefined}
      />

      {/* Game — takes ALL remaining space */}
      <div className="min-h-0 flex-1">
        <GameScreen game={game} balance={currentBalance} onTrade={handleTrade} />
      </div>
    </main>
  );
}

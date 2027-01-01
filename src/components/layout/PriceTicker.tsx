"use client";

import { useEffect, useRef } from "react";
import { useQuotes } from "@/hooks/useQuotes";
import { cn, formatPrice } from "@/lib/utils";

export default function PriceTicker() {
  const items = useQuotes();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll animation
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let animId: number;
    let scrollPos = 0;
    const speed = 0.5; // px per frame

    const animate = () => {
      scrollPos += speed;
      if (scrollPos >= el.scrollWidth / 2) {
        scrollPos = 0;
      }
      el.scrollLeft = scrollPos;
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [items]);

  if (!items || items.length === 0) return null;

  // Duplicate items for infinite scroll effect
  const tickerItems = [...items, ...items];

  return (
    <div className="w-full overflow-hidden border-b border-border/50 bg-surface/80 backdrop-blur-sm">
      <div
        ref={scrollRef}
        className="flex items-center gap-6 whitespace-nowrap overflow-hidden py-1 px-2"
        style={{ scrollBehavior: "auto" }}
      >
        {tickerItems.map((item, i) => (
          <div key={`${item.symbol}-${i}`} className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-bold text-text-secondary">{item.symbol}</span>
            <span className="text-[10px] font-mono tabular-nums text-text-primary">
              ${formatPrice(item.price)}
            </span>
            <span className={cn(
              "text-[9px] font-bold tabular-nums",
              item.change >= 0 ? "text-profit" : "text-loss",
            )}>
              {item.change >= 0 ? "+" : ""}{item.change.toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

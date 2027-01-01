"use client";

import { useState, useEffect } from "react";

function getMarketStatus(): { us: boolean; crypto: boolean; label: string } {
  // Read the clock in New York so that daylight saving time is handled
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const minutes = Number(part("hour")) * 60 + Number(part("minute"));

  // Crypto is 24/7
  const crypto = true;

  // US market: Mon-Fri, 9:30 AM - 4:00 PM ET
  const isWeekday = !["Sat", "Sun"].includes(part("weekday"));
  const us = isWeekday && minutes >= 570 && minutes < 960;

  const label = us ? "US Open" : isWeekday ? "US Closed" : "Weekend";

  return { us, crypto, label };
}

export default function MarketStatus() {
  const [status, setStatus] = useState<{ us: boolean; crypto: boolean; label: string } | null>(null);

  useEffect(() => {
    setStatus(getMarketStatus());
    const interval = setInterval(() => setStatus(getMarketStatus()), 60000);
    return () => clearInterval(interval);
  }, []);

  if (!status) return null;

  return (
    <div className="flex items-center gap-2 text-[9px]">
      <div className="flex items-center gap-1">
        <div className={`h-1.5 w-1.5 rounded-full ${status.us ? "bg-profit animate-pulse" : "bg-text-muted/30"}`} />
        <span className="text-text-muted">{status.label}</span>
      </div>
      <div className="flex items-center gap-1">
        <div className="h-1.5 w-1.5 rounded-full bg-profit animate-pulse" />
        <span className="text-text-muted">Crypto 24/7</span>
      </div>
    </div>
  );
}

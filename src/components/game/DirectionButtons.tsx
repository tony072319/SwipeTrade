import type { Direction } from "@/types/trade";

interface DirectionButtonsProps {
  onPick: (direction: Direction) => void;
}

export default function DirectionButtons({ onPick }: DirectionButtonsProps) {
  return (
    <div className="mx-auto flex w-full max-w-md gap-2">
      <button
        onClick={() => onPick("short")}
        className="flex-1 rounded-xl border border-loss/20 bg-loss/10 py-3 text-sm font-black text-loss transition-all hover:bg-loss/20 active:scale-[0.98]"
      >
        ← SHORT
      </button>
      <button
        onClick={() => onPick("long")}
        className="flex-1 rounded-xl border border-profit/20 bg-profit/10 py-3 text-sm font-black text-profit transition-all hover:bg-profit/20 active:scale-[0.98]"
      >
        LONG →
      </button>
    </div>
  );
}

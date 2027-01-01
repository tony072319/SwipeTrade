interface ChartErrorProps {
  message: string;
  onRetry: () => void;
}

export default function ChartError({ message, onRetry }: ChartErrorProps) {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 px-6 text-center">
        <p className="text-sm text-loss">{message}</p>
        <button onClick={onRetry} className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white">
          Try Again
        </button>
      </div>
    </div>
  );
}

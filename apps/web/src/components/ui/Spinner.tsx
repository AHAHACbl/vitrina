import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const spinnerSizeClasses = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-9 w-9",
};

export function Spinner({ size = "md", className }: SpinnerProps) {
  return (
    <Loader2
      aria-label="Загрузка"
      className={cn(
        "animate-spin text-brand-600",
        spinnerSizeClasses[size],
        className,
      )}
    />
  );
}

export interface PageLoaderProps {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

export function PageLoader({
  label = "Загрузка данных...",
  fullScreen = false,
  className,
}: PageLoaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-slate-500",
        fullScreen ? "min-h-screen bg-slate-50/50" : "min-h-[280px] w-full py-12",
        className,
      )}
    >
      <Spinner size="lg" />
      <p className="text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}

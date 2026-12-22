import React from "react";
import { cn } from "@/lib/cn";

export interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: string;
  delta?: string;
  deltaType?: "positive" | "negative" | "neutral";
  icon?: React.ReactNode;
  className?: string;
}

const deltaColors = {
  positive: "bg-[#CDFEE1] text-[#0C5132]",
  negative: "bg-[#FEE9E8] text-[#8E1F0B]",
  neutral: "bg-[#F1F1F1] text-[#616161]",
};

export function StatCard({
  title,
  value,
  subtitle,
  delta,
  deltaType = "neutral",
  icon,
  className,
}: StatCardProps) {
  return (
    <div
      data-ui="stat"
      className={cn(
        "rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_0_0_rgba(0,0,0,0.05)] transition-shadow duration-150 hover:shadow-[0_2px_6px_0_rgba(0,0,0,0.06),0_1px_0_0_rgba(0,0,0,0.05)] sm:p-5",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-block border-b border-dashed border-[#D4D4D4] pb-0.5 text-[12.5px] font-medium leading-tight text-[#616161]">
            {title}
          </p>
        </div>
        {icon ? (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[#EBEBEB] bg-[#F7F7F7] text-[#4A4A4A]">
            {icon}
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-baseline gap-2">
        <div className="font-sans text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#303030] tabular-nums">
          {value}
        </div>
        {delta ? (
          <span
            className={cn(
              "inline-flex items-center rounded-[6px] px-1.5 py-0.5 text-[11.5px] font-medium leading-none tabular-nums",
              deltaColors[deltaType],
            )}
          >
            {delta}
          </span>
        ) : null}
      </div>

      {subtitle ? (
        <p className="mt-1.5 text-[12px] leading-snug text-[#616161]">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

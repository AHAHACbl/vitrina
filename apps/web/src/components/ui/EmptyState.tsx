import React from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[12px] border border-[#E3E3E3] bg-white px-6 py-12 text-center shadow-[0_1px_0_0_rgba(0,0,0,0.05)]",
        className,
      )}
    >
      {icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#F1F1F1] text-[#4A4A4A] ring-1 ring-inset ring-black/[0.04]">
          {icon}
        </div>
      ) : null}
      <h3 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[#303030]">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[#616161]">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {action}
        </div>
      ) : null}
    </div>
  );
}

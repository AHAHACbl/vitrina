"use client";

import React from "react";
import { cn } from "@/lib/cn";

export interface TabItem {
  id: string;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: readonly TabItem[];
  value: string;
  onChange: (id: string) => void;
  variant?: "underline" | "pills";
  className?: string;
}

export function Tabs({
  items,
  value,
  onChange,
  variant = "underline",
  className,
}: TabsProps) {
  function move(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const tabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]:not(:disabled)',
      ),
    );
    if (!tabs.length) return;
    const index = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (index === -1) return;
    event.preventDefault();
    const dest =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (index + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) %
            tabs.length;
    tabs[dest]?.focus();
    tabs[dest]?.click();
  }
  if (variant === "pills") {
    return (
      <div
        role="tablist"
        onKeyDown={move}
        className={cn(
          "inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-[#E3E3E3]/80 bg-[#F1F1F1] p-1",
          className,
        )}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              tabIndex={active ? 0 : -1}
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => onChange(item.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#303030]/20 disabled:pointer-events-none disabled:opacity-50",
                active
                  ? "bg-white font-medium text-[#303030] shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                  : "font-medium text-[#616161] hover:bg-[#EBEBEB]/70 hover:text-[#303030]",
              )}
            >
              {item.icon ? (
                <span
                  className={cn(
                    "shrink-0 transition-colors",
                    active ? "text-[#303030]" : "text-[#616161]",
                  )}
                >
                  {item.icon}
                </span>
              ) : null}
              <span>{item.label}</span>
              {item.badge !== undefined ? (
                <span
                  className={cn(
                    "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums",
                    active
                      ? "bg-[#E3E3E3] text-[#303030]"
                      : "bg-[#E3E3E3]/80 text-[#616161]",
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      onKeyDown={move}
      className={cn(
        "flex items-center gap-1 overflow-x-auto border-b border-[#E3E3E3]",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className="group relative inline-flex shrink-0 items-center whitespace-nowrap pt-1 pb-2 text-[13px] transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
          >
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 transition-colors",
                active
                  ? "font-semibold text-[#303030]"
                  : "font-medium text-[#616161] group-hover:bg-[#EBEBEB]/70 group-hover:text-[#303030]",
              )}
            >
              {item.icon ? (
                <span
                  className={cn(
                    "shrink-0 transition-colors",
                    active
                      ? "text-[#303030]"
                      : "text-[#616161] group-hover:text-[#303030]",
                  )}
                >
                  {item.icon}
                </span>
              ) : null}
              <span>{item.label}</span>
              {item.badge !== undefined ? (
                <span
                  className={cn(
                    "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums",
                    active
                      ? "bg-[#E3E3E3] text-[#303030]"
                      : "bg-[#E3E3E3]/80 text-[#616161] group-hover:bg-[#DCDCDC] group-hover:text-[#303030]",
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </span>
            {active ? (
              <span className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-full bg-[#303030]" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

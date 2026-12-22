import React from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export function Card({ className, hoverable = false, ...props }: CardProps) {
  return (
    <div
      data-ui="card"
      className={cn(
        "rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_0_0_rgba(0,0,0,0.05),0_1px_2px_0_rgba(0,0,0,0.04)]",
        hoverable &&
          "transition-all duration-150 hover:border-[#CCCCCC] hover:shadow-[0_2px_6px_0_rgba(0,0,0,0.06),0_1px_0_0_rgba(0,0,0,0.06)]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col space-y-1 border-b border-[#EBEBEB] px-4 pt-4 pb-3.5 sm:px-5 sm:pt-5 sm:pb-4",
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "font-sans text-[14px] font-semibold leading-snug tracking-[-0.01em] text-[#303030]",
        className,
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-[13px] leading-relaxed text-[#616161]", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-4 sm:p-5", className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-b-[12px] border-t border-[#EBEBEB] bg-[#FAFAFA] px-4 py-3.5 sm:px-5",
        className,
      )}
      {...props}
    />
  );
}

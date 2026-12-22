"use client";

import React, { useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
  wrapperClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      label,
      hint,
      error,
      leftAddon,
      rightAddon,
      className,
      wrapperClassName,
      id: providedId,
      required,
      ...props
    },
    ref,
  ) {
    const autoId = useId();
    const id = providedId ?? autoId;

    return (
      <div className={cn("w-full space-y-1.5", wrapperClassName)}>
        {label ? (
          <label
            htmlFor={id}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
            {required ? <span className="text-rose-500 ml-0.5">*</span> : null}
          </label>
        ) : null}

        <div className="relative flex items-center">
          {leftAddon ? (
            <div className="pointer-events-none absolute left-3 flex items-center text-slate-400">
              {leftAddon}
            </div>
          ) : null}

          <input
            ref={ref}
            id={id}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error || hint ? id + "-message" : undefined}
            className={cn(
              "flex h-10 w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500",
              error
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-slate-200 hover:border-slate-300 focus:border-brand-500 focus:ring-brand-500/20",
              Boolean(leftAddon) && "pl-9",
              Boolean(rightAddon) && "pr-10",
              className,
            )}
            {...props}
          />

          {rightAddon ? (
            <div className="absolute right-3 flex items-center text-slate-400">
              {rightAddon}
            </div>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            id={id + "-message"}
            className="text-xs font-medium text-rose-600"
          >
            {error}
          </p>
        ) : hint ? (
          <p id={id + "-message"} className="text-xs text-slate-500">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
  wrapperClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      label,
      hint,
      error,
      className,
      wrapperClassName,
      id: providedId,
      required,
      rows = 3,
      ...props
    },
    ref,
  ) {
    const autoId = useId();
    const id = providedId ?? autoId;

    return (
      <div className={cn("w-full space-y-1.5", wrapperClassName)}>
        {label ? (
          <label
            htmlFor={id}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
            {required ? <span className="text-rose-500 ml-0.5">*</span> : null}
          </label>
        ) : null}

        <textarea
          ref={ref}
          id={id}
          rows={rows}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error || hint ? id + "-message" : undefined}
          className={cn(
            "flex w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 resize-y",
            error
              ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
              : "border-slate-200 hover:border-slate-300 focus:border-brand-500 focus:ring-brand-500/20",
            className,
          )}
          {...props}
        />

        {error ? (
          <p
            role="alert"
            id={id + "-message"}
            className="text-xs font-medium text-rose-600"
          >
            {error}
          </p>
        ) : hint ? (
          <p id={id + "-message"} className="text-xs text-slate-500">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options?: readonly SelectOption[];
  placeholder?: string;
  wrapperClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      label,
      hint,
      error,
      options,
      placeholder,
      className,
      wrapperClassName,
      id: providedId,
      required,
      style,
      children,
      ...props
    },
    ref,
  ) {
    const autoId = useId();
    const id = providedId ?? autoId;

    return (
      <div className={cn("w-full space-y-1.5", wrapperClassName)}>
        {label ? (
          <label
            htmlFor={id}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
            {required ? <span className="text-rose-500 ml-0.5">*</span> : null}
          </label>
        ) : null}

        <div className="relative">
          <select
            ref={ref}
            id={id}
            required={required}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error || hint ? id + "-message" : undefined}
            className={cn(
              "vitrina-select h-10 w-full overflow-hidden appearance-none bg-none rounded-lg border bg-white pl-3.5 pr-9 py-2 text-sm text-slate-900 truncate transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500",
              error
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-slate-200 hover:border-slate-300 focus:border-brand-500 focus:ring-brand-500/20",
              className,
            )}
            style={{
              WebkitAppearance: "none",
              MozAppearance: "none",
              appearance: "none",
              backgroundImage: "none",
              ...style,
            }}
            {...props}
          >
            {placeholder ? (
              <option value="" disabled={required}>
                {placeholder}
              </option>
            ) : null}
            {options
              ? options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    disabled={opt.disabled}
                  >
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>

        {error ? (
          <p
            role="alert"
            id={id + "-message"}
            className="text-xs font-medium text-rose-600"
          >
            {error}
          </p>
        ) : hint ? (
          <p id={id + "-message"} className="text-xs text-slate-500">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

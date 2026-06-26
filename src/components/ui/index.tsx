"use client";
import React from "react";

// ─── cn helper ────────────────────────────────────────────
export function cn(...classes: (string | undefined | false | null)[]) {
  return classes.filter(Boolean).join(" ");
}

// ─── Button ───────────────────────────────────────────────
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize    = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const btnBase =
  "inline-flex items-center justify-center gap-2 font-medium rounded-[var(--r-md)] transition-all duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed select-none";

const btnVariants: Record<ButtonVariant, string> = {
  primary:   "bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] shadow-sm",
  secondary: "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 active:scale-[0.98] shadow-sm",
  ghost:     "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger:    "bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.98] shadow-sm",
};

const btnSizes: Record<ButtonSize, string> = {
  sm: "h-7 px-3 text-xs",
  md: "h-9 px-4 text-sm",
  lg: "h-10 px-5 text-sm",
};

export function Button({ variant = "primary", size = "md", loading, children, className, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={cn(btnBase, btnVariants[variant], btnSizes[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
        </svg>
      )}
      {children}
    </button>
  );
}

// ─── Input ────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

// ─── Input Corrigé ────────────────────────────────────────
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ label, error, hint, id, className, ...props }, ref) => {
      const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");
      
      return (
        <div className="flex flex-col gap-1.5">
          {label && (
            <label htmlFor={inputId} className="text-xs font-medium text-slate-700">
              {label}
            </label>
          )}
          <input
            id={inputId}
            ref={ref} // Connexion pour react-hook-form
            className={cn(
              "h-9 w-full rounded-[var(--r-md)] border px-3 text-sm bg-white text-slate-900 placeholder:text-slate-400 transition-colors",
              "focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent",
              error ? "border-rose-400 bg-rose-50" : "border-slate-200 hover:border-slate-300",
              className
            )}
            {...props}
          />
          {error && <p className="text-xs text-rose-600">{error}</p>}
          {hint && !error && <p className="text-xs text-slate-400">{hint}</p>}
        </div>
      );
    }
  );
  Input.displayName = "Input";

// ─── Badge ────────────────────────────────────────────────
type BadgeColor = "gray" | "indigo" | "emerald" | "amber" | "rose" | "blue";

const badgeColors: Record<BadgeColor, string> = {
  gray:    "bg-slate-100 text-slate-600",
  indigo:  "bg-indigo-50 text-indigo-700",
  emerald: "bg-emerald-50 text-emerald-700",
  amber:   "bg-amber-50 text-amber-700",
  rose:    "bg-rose-50 text-rose-700",
  blue:    "bg-blue-50 text-blue-700",
};

export function Badge({ color = "gray", children, className }: { color?: BadgeColor; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium", badgeColors[color], className)}>
      {children}
    </span>
  );
}

// ─── Card ─────────────────────────────────────────────────
export function Card({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("bg-white rounded-[var(--r-lg)] border border-slate-200", className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("px-5 py-4 border-b border-slate-100", className)}>{children}</div>;
}

export function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("px-5 py-4", className)}>{children}</div>;
}

// ─── Modal ────────────────────────────────────────────────
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-[var(--r-xl)] shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-150">
        {title && <h2 className="text-base font-semibold text-slate-900 mb-4">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

// ─── EmptyState ───────────────────────────────────────────
export function EmptyState({ icon: Icon, title, description, action }: {
  icon: React.ElementType;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-11 h-11 rounded-[var(--r-lg)] bg-slate-100 flex items-center justify-center mb-3">
        <Icon className="w-5 h-5 text-slate-400" />
      </div>
      <p className="font-medium text-slate-800 text-sm">{title}</p>
      {description && <p className="text-xs text-slate-400 mt-1 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ─── PageHeader ───────────────────────────────────────────
export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between mb-7">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">{title}</h1>
        {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
      </div>
      {action}
    </div>
  );
}

// ─── StatusDot ────────────────────────────────────────────
export function StatusDot({ color }: { color: "green" | "amber" | "red" | "gray" | "blue" }) {
  const colors = { green: "bg-emerald-500", amber: "bg-amber-400", red: "bg-rose-500", gray: "bg-slate-300", blue: "bg-blue-500" };
  return <span className={cn("inline-block w-1.5 h-1.5 rounded-full", colors[color])} />;
}

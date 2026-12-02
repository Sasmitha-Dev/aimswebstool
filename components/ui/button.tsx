import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

const variantStyles = {
  primary:
    "bg-[#4F46E5] text-white hover:bg-[#4338CA] border border-transparent shadow-xs",
  secondary:
    "bg-slate-900 text-white hover:bg-slate-800 border border-transparent",
  outline:
    "bg-white text-[#0F172A] border border-[#E2E8F0] hover:bg-slate-50",
  ghost: "bg-transparent text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]",
  danger:
    "bg-rose-600 text-white hover:bg-rose-700 border border-transparent",
};

const sizeStyles = {
  sm: "h-8 px-3 text-xs rounded-md",
  md: "h-9 px-4 text-sm rounded-lg",
  lg: "h-11 px-5 text-sm rounded-lg",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

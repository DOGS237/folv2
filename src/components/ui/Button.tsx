import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "../../lib/utils";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass";
  size?: "sm" | "md" | "lg" | "icon";
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex w-full items-center justify-center whitespace-nowrap rounded-2xl font-medium transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold-500 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
          {
            "bg-gradient-to-r from-gold-400 to-gold-500 text-white shadow-[0_0_15px_rgba(250,204,21,0.4)] hover:shadow-[0_0_25px_rgba(250,204,21,0.6)]":
              variant === "primary",
            "bg-slate-100 text-slate-800 hover:bg-slate-200":
              variant === "secondary",
            "border border-slate-300 bg-transparent text-slate-700 hover:bg-slate-50":
              variant === "outline",
            "hover:bg-slate-100 text-slate-600": variant === "ghost",
            "glass-panel text-slate-800 hover:bg-white": variant === "glass",
            "h-10 px-4 py-2 text-sm": size === "sm",
            "h-12 px-6 py-3 text-base": size === "md",
            "h-14 px-8 py-4 text-lg": size === "lg",
            "h-12 w-12": size === "icon",
          },
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button };

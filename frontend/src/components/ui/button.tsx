import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50 dark:focus-visible:ring-cyan-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'relative overflow-hidden bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-500 dark:via-violet-500 dark:to-cyan-500 text-white shadow-[0_4px_16px_rgba(79,70,229,0.28),inset_0_1px_0_rgba(255,255,255,0.22)] dark:shadow-[0_4px_20px_rgba(99,102,241,0.35),inset_0_1px_0_rgba(255,255,255,0.22)] hover:brightness-110 border border-indigo-500/30 dark:border-white/15',
        destructive:
          'bg-rose-600 text-white border border-rose-500/30 shadow-[0_4px_14px_rgba(225,29,72,0.2)] hover:bg-rose-500',
        outline:
          'border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 hover:border-indigo-300 hover:text-slate-900 dark:border-slate-400/20 dark:bg-[#0D1022]/80 dark:text-slate-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] dark:hover:bg-slate-800/70 dark:hover:border-cyan-400/35 dark:hover:text-white',
        secondary:
          'bg-slate-100 text-slate-800 border border-slate-200/80 hover:bg-slate-200/70 dark:bg-slate-800/85 dark:text-slate-100 dark:border-white/10 dark:hover:bg-slate-700/85 dark:hover:text-white',
        ghost:
          'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100',
        link: 'text-indigo-600 dark:text-cyan-400 underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6 text-sm font-semibold',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = 'Button';

export { buttonVariants };

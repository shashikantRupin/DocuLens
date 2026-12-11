import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-slate-200/75 border border-slate-200/60 dark:bg-indigo-500/10 dark:border-indigo-500/10',
        className
      )}
      {...props}
    />
  );
}

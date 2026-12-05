import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-duo-blue text-white border-b-4 border-duo-blue-lip hover:bg-duo-blue-hover active:translate-y-[2px] active:border-b-2',
  secondary:
    'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-100 border-2 border-slate-200 dark:border-slate-700 border-b-4 hover:bg-slate-50 dark:hover:bg-slate-700/80 active:translate-y-[2px] active:border-b-2',
  success:
    'bg-duo-green text-white border-b-4 border-duo-green-lip hover:bg-duo-green-hover active:translate-y-[2px] active:border-b-2',
  danger:
    'bg-duo-red text-white border-b-4 border-duo-red-lip hover:brightness-105 active:translate-y-[2px] active:border-b-2',
  ghost:
    'bg-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs rounded-xl',
  md: 'px-4.5 py-2.5 text-sm rounded-2xl',
  lg: 'px-6 py-3.5 text-base rounded-2xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-extrabold tracking-wide transition-all duration-100 select-none whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-duo-blue disabled:opacity-45 disabled:cursor-not-allowed disabled:transform-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

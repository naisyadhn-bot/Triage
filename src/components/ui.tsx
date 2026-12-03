import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'w-9 h-9 rounded-lg' : 'w-10 h-10 rounded-xl';
  const icon = size === 'sm' ? 'w-5 h-5' : 'w-5 h-5';
  return (
    <div
      className={`${box} bg-[#C6A45C] flex items-center justify-center text-[#142B4F] shadow-xs shrink-0`}
    >
      <svg viewBox="0 0 24 24" fill="none" className={icon} aria-hidden="true">
        <path
          d="M4.5 5.5H19.5V8.75H13.75V19.5H10.25V8.75H4.5V5.5Z"
          fill="currentColor"
        />
        <path
          d="M15.5 11.5H19.5V14H15.5V11.5Z"
          fill="currentColor"
          fillOpacity="0.45"
        />
      </svg>
    </div>
  );
}

export function PageHeader({
  title,
  actions,
}: {
  title: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-xl font-semibold text-[#1C293A] tracking-tight">{title}</h1>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const interactive = onClick
    ? 'hover:border-[#244B78]/40 hover:shadow-sm transition cursor-pointer'
    : '';
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border border-[#E5E9EF] shadow-[0_1px_2px_rgba(20,43,79,0.04)] ${interactive} ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  valueClassName = 'text-[#142B4F]',
  onClick,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: ReactNode;
  valueClassName?: string;
  onClick?: () => void;
}) {
  const baseClass =
    'text-left bg-white rounded-xl border border-[#E5E9EF] p-5 shadow-[0_1px_2px_rgba(20,43,79,0.04)] transition';
  const interactiveClass = onClick
    ? 'hover:border-[#244B78]/40 hover:shadow-sm cursor-pointer'
    : '';

  const content = (
    <>
      <div className="flex items-center justify-between text-[#718096] mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <div className={`text-2xl font-semibold tracking-tight ${valueClassName}`}>{value}</div>
      {subtext && <div className="text-xs text-[#718096] mt-1">{subtext}</div>}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${baseClass} ${interactiveClass}`}>
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}

type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-[#142B4F] hover:bg-[#244B78] text-white border border-transparent shadow-xs',
    accent:
      'bg-[#C6A45C] hover:bg-[#B59249] text-[#142B4F] font-semibold border border-transparent shadow-xs',
    secondary:
      'bg-white hover:bg-[#F7F8FA] text-[#1C293A] border border-[#E5E9EF] shadow-2xs',
    ghost:
      'bg-transparent hover:bg-[#F7F8FA] text-[#718096] hover:text-[#1C293A] border border-transparent',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white border border-transparent shadow-xs',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export const inputClassName =
  'w-full px-3.5 py-2 rounded-lg border border-[#E5E9EF] bg-white text-sm text-[#1C293A] placeholder:text-[#718096]/70 focus:outline-none focus:ring-2 focus:ring-[#244B78]/25 focus:border-[#244B78] transition';

export const selectClassName =
  'px-3 py-2 rounded-lg border border-[#E5E9EF] bg-white text-xs font-medium text-[#1C293A] focus:outline-none focus:ring-2 focus:ring-[#244B78]/25 focus:border-[#244B78] transition';

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <Card className="p-12 text-center text-sm text-[#718096]">
      {message}
    </Card>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Card className="p-12 text-center space-y-2.5">
      {icon && <div className="flex justify-center text-[#718096]/60">{icon}</div>}
      <p className="text-sm font-semibold text-[#1C293A]">{title}</p>
      {description && <p className="text-xs text-[#718096] max-w-md mx-auto">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </Card>
  );
}

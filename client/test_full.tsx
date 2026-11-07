import React from 'react';
import clsx, { type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function timeAgo(dateString: string | null | undefined): string {
  if (!dateString) return 'just now';
  const time = new Date(dateString).getTime();
  if (isNaN(time)) return 'just now';

  const seconds = Math.floor((Date.now() - time) / 1000);
  if (seconds < 5) return 'just now';

  const intervals = [
    { label: 'year', seconds: 31536000 },
    { label: 'month', seconds: 2592000 },
    { label: 'week', seconds: 604800 },
    { label: 'day', seconds: 86400 },
    { label: 'hour', seconds: 3600 },
    { label: 'minute', seconds: 60 },
  ];

  for (const interval of intervals) {
    const count = Math.floor(seconds / interval.seconds);
    if (count >= 1) {
      return `${count} ${interval.label}${count > 1 ? 's' : ''} ago`;
    }
  }
  return 'just now';
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '…';
}

export function formatTimeRemaining(dateString: string | null | undefined): string | null {
  if (!dateString) return null;
  const time = new Date(dateString).getTime();
  if (isNaN(time)) return null;

  const seconds = Math.floor((time - Date.now()) / 1000);
  if (seconds <= 0) return 'Expired';

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h left` : `${days}d left`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m left` : `${hours}h left`;
  }
  return `${Math.max(1, minutes)}m left`;
}

/**
 * SectionHeader - a shared section heading used across feed pages.
 * Renders a 3px primary accent bar, a numbered index, the title, and an
 * optional right-aligned action cluster. Keeps every feed section visually
 * anchored without introducing new colors or decorative motion.
 */
interface SectionHeaderProps {
  index: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeader({ index, title, subtitle, action, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="flex items-start gap-3 min-w-0">
        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary-600" aria-hidden="true" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary-700">
              {index}
            </span>
            <h2 className="text-xl font-bold tracking-tight text-gray-900">{title}</h2>
          </div>
          {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/**
 * TypeScale - a single source of truth for heading sizes across the app.
 * Use these instead of ad-hoc font-size classes so feed headings stay on a
 * consistent ladder: section (xl) -> card (lg) -> body (base).
 */
export const TypeScale = {
  section: 'text-xl font-bold tracking-tight text-gray-900',
  card: 'text-lg font-semibold text-gray-900',
  body: 'text-sm text-gray-800',
  muted: 'text-xs text-gray-500',
} as const;

export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const errObj = err as any;
  const message =
    errObj?.response?.data?.error ||
    errObj?.response?.data?.message ||
    errObj?.message;

  if (!message || typeof message !== 'string') return fallback;

  const technicalKeywords = [
    'prisma',
    '$queryraw',
    'syntax error',
    'operator does not exist',
    'code:',
    'internal_error',
    'database_error',
    'select ',
    'insert into',
    'where ',
  ];

  const lower = message.toLowerCase();
  if (technicalKeywords.some((kw) => lower.includes(kw)) || (errObj?.response?.status && errObj.response.status >= 500)) {
    return fallback;
  }

  return message;
}

export function normalizePaginated<T = any>(resData: any): { data: T[]; nextCursor: string | null; hasMore: boolean } {
  if (Array.isArray(resData)) return { data: resData, nextCursor: null, hasMore: false };
  if (Array.isArray(resData?.data?.data)) return { data: resData.data.data, nextCursor: resData.data.nextCursor ?? null, hasMore: !!resData.data.nextCursor };
  if (Array.isArray(resData?.data)) return { data: resData.data, nextCursor: resData.nextCursor ?? null, hasMore: !!resData.nextCursor };
  return resData || { data: [], nextCursor: null, hasMore: false };
}

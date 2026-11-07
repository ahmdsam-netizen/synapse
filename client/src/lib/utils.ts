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

export function normalizePaginated(resData: any): { data: any[]; nextCursor: string | null } {
  if (Array.isArray(resData)) return { data: resData, nextCursor: null };
  if (Array.isArray(resData?.data?.data)) return { data: resData.data.data, nextCursor: resData.data.nextCursor ?? null };
  if (Array.isArray(resData?.data)) return { data: resData.data, nextCursor: resData.nextCursor ?? null };
  return resData || { data: [], nextCursor: null };
}

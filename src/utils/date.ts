import i18n from '../i18n';

function activeLocale(): string {
  return i18n.language?.startsWith('ro') ? 'ro-RO' : 'en-GB';
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleDateString(activeLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * "martie 2026" (or "mar. 2026" with `short`) from a "YYYY-MM" or "YYYY-MM-DD" string.
 * Anything that is not a date comes back unchanged.
 */
export function formatMonth(value: string | null | undefined, short = false): string {
  if (!value) return '-';
  const m = /^(\d{4})-(\d{2})/.exec(value);
  if (!m) return value;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  if (isNaN(date.getTime())) return value;
  return date.toLocaleDateString(activeLocale(), { month: short ? 'short' : 'long', year: 'numeric' });
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleDateString(activeLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  const isRo = i18n.language?.startsWith('ro') ?? false;

  if (diffMins < 1) return isRo ? 'Acum' : 'Just now';
  if (diffMins < 60) return isRo ? `Acum ${diffMins} min` : `${diffMins} min ago`;
  if (diffHours < 24) {
    if (isRo) return `Acum ${diffHours} ${diffHours === 1 ? 'ora' : 'ore'}`;
    return `${diffHours}h ago`;
  }
  if (diffDays < 7) {
    if (isRo) return `Acum ${diffDays} ${diffDays === 1 ? 'zi' : 'zile'}`;
    return `${diffDays}d ago`;
  }
  return formatDate(dateStr);
}

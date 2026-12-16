const numberFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 0,
});

const preciseFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatMoney = (value: number, options?: { decimals?: boolean; sign?: boolean }) => {
  const absolute = Math.abs(value);
  const hasCents = Math.abs(absolute - Math.round(absolute)) > 0.004;
  const formatted = options?.decimals || hasCents
    ? preciseFormatter.format(absolute)
    : numberFormatter.format(absolute);
  const prefix = options?.sign && value > 0 ? '+' : value < 0 ? '−' : '';
  return `${prefix}${formatted} ₽`;
};

export const formatCompact = (value: number) => {
  const absolute = Math.abs(value);
  if (absolute >= 1000000) {
    return `${(absolute / 1000000).toFixed(1).replace('.', ',')} млн ₽`;
  }
  if (absolute >= 100000) {
    return `${Math.round(absolute / 1000)} тыс. ₽`;
  }
  return formatMoney(value);
};

export const parseAmount = (input: string) => {
  const normalized = input.replace(/\s/g, '').replace(',', '.');
  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
};

export const pluralize = (count: number, one: string, few: string, many: string) => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
};

export const formatDate = (timestamp?: number) => {
  if (!timestamp) return 'без даты';
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(
    new Date(timestamp),
  );
};

export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

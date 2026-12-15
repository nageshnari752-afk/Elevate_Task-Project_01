export const JOB_CATEGORIES = [
  'Web Development',
  'UI/UX Design',
  'Mobile Development',
  'Data Science',
  'AI & ML',
  'Content Writing',
  'Digital Marketing',
  'Other',
];

export const EXPERIENCE_LEVEL_LABELS = {
  entry: 'Entry Level',
  intermediate: 'Intermediate',
  expert: 'Expert',
};

export function formatINR(paise) {
  if (typeof paise !== 'number' || !Number.isFinite(paise)) return '₹0';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(rupees);
}

export function rupeesInputToPaise(value) {
  const num = Number(String(value).trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  const paise = Math.round(num * 100);
  if (!Number.isSafeInteger(paise) || paise < 100 || paise > 100_000_000) {
    return null;
  }
  return paise;
}

export function paiseToRupeesInput(paise) {
  if (!Number.isSafeInteger(paise)) return '';
  return String(paise / 100);
}

export function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getInitials(name) {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

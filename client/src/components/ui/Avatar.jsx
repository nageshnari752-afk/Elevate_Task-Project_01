import { getInitials } from '../../utils/format.js';

export function Avatar({ name, size = 'md', tone = 'indigo' }) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
  };
  const tones = {
    indigo: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    emerald: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    slate: 'bg-slate-200 text-slate-700 border-slate-300',
  };

  return (
    <div
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-semibold ${sizes[size]} ${tones[tone]}`}
    >
      {getInitials(name)}
    </div>
  );
}

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileCheck2,
  Hourglass,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';

const STATUS_MAP = {
  OPEN: {
    label: 'Open',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: Sparkles,
  },
  OFFERED: {
    label: 'Offer Sent',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Hourglass,
  },
  IN_PROGRESS: {
    label: 'In Progress',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: Clock,
  },
  ACTIVE: {
    label: 'Active',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: Clock,
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    classes: 'bg-violet-50 text-violet-800 border-violet-200',
    Icon: FileCheck2,
  },
  SUBMITTED: {
    label: 'Submitted',
    classes: 'bg-violet-50 text-violet-800 border-violet-200',
    Icon: FileCheck2,
  },
  REVISION_REQUESTED: {
    label: 'Revision Requested',
    classes: 'bg-orange-50 text-orange-800 border-orange-200',
    Icon: RotateCcw,
  },
  COMPLETED: {
    label: 'Completed',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  APPROVED: {
    label: 'Approved',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  PENDING: {
    label: 'Pending',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: Hourglass,
  },
  ACCEPTED: {
    label: 'Accepted',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: XCircle,
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    Icon: XCircle,
  },
  DECLINED: {
    label: 'Declined',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: XCircle,
  },
  CANCELLED: {
    label: 'Cancelled',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: XCircle,
  },
  UNPAID: {
    label: 'Unpaid',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: Clock,
  },
  PAID: {
    label: 'Paid (Test)',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  FAILED: {
    label: 'Payment Failed',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: AlertCircle,
  },
};

export function StatusBadge({ status, className = '' }) {
  const cfg = STATUS_MAP[status] || {
    label: status || 'Unknown',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: AlertCircle,
  };
  const { Icon, label, classes } = cfg;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${classes} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

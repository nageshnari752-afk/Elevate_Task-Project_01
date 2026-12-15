import { Link } from 'react-router-dom';
import { Calendar, Clock, MessageSquareText } from 'lucide-react';
import { EXPERIENCE_LEVEL_LABELS, formatDate, formatINR } from '../../utils/format.js';
import { StatusBadge } from '../ui/StatusBadge.jsx';

export function JobCard({ job }) {
  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
            {job.category}
          </span>
          <StatusBadge status={job.status} />
        </div>

        <h3 className="mt-3 text-base font-semibold text-slate-900">
          <Link to={`/jobs/${job.id}`} className="hover:text-indigo-600">
            {job.title}
          </Link>
        </h3>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">{job.description}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills?.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {skill}
            </span>
          ))}
          {job.skills?.length > 4 ? (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
              +{job.skills.length - 4}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <span className="text-xs text-slate-500">Fixed Budget</span>
            <p className="text-sm font-semibold text-slate-900">
              {formatINR(job.budgetMinMinor)} – {formatINR(job.budgetMaxMinor)}
            </p>
          </div>
          <span className="text-xs font-medium text-slate-600">
            {EXPERIENCE_LEVEL_LABELS[job.experienceLevel] || job.experienceLevel}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {job.durationDays} days
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            {job.bidCount ?? 0} {job.bidCount === 1 ? 'bid' : 'bids'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {formatDate(job.createdAt)}
          </span>
        </div>
      </div>
    </article>
  );
}

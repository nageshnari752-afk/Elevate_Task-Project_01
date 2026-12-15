import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, MapPin } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { EXPERIENCE_LEVEL_LABELS, formatDate, formatINR } from '../../utils/format.js';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';

export function PublicFreelancerPage() {
  const { id } = useParams();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['freelancer-public', id],
    queryFn: () => apiRequest(`/users/freelancers/${id}`),
  });

  if (isLoading) return <LoadingSpinner label="Loading freelancer profile..." />;
  if (isError) return <ErrorAlert message={error?.message || 'Freelancer not found.'} onRetry={refetch} />;

  const profile = data?.data;
  if (!profile) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to marketplace</span>
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={profile.name} size="lg" tone="emerald" />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{profile.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                {profile.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {profile.location}
                  </span>
                ) : null}
                {profile.experienceLevel ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    {EXPERIENCE_LEVEL_LABELS[profile.experienceLevel] || profile.experienceLevel}
                  </span>
                ) : null}
                <span>Member since {formatDate(profile.createdAt)}</span>
              </div>
            </div>
          </div>

          {profile.displayHourlyRateMinor ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-right">
              <span className="text-xs text-slate-500">Display Rate (Reference)</span>
              <p className="text-base font-bold text-slate-900">
                {formatINR(profile.displayHourlyRateMinor)} / hr
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-6 border-t border-slate-100 pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">About</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {profile.bio || 'No bio provided yet.'}
          </p>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Skills</h2>
          {profile.skills?.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">No skills listed yet.</p>
          )}
        </div>

        {profile.portfolioLinks?.length ? (
          <div className="mt-6 border-t border-slate-100 pt-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Portfolio Links
            </h2>
            <ul className="mt-2 space-y-2">
              {profile.portfolioLinks.map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline break-all"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{url}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

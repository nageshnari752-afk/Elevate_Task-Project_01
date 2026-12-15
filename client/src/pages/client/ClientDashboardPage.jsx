import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Briefcase, CheckCircle2, FileText, PlusCircle, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import { formatDate, formatINR } from '../../utils/format.js';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';

export function ClientDashboardPage() {
  const { user } = useAuth();

  const { data: summaryRes, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard', 'client'],
    queryFn: () => apiRequest('/dashboard/summary'),
  });

  const { data: jobsRes } = useQuery({
    queryKey: ['client-jobs', { page: 1 }],
    queryFn: () => apiRequest('/client/jobs', { params: { page: 1, limit: 10 } }),
  });

  if (isLoading) return <LoadingSpinner label="Loading client dashboard..." />;
  if (isError) return <ErrorAlert message={error?.message || 'Unable to load dashboard.'} onRetry={refetch} />;

  const summary = summaryRes?.data;
  const kpis = summary?.kpis || {};
  const myJobs = jobsRes?.data || [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back, {user?.name}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your posted projects, review freelancer bids, and track active contracts.
          </p>
        </div>
        <Link
          to="/client/jobs/new"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Post a Project</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <section aria-label="Client summary metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Open Projects</span>
            <Briefcase className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{kpis.openJobsCount ?? 0}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pending Bids</span>
            <Users className="h-5 w-5 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{kpis.pendingBidsCount ?? 0}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active Contracts</span>
            <FileText className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{kpis.activeContractsCount ?? 0}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Completed Jobs</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{kpis.completedJobsCount ?? 0}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* My Projects */}
        <section className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Your Projects</h2>
            <Link to="/client/jobs/new" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
              + New Project
            </Link>
          </div>

          {!myJobs.length ? (
            <EmptyState
              title="No projects posted yet"
              description="Publish your first project to start receiving proposals from freelancers."
              action={
                <Link
                  to="/client/jobs/new"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Post a Project
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {myJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={job.status} />
                      <span className="text-xs font-medium text-slate-500">{job.category}</span>
                      <span className="text-xs text-slate-400">· {formatDate(job.createdAt)}</span>
                    </div>
                    <h3 className="mt-2 truncate text-base font-semibold text-slate-900">
                      <Link to={`/jobs/${job.id}`} className="hover:text-indigo-600">
                        {job.title}
                      </Link>
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {formatINR(job.budgetMinMinor)} – {formatINR(job.budgetMaxMinor)} ·{' '}
                      <span className="font-medium text-slate-800">{job.bidCount ?? 0} proposals</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/client/jobs/${job.id}/bids`}
                      className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Review Bids ({job.bidCount ?? 0})
                    </Link>
                    {job.currentContract ? (
                      <Link
                        to={`/contracts/${job.currentContract.id}`}
                        className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Contract
                      </Link>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Contracts & Notifications */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Recent Contracts</h2>
              <Link to="/contracts" className="text-xs font-semibold text-indigo-600 hover:underline">
                View all
              </Link>
            </div>
            {!summary?.recentContracts?.length ? (
              <p className="mt-3 text-sm text-slate-500">No contracts yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {summary.recentContracts.map((c) => (
                  <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                    <Link to={`/contracts/${c.id}`} className="block hover:text-indigo-600">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {c.titleSnapshot}
                        </span>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {c.freelancerName} · {formatINR(c.amountMinor)} · {c.progress}%
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Bell className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <span>Notifications</span>
              </h2>
              <Link to="/notifications" className="text-xs font-semibold text-indigo-600 hover:underline">
                Inbox ({summary?.unreadNotifications ?? 0} unread)
              </Link>
            </div>
            {!summary?.recentNotifications?.length ? (
              <p className="mt-3 text-sm text-slate-500">You are all caught up.</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {summary.recentNotifications.map((n) => (
                  <li key={n.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                    <Link to={n.link} className="font-medium text-slate-800 hover:text-indigo-600">
                      {n.message}
                    </Link>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDate(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, CheckCircle2, FileText, IndianRupee, Search, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import { formatDate, formatINR } from '../../utils/format.js';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';

export function FreelancerDashboardPage() {
  const { user } = useAuth();

  const { data: summaryRes, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard', 'freelancer'],
    queryFn: () => apiRequest('/dashboard/summary'),
  });

  if (isLoading) return <LoadingSpinner label="Loading freelancer dashboard..." />;
  if (isError) return <ErrorAlert message={error?.message || 'Unable to load dashboard.'} onRetry={refetch} />;

  const summary = summaryRes?.data;
  const kpis = summary?.kpis || {};
  const paymentsEnabled = summary?.paymentsMode === 'stripe_test';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back, {user?.name}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your active bids, manage accepted contracts, and discover new projects.
          </p>
        </div>
        <Link
          to="/jobs"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Find Work</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <section aria-label="Freelancer summary metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active Bids</span>
            <Send className="h-5 w-5 text-indigo-600" aria-hidden="true" />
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
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Completed Work</span>
            <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{kpis.completedContractsCount ?? 0}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {paymentsEnabled ? 'Test Paid Earnings' : 'Completed Value'}
            </span>
            <IndianRupee className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {paymentsEnabled
              ? formatINR(kpis.verifiedTestPaidMinor ?? 0)
              : formatINR(kpis.completedContractValueMinor ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {paymentsEnabled
              ? `Test mode verified · Agreed total ${formatINR(kpis.completedContractValueMinor ?? 0)}`
              : 'Agreed completed contract value (no payments enabled)'}
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Bids & Active Contracts */}
        <div className="space-y-6 lg:col-span-2">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Recent Contracts</h2>
              <Link to="/contracts" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
                View all →
              </Link>
            </div>

            {!summary?.recentContracts?.length ? (
              <EmptyState
                title="No contracts yet"
                description="Browse open projects and submit compelling proposals to land your first contract."
                action={
                  <Link
                    to="/jobs"
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Browse Open Projects
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {summary.recentContracts.map((c) => (
                  <Link
                    key={c.id}
                    to={`/contracts/${c.id}`}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={c.status} />
                        <span className="text-xs text-slate-500">Client: {c.clientName}</span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-slate-900">
                        {c.titleSnapshot}
                      </h3>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-base font-bold text-slate-900">{formatINR(c.amountMinor)}</p>
                      <p className="text-xs text-slate-500">Progress: {c.progress}%</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Recent Proposals</h2>
              <Link to="/freelancer/bids" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
                Manage bids →
              </Link>
            </div>

            {!summary?.recentBids?.length ? (
              <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
                You haven&apos;t submitted any proposals yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {summary.recentBids.map((b) => (
                  <Link
                    key={b.id}
                    to={`/jobs/${b.jobId}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 hover:border-indigo-300"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{b.jobTitle}</p>
                      <p className="text-xs text-slate-500">
                        Bid: {formatINR(b.amountMinor)} · {b.deliveryDays} days
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Notifications */}
        <aside>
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
              <p className="mt-3 text-sm text-slate-500">No recent notifications.</p>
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

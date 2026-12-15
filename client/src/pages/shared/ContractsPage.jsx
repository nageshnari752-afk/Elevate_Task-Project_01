import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Calendar, MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import { formatDate, formatINR } from '../../utils/format.js';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';

const CONTRACT_FILTERS = [
  '',
  'OFFERED',
  'ACTIVE',
  'SUBMITTED',
  'REVISION_REQUESTED',
  'COMPLETED',
  'DECLINED',
  'CANCELLED',
];

export function ContractsPage() {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['contracts', statusFilter, page],
    queryFn: () => apiRequest('/contracts', { params: { status: statusFilter, page, limit: 12 } }),
  });

  const contracts = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Contracts</h1>
        <p className="mt-1 text-sm text-slate-600">
          View pending offers, track active project milestones, and review completed agreements.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CONTRACT_FILTERS.map((st) => (
          <button
            key={st || 'ALL'}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === st
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {st ? st.replace('_', ' ') : 'All Contracts'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingSpinner label="Loading contracts..." />
      ) : isError ? (
        <ErrorAlert message={error?.message || 'Could not load contracts.'} onRetry={refetch} />
      ) : !contracts.length ? (
        <EmptyState
          title="No contracts found"
          description={
            user?.role === 'client'
              ? 'Select a proposal on one of your open projects to create a contract offer.'
              : 'When a client selects your proposal, your contract offer will appear here.'
          }
        />
      ) : (
        <div className="space-y-4">
          {contracts.map((c) => {
            const counterpart = user?.role === 'client' ? c.freelancer?.name : c.client?.name;
            return (
              <article
                key={c.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={c.status} />
                      {c.isOverdue ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Overdue
                        </span>
                      ) : null}
                      <span className="text-xs text-slate-500">
                        {user?.role === 'client' ? 'Freelancer' : 'Client'}:{' '}
                        <span className="font-medium text-slate-800">{counterpart || 'Participant'}</span>
                      </span>
                    </div>

                    <h2 className="mt-2 truncate text-lg font-semibold text-slate-900">
                      <Link to={`/contracts/${c.id}`} className="hover:text-indigo-600">
                        {c.titleSnapshot}
                      </Link>
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span>Agreed: <strong className="text-slate-800">{formatINR(c.amountMinor)}</strong></span>
                      <span>Delivery: {c.deliveryDays} days</span>
                      {c.dueAt ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          Due {formatDate(c.dueAt)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                      <span>Progress</span>
                      <span className="font-bold text-slate-900">{c.progress}%</span>
                    </div>
                    <div className="h-2 w-36 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${c.progress}%` }}
                      />
                    </div>
                    <div className="mt-1 flex gap-2">
                      <Link
                        to={`/messages/${c.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chat</span>
                      </Link>
                      <Link
                        to={`/contracts/${c.id}`}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Open Contract
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {pagination ? (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

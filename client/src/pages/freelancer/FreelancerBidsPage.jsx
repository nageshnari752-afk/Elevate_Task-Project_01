import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, ExternalLink, Search } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { formatDate, formatINR } from '../../utils/format.js';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';

const BID_FILTERS = ['', 'PENDING', 'OFFERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'];

export function FreelancerBidsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [actionError, setActionError] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['freelancer-bids', statusFilter, page],
    queryFn: () =>
      apiRequest('/freelancer/bids', {
        params: { status: statusFilter, page, limit: 12 },
      }),
  });

  const withdrawMutation = useMutation({
    mutationFn: (bidId) => apiRequest(`/bids/${bidId}/withdraw`, { method: 'POST' }),
    onSuccess: () => {
      setWithdrawTarget(null);
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['freelancer-bids'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setWithdrawTarget(null);
      setActionError(err.message);
    },
  });

  const bids = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Submitted Bids</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track proposal statuses, manage pending bids, and open contract offers.
          </p>
        </div>
        <Link
          to="/jobs"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>Find Work</span>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {BID_FILTERS.map((st) => (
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
            {st || 'All Bids'}
          </button>
        ))}
      </div>

      <ErrorAlert message={actionError} />

      {isLoading ? (
        <LoadingSpinner label="Loading your bids..." />
      ) : isError ? (
        <ErrorAlert message={error?.message || 'Could not load bids.'} onRetry={refetch} />
      ) : !bids.length ? (
        <EmptyState
          title="No proposals found"
          description="Explore open projects to submit your first fixed-price proposal."
          action={
            <Link
              to="/jobs"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Browse Jobs
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {bids.map((bid) => (
            <div
              key={bid.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={bid.status} />
                    {bid.job ? <span className="text-xs text-slate-500">Project: {bid.job.status}</span> : null}
                    <span className="text-xs text-slate-400">· {formatDate(bid.createdAt)}</span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold text-slate-900">
                    <Link to={`/jobs/${bid.jobId}`} className="hover:text-indigo-600">
                      {bid.job?.title || 'Project'}
                    </Link>
                  </h2>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-lg font-bold text-slate-900">{formatINR(bid.amountMinor)}</p>
                  <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {bid.deliveryDays} days delivery
                  </p>
                </div>
              </div>

              <p className="mt-3 line-clamp-3 text-sm text-slate-600">{bid.proposal}</p>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-3">
                <Link
                  to={`/jobs/${bid.jobId}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <span>View Project</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                {bid.contract ? (
                  <Link
                    to={`/contracts/${bid.contract.id}`}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Open Contract ({bid.contract.status})
                  </Link>
                ) : null}
                {bid.status === 'PENDING' && bid.job?.status === 'OPEN' ? (
                  <button
                    type="button"
                    onClick={() => setWithdrawTarget(bid)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Withdraw Bid
                  </button>
                ) : null}
              </div>
            </div>
          ))}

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

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        variant="danger"
        title="Withdraw proposal?"
        description="Withdrawing a bid is terminal for this project. You cannot resubmit once withdrawn."
        confirmLabel="Withdraw Bid"
        isPending={withdrawMutation.isPending}
        onConfirm={() => withdrawTarget && withdrawMutation.mutate(withdrawTarget.id)}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
}

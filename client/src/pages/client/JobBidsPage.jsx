import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Clock, MapPin, XCircle } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { EXPERIENCE_LEVEL_LABELS, formatDate, formatINR } from '../../utils/format.js';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';

export function JobBidsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState('');
  const [pendingAction, setPendingAction] = useState(null); // { type: 'select'|'reject', bid }

  const { data: jobRes, isLoading: loadingJob } = useQuery({
    queryKey: ['job', id],
    queryFn: () => apiRequest(`/jobs/${id}`),
  });

  const { data: bidsRes, isLoading: loadingBids, isError, error, refetch } = useQuery({
    queryKey: ['job-bids', id, page],
    queryFn: () => apiRequest(`/jobs/${id}/bids`, { params: { page, limit: 12 } }),
  });

  const selectMutation = useMutation({
    mutationFn: (bidId) => apiRequest(`/bids/${bidId}/select`, { method: 'POST' }),
    onSuccess: (res) => {
      setPendingAction(null);
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['job-bids', id] });
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/contracts/${res.data.contract.id}`);
    },
    onError: (err) => {
      setPendingAction(null);
      setActionError(err.message);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (bidId) => apiRequest(`/bids/${bidId}/reject`, { method: 'POST' }),
    onSuccess: () => {
      setPendingAction(null);
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['job-bids', id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setPendingAction(null);
      setActionError(err.message);
    },
  });

  if (loadingJob || loadingBids) return <LoadingSpinner label="Loading proposals..." />;
  if (isError) return <ErrorAlert message={error?.message || 'Unable to load proposals.'} onRetry={refetch} />;

  const job = jobRes?.data;
  const bids = bidsRes?.data || [];
  const pagination = bidsRes?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/jobs/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to project</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">Proposals for {job?.title}</h1>
            {job ? <StatusBadge status={job.status} /> : null}
          </div>
          {job ? (
            <p className="mt-1 text-sm text-slate-600">
              Posted budget: {formatINR(job.budgetMinMinor)} – {formatINR(job.budgetMaxMinor)} · {job.durationDays} days
            </p>
          ) : null}
        </div>

        {job?.currentContract ? (
          <Link
            to={`/contracts/${job.currentContract.id}`}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Go to Current Contract →
          </Link>
        ) : null}
      </div>

      <ErrorAlert message={actionError} />

      {job?.status === 'OFFERED' ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          An offer is currently pending freelancer acceptance. Other proposals cannot be selected or rejected until the freelancer accepts/declines or you revoke the offer on the contract page.
        </div>
      ) : null}

      {!bids.length ? (
        <EmptyState
          title="No proposals received yet"
          description="Freelancers browsing the marketplace can submit bids while this project is open."
        />
      ) : (
        <div className="space-y-4">
          {bids.map((bid) => (
            <article
              key={bid.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="flex items-start gap-3.5">
                  <Avatar name={bid.freelancer?.name} tone="emerald" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/freelancers/${bid.freelancerId}`}
                        className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {bid.freelancer?.name || 'Freelancer'}
                      </Link>
                      <StatusBadge status={bid.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {bid.freelancer?.location ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {bid.freelancer.location}
                        </span>
                      ) : null}
                      {bid.freelancer?.experienceLevel ? (
                        <span>{EXPERIENCE_LEVEL_LABELS[bid.freelancer.experienceLevel]}</span>
                      ) : null}
                      <span>Submitted {formatDate(bid.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 rounded-xl bg-slate-50 px-4 py-2.5">
                  <div>
                    <span className="text-xs text-slate-500">Bid Price</span>
                    <p className="text-lg font-bold text-slate-900">{formatINR(bid.amountMinor)}</p>
                  </div>
                  <div className="border-l border-slate-200 pl-5">
                    <span className="text-xs text-slate-500">Delivery</span>
                    <p className="flex items-center gap-1 text-sm font-semibold text-slate-900">
                      <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      {bid.deliveryDays} days
                    </p>
                  </div>
                </div>
              </div>

              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {bid.proposal}
              </p>

              {bid.freelancer?.skills?.length ? (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {bid.freelancer.skills.slice(0, 6).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : null}

              {job?.status === 'OPEN' && bid.status === 'PENDING' ? (
                <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'reject', bid })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: 'select', bid })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Select & Send Offer</span>
                  </button>
                </div>
              ) : null}
            </article>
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
        open={pendingAction?.type === 'select'}
        variant="emerald"
        title="Select this proposal and send contract offer?"
        description={
          pendingAction?.bid
            ? `This will reserve "${job?.title}" and send a fixed-price contract offer of ${formatINR(
                pendingAction.bid.amountMinor
              )} (${pendingAction.bid.deliveryDays} days) to ${
                pendingAction.bid.freelancer?.name || 'the freelancer'
              }.`
            : ''
        }
        confirmLabel="Send Contract Offer"
        isPending={selectMutation.isPending}
        onConfirm={() => pendingAction?.bid && selectMutation.mutate(pendingAction.bid.id)}
        onCancel={() => setPendingAction(null)}
      />

      <ConfirmDialog
        open={pendingAction?.type === 'reject'}
        variant="danger"
        title="Reject this proposal?"
        description="Rejecting a proposal is final for this project and notifies the freelancer."
        confirmLabel="Reject Proposal"
        isPending={rejectMutation.isPending}
        onConfirm={() => pendingAction?.bid && rejectMutation.mutate(pendingAction.bid.id)}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}

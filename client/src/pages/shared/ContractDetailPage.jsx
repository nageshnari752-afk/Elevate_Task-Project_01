import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MessageSquare,
  RotateCcw,
  Send,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import { formatDate, formatDateTime, formatINR } from '../../utils/format.js';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';

export function ContractDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [progressInput, setProgressInput] = useState(0);
  const [progressNote, setProgressNote] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [deliveryUrl, setDeliveryUrl] = useState('');
  const [revisionReason, setRevisionReason] = useState('');
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [actionError, setActionError] = useState('');
  const [confirmDialog, setConfirmDialog] = useState(null); // 'accept'|'decline'|'revoke'|'approve'

  const { data: contractRes, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['contract', id],
    queryFn: () => apiRequest(`/contracts/${id}`),
  });

  const { data: deliveriesRes } = useQuery({
    queryKey: ['contract-deliveries', id],
    queryFn: () => apiRequest(`/contracts/${id}/deliveries`, { params: { limit: 20 } }),
    enabled: Boolean(contractRes?.data),
  });

  const { data: eventsRes } = useQuery({
    queryKey: ['contract-events', id],
    queryFn: () => apiRequest(`/contracts/${id}/events`, { params: { limit: 30 } }),
    enabled: Boolean(contractRes?.data),
  });

  const { data: paymentRes } = useQuery({
    queryKey: ['contract-payment', id],
    queryFn: () => apiRequest(`/payments/${id}`),
    enabled: Boolean(contractRes?.data),
  });

  const contract = contractRes?.data;

  useEffect(() => {
    if (contract) {
      setProgressInput(contract.progress);
    }
  }, [contract]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['contract', id] });
    queryClient.invalidateQueries({ queryKey: ['contract-deliveries', id] });
    queryClient.invalidateQueries({ queryKey: ['contract-events', id] });
    queryClient.invalidateQueries({ queryKey: ['contract-payment', id] });
    queryClient.invalidateQueries({ queryKey: ['contracts'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const acceptMutation = useMutation({
    mutationFn: () => apiRequest(`/contracts/${id}/accept`, { method: 'POST' }),
    onSuccess: () => {
      setConfirmDialog(null);
      setActionError('');
      invalidateAll();
    },
    onError: (err) => {
      setConfirmDialog(null);
      setActionError(err.message);
    },
  });

  const declineMutation = useMutation({
    mutationFn: () => apiRequest(`/contracts/${id}/decline`, { method: 'POST' }),
    onSuccess: () => {
      setConfirmDialog(null);
      setActionError('');
      invalidateAll();
    },
    onError: (err) => {
      setConfirmDialog(null);
      setActionError(err.message);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: () => apiRequest(`/contracts/${id}/revoke`, { method: 'POST' }),
    onSuccess: () => {
      setConfirmDialog(null);
      setActionError('');
      invalidateAll();
    },
    onError: (err) => {
      setConfirmDialog(null);
      setActionError(err.message);
    },
  });

  const progressMutation = useMutation({
    mutationFn: (payload) => apiRequest(`/contracts/${id}/progress`, { method: 'PATCH', body: payload }),
    onSuccess: () => {
      setProgressNote('');
      setActionError('');
      invalidateAll();
    },
    onError: (err) => setActionError(err.message),
  });

  const deliveryMutation = useMutation({
    mutationFn: (payload) => apiRequest(`/contracts/${id}/deliveries`, { method: 'POST', body: payload }),
    onSuccess: () => {
      setDeliveryNote('');
      setDeliveryUrl('');
      setActionError('');
      invalidateAll();
    },
    onError: (err) => setActionError(err.message),
  });

  const approveMutation = useMutation({
    mutationFn: (deliveryId) =>
      apiRequest(`/contracts/${id}/approve`, { method: 'POST', body: { deliveryId } }),
    onSuccess: () => {
      setConfirmDialog(null);
      setActionError('');
      invalidateAll();
    },
    onError: (err) => {
      setConfirmDialog(null);
      setActionError(err.message);
    },
  });

  const revisionMutation = useMutation({
    mutationFn: (payload) => apiRequest(`/contracts/${id}/revision`, { method: 'POST', body: payload }),
    onSuccess: () => {
      setRevisionReason('');
      setShowRevisionForm(false);
      setActionError('');
      invalidateAll();
    },
    onError: (err) => setActionError(err.message),
  });

  const checkoutMutation = useMutation({
    mutationFn: () => apiRequest(`/payments/${id}/checkout`, { method: 'POST' }),
    onSuccess: (res) => {
      if (res.data?.checkoutUrl) {
        window.location.assign(res.data.checkoutUrl);
      }
    },
    onError: (err) => setActionError(err.message),
  });

  if (isLoading) return <LoadingSpinner label="Loading contract details..." />;
  if (isError) return <ErrorAlert message={error?.message || 'Unable to load contract.'} onRetry={refetch} />;
  if (!contract) return null;

  const isClient = user?.id === contract.clientId;
  const isFreelancer = user?.id === contract.freelancerId;
  const deliveries = deliveriesRes?.data || [];
  const events = eventsRes?.data || [];
  const latestPendingDelivery = deliveries.find((d) => d.reviewStatus === 'PENDING') || null;
  const paymentsEnabled = paymentRes?.data?.paymentsEnabled === true;
  const paymentRecord = paymentRes?.data?.payment || null;
  const checkoutNotice = searchParams.get('checkout');

  const handleProgressSubmit = (e) => {
    e.preventDefault();
    setActionError('');
    const num = Number(progressInput);
    if (!Number.isInteger(num) || num < contract.progress || num > 99) {
      setActionError(`Progress must be an integer between ${contract.progress}% and 99%.`);
      return;
    }
    if (progressNote.trim().length < 2) {
      setActionError('Add a short progress note.');
      return;
    }
    progressMutation.mutate({ progress: num, note: progressNote.trim() });
  };

  const handleDeliverySubmit = (e) => {
    e.preventDefault();
    setActionError('');
    if (deliveryNote.trim().length < 10) {
      setActionError('Delivery note must be at least 10 characters.');
      return;
    }
    deliveryMutation.mutate({
      note: deliveryNote.trim(),
      deliveryUrl: deliveryUrl.trim(),
    });
  };

  const handleRevisionSubmit = (e) => {
    e.preventDefault();
    setActionError('');
    if (!latestPendingDelivery) return;
    if (revisionReason.trim().length < 10) {
      setActionError('Please enter a clear revision reason (min 10 characters).');
      return;
    }
    revisionMutation.mutate({
      deliveryId: latestPendingDelivery.id,
      reason: revisionReason.trim(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/contracts" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to contracts</span>
        </Link>

        <Link
          to={`/messages/${contract.id}`}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          <MessageSquare className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Open Contract Messages</span>
        </Link>
      </div>

      {checkoutNotice === 'success' ? (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          Returned from Stripe Test Checkout. Final payment status updates automatically once the signed webhook event is verified by the server.
        </div>
      ) : null}

      <ErrorAlert message={actionError} />

      {/* Header Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={contract.status} />
              {contract.isOverdue ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Overdue
                </span>
              ) : null}
              <span className="text-xs text-slate-500">Contract #{contract.id.slice(-6)}</span>
            </div>

            <h1 className="mt-2.5 text-2xl font-bold text-slate-900">{contract.titleSnapshot}</h1>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-left sm:text-right">
            <span className="text-xs font-medium text-slate-500">Fixed Contract Value</span>
            <p className="text-2xl font-bold text-slate-900">{formatINR(contract.amountMinor)}</p>
            <p className="text-xs text-slate-500">{contract.deliveryDays} days agreed delivery</p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Completion Progress</span>
            <span className="text-slate-900">{contract.progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={contract.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
          >
            <div
              className={`h-full rounded-full transition-all ${
                contract.status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-indigo-600'
              }`}
              style={{ width: `${contract.progress}%` }}
            />
          </div>
        </div>

        {/* Participants & Key Dates */}
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-2.5">
            <Avatar name={contract.client?.name} size="sm" tone="indigo" />
            <div>
              <span className="text-xs text-slate-500">Client</span>
              <p className="text-sm font-semibold text-slate-900">{contract.client?.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Avatar name={contract.freelancer?.name} size="sm" tone="emerald" />
            <div>
              <span className="text-xs text-slate-500">Freelancer</span>
              <p className="text-sm font-semibold text-slate-900">
                <Link to={`/freelancers/${contract.freelancerId}`} className="hover:text-indigo-600">
                  {contract.freelancer?.name}
                </Link>
              </p>
            </div>
          </div>

          <div>
            <span className="text-xs text-slate-500">Started / Due Date</span>
            <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-slate-800">
              <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
              {contract.dueAt ? `Due ${formatDate(contract.dueAt)}` : 'Awaiting acceptance'}
            </p>
          </div>

          <div>
            <span className="text-xs text-slate-500">Selected / Completed</span>
            <p className="mt-0.5 text-sm font-medium text-slate-800">
              {contract.completedAt
                ? `Completed ${formatDate(contract.completedAt)}`
                : `Offered ${formatDate(contract.clientSelectedAt)}`}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left/Main Column: Offer Actions, Work Tracking, Deliveries */}
        <div className="space-y-6 lg:col-span-2">
          {/* Offer Acceptance / Revocation */}
          {contract.status === 'OFFERED' ? (
            <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
              <h2 className="text-lg font-bold text-slate-900">Pending Contract Offer</h2>
              <p className="mt-1 text-sm text-slate-700">
                {isFreelancer
                  ? 'Review the fixed price, timeline, and scope snapshot below. Accepting starts the contract immediately.'
                  : 'Waiting for the freelancer to accept or decline this contract offer.'}
              </p>

              <div className="mt-4 flex flex-wrap gap-3">
                {isFreelancer ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmDialog('accept')}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Accept Contract Offer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDialog('decline')}
                      className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Decline Offer</span>
                    </button>
                  </>
                ) : null}

                {isClient ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDialog('revoke')}
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Revoke Offer & Reopen Project</span>
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* Freelancer Progress & Work Submission */}
          {isFreelancer && ['ACTIVE', 'REVISION_REQUESTED'].includes(contract.status) ? (
            <div className="grid gap-6 md:grid-cols-2">
              <form
                onSubmit={handleProgressSubmit}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <h2 className="text-base font-bold text-slate-900">Update Progress (0–99%)</h2>
                <div>
                  <label htmlFor="progress-pct" className="block text-sm font-medium text-slate-700">
                    Progress Percentage ({progressInput}%)
                  </label>
                  <input
                    id="progress-pct"
                    type="number"
                    min={contract.progress}
                    max={99}
                    value={progressInput}
                    onChange={(e) => setProgressInput(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="progress-note" className="block text-sm font-medium text-slate-700">
                    Status Note
                  </label>
                  <input
                    id="progress-note"
                    type="text"
                    required
                    minLength={2}
                    maxLength={500}
                    value={progressNote}
                    onChange={(e) => setProgressNote(e.target.value)}
                    placeholder="e.g. Implemented API endpoints and unit tests"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={progressMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{progressMutation.isPending ? 'Updating...' : 'Save Progress'}</span>
                </button>
              </form>

              <form
                onSubmit={handleDeliverySubmit}
                className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs"
              >
                <h2 className="text-base font-bold text-slate-900">Submit Work for Review</h2>
                <div>
                  <label htmlFor="delivery-note" className="block text-sm font-medium text-slate-700">
                    Delivery Summary (Required)
                  </label>
                  <textarea
                    id="delivery-note"
                    rows={3}
                    required
                    minLength={10}
                    maxLength={3000}
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder="Summarize completed deliverables and how to verify them..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="delivery-url" className="block text-sm font-medium text-slate-700">
                    Delivery / Repository URL (Optional)
                  </label>
                  <input
                    id="delivery-url"
                    type="url"
                    value={deliveryUrl}
                    onChange={(e) => setDeliveryUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={deliveryMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{deliveryMutation.isPending ? 'Submitting...' : 'Submit Delivery'}</span>
                </button>
              </form>
            </div>
          ) : null}

          {/* Client Review Action Panel */}
          {isClient && contract.status === 'SUBMITTED' && latestPendingDelivery ? (
            <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  Review Delivery #{latestPendingDelivery.revisionNumber}
                </h2>
                <StatusBadge status="SUBMITTED" />
              </div>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                {latestPendingDelivery.note}
              </p>
              {latestPendingDelivery.deliveryUrl ? (
                <a
                  href={latestPendingDelivery.deliveryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span>{latestPendingDelivery.deliveryUrl}</span>
                </a>
              ) : null}

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDialog('approve')}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Approve & Complete Contract</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRevisionForm((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-lg border border-orange-300 bg-white px-4 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-50"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Request Revision</span>
                </button>
              </div>

              {showRevisionForm ? (
                <form onSubmit={handleRevisionSubmit} className="mt-4 space-y-3 border-t border-indigo-200 pt-4">
                  <label htmlFor="revision-reason" className="block text-sm font-medium text-slate-800">
                    What needs to be revised?
                  </label>
                  <textarea
                    id="revision-reason"
                    rows={3}
                    required
                    minLength={10}
                    maxLength={2000}
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    placeholder="Provide specific, actionable feedback (min 10 characters)..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={revisionMutation.isPending}
                    className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
                  >
                    {revisionMutation.isPending ? 'Sending...' : 'Submit Revision Request'}
                  </button>
                </form>
              ) : null}
            </section>
          ) : null}

          {/* Completed & Optional Stripe Test Payment Panel */}
          {contract.status === 'COMPLETED' ? (
            <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-slate-900">Completion & Payment Status</h2>
                </div>
                {paymentsEnabled ? (
                  <StatusBadge status={paymentRecord?.status || 'UNPAID'} />
                ) : null}
              </div>

              {!paymentsEnabled ? (
                <p className="mt-3 text-sm text-slate-600">
                  This contract is approved and completed. Payments are disabled in this MVP environment (
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">PAYMENTS_MODE=disabled</code>), so no payment action is required.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-slate-600">
                    Stripe Test Checkout is enabled for demonstration purposes only (sandbox test cards, no live money movement).
                  </p>
                  {paymentRecord?.status === 'PAID' ? (
                    <p className="text-sm font-semibold text-emerald-800">
                      Test payment verified on {formatDateTime(paymentRecord.paidAt)}.
                    </p>
                  ) : isClient ? (
                    <button
                      type="button"
                      disabled={checkoutMutation.isPending}
                      onClick={() => checkoutMutation.mutate()}
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <CreditCard className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {checkoutMutation.isPending
                          ? 'Starting Stripe Test Checkout...'
                          : `Pay ${formatINR(contract.amountMinor)} (Stripe Test Mode)`}
                      </span>
                    </button>
                  ) : (
                    <p className="text-sm text-slate-600">
                      Awaiting optional test payment initiation by client.
                    </p>
                  )}
                </div>
              )}
            </section>
          ) : null}

          {/* Scope Snapshot */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900">Agreed Scope Snapshot</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {contract.scopeSnapshot}
            </p>
          </section>

          {/* Delivery History */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900">Delivery History</h2>
            {!deliveries.length ? (
              <p className="mt-3 text-sm text-slate-500">No deliveries submitted yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {deliveries.map((d) => (
                  <div key={d.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        Delivery #{d.revisionNumber}
                      </span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={d.reviewStatus} />
                        <span className="text-xs text-slate-500">{formatDateTime(d.createdAt)}</span>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{d.note}</p>
                    {d.deliveryUrl ? (
                      <a
                        href={d.deliveryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline break-all"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{d.deliveryUrl}</span>
                      </a>
                    ) : null}
                    {d.reviewNote ? (
                      <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900">
                        <span className="font-semibold">Client revision feedback: </span>
                        {d.reviewNote}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Timeline */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Activity Timeline</h2>
          {!events.length ? (
            <p className="mt-3 text-sm text-slate-500">No activity recorded yet.</p>
          ) : (
            <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4">
              {events.map((ev) => (
                <li key={ev.id} className="relative">
                  <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-white bg-indigo-600" />
                  <p className="text-xs font-semibold text-slate-900">
                    {ev.eventType.replace(/_/g, ' ')}
                  </p>
                  {ev.note ? <p className="mt-0.5 text-xs text-slate-600">{ev.note}</p> : null}
                  <p className="mt-1 text-[11px] text-slate-400">
                    {ev.actor?.name ? `${ev.actor.name} · ` : ''}
                    {formatDateTime(ev.timestamp)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDialog === 'accept'}
        variant="emerald"
        title="Accept contract offer?"
        description="Accepting commits you to the agreed fixed price and delivery schedule and opens the project immediately."
        confirmLabel="Accept & Start Work"
        isPending={acceptMutation.isPending}
        onConfirm={() => acceptMutation.mutate()}
        onCancel={() => setConfirmDialog(null)}
      />

      <ConfirmDialog
        open={confirmDialog === 'decline'}
        variant="danger"
        title="Decline contract offer?"
        description="Declining marks your bid as rejected and reopens the project so the client can select another freelancer."
        confirmLabel="Decline Offer"
        isPending={declineMutation.isPending}
        onConfirm={() => declineMutation.mutate()}
        onCancel={() => setConfirmDialog(null)}
      />

      <ConfirmDialog
        open={confirmDialog === 'revoke'}
        variant="danger"
        title="Revoke contract offer?"
        description="Revoking withdraws your offer before freelancer acceptance and reopens the project."
        confirmLabel="Revoke Offer"
        isPending={revokeMutation.isPending}
        onConfirm={() => revokeMutation.mutate()}
        onCancel={() => setConfirmDialog(null)}
      />

      <ConfirmDialog
        open={confirmDialog === 'approve'}
        variant="emerald"
        title="Approve delivery and complete contract?"
        description="Approving marks this contract and project as COMPLETED. Further edits or revisions will be locked."
        confirmLabel="Approve & Complete"
        isPending={approveMutation.isPending}
        onConfirm={() => latestPendingDelivery && approveMutation.mutate(latestPendingDelivery.id)}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
}

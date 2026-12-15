import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  MapPin,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import {
  EXPERIENCE_LEVEL_LABELS,
  formatDate,
  formatINR,
  paiseToRupeesInput,
  rupeesInputToPaise,
} from '../../utils/format.js';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';

export function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();

  const [proposal, setProposal] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [deliveryDays, setDeliveryDays] = useState('');
  const [isEditingBid, setIsEditingBid] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmCancelJob, setConfirmCancelJob] = useState(false);
  const [confirmWithdrawBid, setConfirmWithdrawBid] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['job', id],
    queryFn: () => apiRequest(`/jobs/${id}`),
  });

  const job = data?.data;

  const submitBidMutation = useMutation({
    mutationFn: (payload) => apiRequest(`/jobs/${id}/bids`, { method: 'POST', body: payload }),
    onSuccess: () => {
      setFormError('');
      setProposal('');
      setAmountRupees('');
      setDeliveryDays('');
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['freelancer-bids'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setFormError(err.message),
  });

  const updateBidMutation = useMutation({
    mutationFn: ({ bidId, payload }) =>
      apiRequest(`/bids/${bidId}`, { method: 'PATCH', body: payload }),
    onSuccess: () => {
      setFormError('');
      setIsEditingBid(false);
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['freelancer-bids'] });
    },
    onError: (err) => setFormError(err.message),
  });

  const withdrawBidMutation = useMutation({
    mutationFn: (bidId) => apiRequest(`/bids/${bidId}/withdraw`, { method: 'POST' }),
    onSuccess: () => {
      setConfirmWithdrawBid(false);
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['freelancer-bids'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setConfirmWithdrawBid(false);
      setFormError(err.message);
    },
  });

  const cancelJobMutation = useMutation({
    mutationFn: () => apiRequest(`/jobs/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      setConfirmCancelJob(false);
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      setConfirmCancelJob(false);
      setFormError(err.message);
    },
  });

  if (isLoading) return <LoadingSpinner label="Loading project details..." />;
  if (isError) {
    return (
      <div className="space-y-4">
        <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
          <ArrowLeft className="h-4 w-4" />
          Back to jobs
        </Link>
        <ErrorAlert message={error?.message || 'Unable to load this project.'} onRetry={refetch} />
      </div>
    );
  }
  if (!job) return null;

  const amountMinor = rupeesInputToPaise(amountRupees);
  const isOutsideBudget =
    amountMinor !== null &&
    (amountMinor < job.budgetMinMinor || amountMinor > job.budgetMaxMinor);

  const handleBidSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    if (proposal.trim().length < 20) {
      setFormError('Cover letter must be at least 20 characters.');
      return;
    }
    if (!amountMinor) {
      setFormError('Enter a valid fixed price in INR (₹1 to ₹10,00,000).');
      return;
    }
    const days = Number(deliveryDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setFormError('Delivery timeline must be between 1 and 365 days.');
      return;
    }

    if (isEditingBid && job.myBid) {
      updateBidMutation.mutate({
        bidId: job.myBid.id,
        payload: { proposal: proposal.trim(), amountMinor, deliveryDays: days },
      });
    } else {
      submitBidMutation.mutate({
        proposal: proposal.trim(),
        amountMinor,
        deliveryDays: days,
      });
    }
  };

  const startEditBid = () => {
    if (!job.myBid) return;
    setProposal(job.myBid.proposal);
    setAmountRupees(paiseToRupeesInput(job.myBid.amountMinor));
    setDeliveryDays(String(job.myBid.deliveryDays));
    setFormError('');
    setIsEditingBid(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        {job.currentContract ? (
          <Link
            to={`/contracts/${job.currentContract.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            View Active Contract →
          </Link>
        ) : null}
      </div>

      <ErrorAlert message={formError} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Project Details */}
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-2">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                {job.category}
              </span>
              <StatusBadge status={job.status} />
              <span className="text-xs text-slate-500">
                Posted {formatDate(job.createdAt)}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">{job.title}</h1>
          </div>

          <div className="grid gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <span className="text-xs font-medium text-slate-500">Fixed Budget Range</span>
              <p className="mt-0.5 text-base font-bold text-slate-900">
                {formatINR(job.budgetMinMinor)} – {formatINR(job.budgetMaxMinor)}
              </p>
            </div>
            <div>
              <span className="text-xs font-medium text-slate-500">Expected Duration</span>
              <p className="mt-0.5 flex items-center gap-1.5 text-base font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                {job.durationDays} days
              </p>
            </div>
            <div>
              <span className="text-xs font-medium text-slate-500">Experience Level</span>
              <p className="mt-0.5 text-base font-semibold text-slate-900">
                {EXPERIENCE_LEVEL_LABELS[job.experienceLevel] || job.experienceLevel}
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">Project Scope</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {job.description}
            </p>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">Required Skills</h2>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {job.skills?.map((skill) => (
                <span
                  key={skill}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Sidebar: Client Info & Role Actions */}
        <aside className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Posted By
            </h2>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={job.client?.name} tone="indigo" />
              <div>
                <p className="font-semibold text-slate-900">{job.client?.name || 'Client'}</p>
                {job.client?.location ? (
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {job.client.location}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {job.bidCount ?? 0} proposals submitted
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {formatDate(job.client?.createdAt)}
              </span>
            </div>
          </div>

          {/* Client Owner Panel */}
          {job.isOwner ? (
            <div className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-2xs">
              <h2 className="text-base font-semibold text-slate-900">Manage Project</h2>
              <Link
                to={`/client/jobs/${job.id}/bids`}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>Compare Proposals ({job.bidCount ?? 0})</span>
              </Link>

              {job.status === 'OPEN' ? (
                <>
                  <Link
                    to={`/client/jobs/${job.id}/edit`}
                    className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
                      (job.bidCount ?? 0) > 0
                        ? 'border-slate-200 bg-slate-50 text-slate-500'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    <span>Edit Project</span>
                  </Link>
                  {(job.bidCount ?? 0) > 0 ? (
                    <p className="text-xs text-slate-500">
                      Material fields are locked because proposals have already been received.
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setConfirmCancelJob(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Cancel Project</span>
                  </button>
                </>
              ) : null}
            </div>
          ) : null}

          {/* Guest CTA */}
          {!isAuthenticated && job.status === 'OPEN' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h2 className="text-base font-semibold text-slate-900">Interested in this project?</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Sign in or create a Freelancer account to submit your proposal.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Link
                  to="/login"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Sign in to Bid
                </Link>
                <Link
                  to="/register?role=freelancer"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Register as Freelancer
                </Link>
              </div>
            </div>
          ) : null}

          {/* Freelancer Bid Section */}
          {user?.role === 'freelancer' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              {job.myBid && !isEditingBid ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900">Your Proposal</h2>
                    <StatusBadge status={job.myBid.status} />
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Proposed Price</span>
                      <span className="font-bold text-slate-900">
                        {formatINR(job.myBid.amountMinor)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex justify-between">
                      <span className="text-slate-500">Delivery Time</span>
                      <span className="font-semibold text-slate-900">
                        {job.myBid.deliveryDays} days
                      </span>
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-sm text-slate-700">
                    {job.myBid.proposal}
                  </p>

                  {job.myBid.status === 'PENDING' && job.status === 'OPEN' ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={startEditBid}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit Bid
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmWithdrawBid(true)}
                        className="flex-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100"
                      >
                        Withdraw
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : job.status === 'OPEN' ? (
                <form onSubmit={handleBidSubmit} className="space-y-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    {isEditingBid ? 'Edit Your Proposal' : 'Submit a Proposal'}
                  </h2>

                  <div>
                    <label htmlFor="bid-amount" className="block text-sm font-medium text-slate-700">
                      Proposed Fixed Price (INR ₹)
                    </label>
                    <input
                      id="bid-amount"
                      type="number"
                      min="1"
                      max="1000000"
                      required
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                      placeholder="e.g. 7500"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    {isOutsideBudget ? (
                      <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Your price is outside the client&apos;s posted range ({formatINR(job.budgetMinMinor)} –{' '}
                          {formatINR(job.budgetMaxMinor)}). You may still submit it.
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="bid-days" className="block text-sm font-medium text-slate-700">
                      Estimated Delivery (Days)
                    </label>
                    <input
                      id="bid-days"
                      type="number"
                      min="1"
                      max="365"
                      required
                      value={deliveryDays}
                      onChange={(e) => setDeliveryDays(e.target.value)}
                      placeholder="e.g. 10"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="bid-proposal" className="block text-sm font-medium text-slate-700">
                      Cover Letter
                    </label>
                    <textarea
                      id="bid-proposal"
                      rows={5}
                      required
                      minLength={20}
                      maxLength={3000}
                      value={proposal}
                      onChange={(e) => setProposal(e.target.value)}
                      placeholder="Describe your approach, relevant experience, and milestones (min 20 characters)..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="flex gap-2">
                    {isEditingBid ? (
                      <button
                        type="button"
                        onClick={() => setIsEditingBid(false)}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                      >
                        Cancel
                      </button>
                    ) : null}
                    <button
                      type="submit"
                      disabled={submitBidMutation.isPending || updateBidMutation.isPending}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {submitBidMutation.isPending || updateBidMutation.isPending
                          ? 'Saving...'
                          : isEditingBid
                          ? 'Save Changes'
                          : 'Submit Proposal'}
                      </span>
                    </button>
                  </div>
                </form>
              ) : (
                <p className="text-sm text-slate-600">
                  This project is currently <span className="font-semibold">{job.status}</span> and is not accepting new proposals.
                </p>
              )}
            </div>
          ) : null}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancelJob}
        variant="danger"
        title="Cancel this project?"
        description="Cancelling this open project will reject all pending proposals and notify the freelancers. This cannot be undone."
        confirmLabel="Yes, Cancel Project"
        isPending={cancelJobMutation.isPending}
        onConfirm={() => cancelJobMutation.mutate()}
        onCancel={() => setConfirmCancelJob(false)}
      />

      <ConfirmDialog
        open={confirmWithdrawBid}
        variant="danger"
        title="Withdraw your proposal?"
        description="Withdrawing a bid is permanent for this project — you will not be able to submit another bid for the same job."
        confirmLabel="Withdraw Bid"
        isPending={withdrawBidMutation.isPending}
        onConfirm={() => job.myBid && withdrawBidMutation.mutate(job.myBid.id)}
        onCancel={() => setConfirmWithdrawBid(false)}
      />
    </div>
  );
}

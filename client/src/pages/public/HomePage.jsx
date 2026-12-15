import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, FileCheck2, Search, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import { JOB_CATEGORIES } from '../../utils/format.js';
import { JobCard } from '../../components/jobs/JobCard.jsx';
import { EmptyState, ErrorAlert, LoadingCards } from '../../components/ui/StateViews.jsx';

export function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['jobs', 'home-preview'],
    queryFn: () => apiRequest('/jobs', { params: { limit: 6, sort: 'newest' } }),
  });

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/jobs?q=${encodeURIComponent(q)}` : '/jobs');
  };

  const postProjectTarget =
    isAuthenticated && user?.role === 'client'
      ? '/client/jobs/new'
      : isAuthenticated
      ? '/dashboard'
      : '/register?role=client';

  return (
    <div className="space-y-14 pb-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 px-6 py-12 text-white shadow-lg sm:px-10 sm:py-16">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fixed-price project bidding & contract workspace</span>
          </span>

          <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">
            Find the right talent. Build something great.
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-relaxed text-indigo-100 sm:text-lg">
            Publish scoped projects in INR, compare transparent proposals, agree on structured contracts, and collaborate through delivery and approval.
          </p>

          <form onSubmit={handleSearch} className="mt-7 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="home-search" className="sr-only">
              Search projects by title or skill
            </label>
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="home-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search React, Python, UI/UX, Power BI..."
                className="w-full rounded-xl border border-white/20 bg-white py-3 pr-4 pl-11 text-sm text-slate-900 placeholder-slate-400 shadow-sm focus:border-indigo-300"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              Search Jobs
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to={postProjectTarget}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow-xs hover:bg-indigo-50"
            >
              <span>Post a Project</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              <span>Find Work</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section aria-labelledby="categories-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="categories-heading" className="text-xl font-bold text-slate-900">
            Explore by category
          </h2>
          <Link to="/jobs" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
            View all open jobs →
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {JOB_CATEGORIES.map((category) => (
            <Link
              key={category}
              to={`/jobs?category=${encodeURIComponent(category)}`}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {category}
            </Link>
          ))}
        </div>
      </section>

      {/* Live Open Jobs Preview */}
      <section aria-labelledby="recent-jobs-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="recent-jobs-heading" className="text-xl font-bold text-slate-900">
              Latest open projects
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Live opportunities posted by clients on SkillBid
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <span>Browse marketplace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6">
          {isLoading ? (
            <LoadingCards count={6} />
          ) : isError ? (
            <ErrorAlert message={error?.message || 'Unable to load open projects.'} onRetry={refetch} />
          ) : !data?.data?.length ? (
            <EmptyState
              title="No open projects yet"
              description="Be the first client to post a scoped project and invite proposals."
              action={
                <Link
                  to={postProjectTarget}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Post a Project
                </Link>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {data.data.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How SkillBid works */}
      <section aria-labelledby="how-it-works-heading" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10">
        <h2 id="how-it-works-heading" className="text-xl font-bold text-slate-900">
          How SkillBid works
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Structured workflows from project brief to final approval.
        </p>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">1. Post & Compare Bids</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Clients publish clear fixed-budget scopes. Freelancers submit tailored proposals with price and delivery timeline.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">2. Contract Offer & Acceptance</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Selecting a bid reserves the project and snapshots terms into a contract. Both parties collaborate in a private room.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">3. Track, Review & Approve</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Freelancers update progress and submit deliverables. Clients review, request revisions if needed, and approve completion.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-6 py-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-800">
              Ready to launch your next project or submit your first proposal?
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to={isAuthenticated ? '/dashboard' : '/register?role=freelancer'}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {isAuthenticated ? 'Go to Dashboard' : 'Join as Freelancer'}
            </Link>
            <Link
              to={postProjectTarget}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Post a Project
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

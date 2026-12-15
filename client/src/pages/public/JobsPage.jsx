import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { EXPERIENCE_LEVEL_LABELS, JOB_CATEGORIES, rupeesInputToPaise } from '../../utils/format.js';
import { JobCard } from '../../components/jobs/JobCard.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, ErrorAlert, LoadingCards } from '../../components/ui/StateViews.jsx';

export function JobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQ = searchParams.get('q') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialExp = searchParams.get('experienceLevel') || '';
  const initialSort = searchParams.get('sort') || 'newest';
  const initialPage = Math.max(1, Number(searchParams.get('page') || 1));

  const [qInput, setQInput] = useState(initialQ);
  const [debouncedQ, setDebouncedQ] = useState(initialQ);
  const [category, setCategory] = useState(initialCategory);
  const [experienceLevel, setExperienceLevel] = useState(initialExp);
  const [minRupees, setMinRupees] = useState(searchParams.get('minRupees') || '');
  const [maxRupees, setMaxRupees] = useState(searchParams.get('maxRupees') || '');
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(initialPage);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(qInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [qInput]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ) next.set('q', debouncedQ);
    if (category) next.set('category', category);
    if (experienceLevel) next.set('experienceLevel', experienceLevel);
    if (minRupees) next.set('minRupees', minRupees);
    if (maxRupees) next.set('maxRupees', maxRupees);
    if (sort && sort !== 'newest') next.set('sort', sort);
    if (page > 1) next.set('page', String(page));
    setSearchParams(next, { replace: true });
  }, [debouncedQ, category, experienceLevel, minRupees, maxRupees, sort, page, setSearchParams]);

  const minBudgetMinor = minRupees ? rupeesInputToPaise(minRupees) ?? undefined : undefined;
  const maxBudgetMinor = maxRupees ? rupeesInputToPaise(maxRupees) ?? undefined : undefined;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'jobs',
      'list',
      { debouncedQ, category, experienceLevel, minBudgetMinor, maxBudgetMinor, sort, page },
    ],
    queryFn: () =>
      apiRequest('/jobs', {
        params: {
          q: debouncedQ,
          category,
          experienceLevel,
          minBudgetMinor,
          maxBudgetMinor,
          sort,
          page,
          limit: 12,
        },
      }),
  });

  const resetFilters = () => {
    setQInput('');
    setDebouncedQ('');
    setCategory('');
    setExperienceLevel('');
    setMinRupees('');
    setMaxRupees('');
    setSort('newest');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Browse Open Projects</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search fixed-price opportunities and submit proposals directly to clients.
          </p>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset filters</span>
        </button>
      </div>

      {/* Filters Panel */}
      <section
        aria-label="Job search and filters"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label htmlFor="jobs-q" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Search
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="jobs-q"
                type="search"
                value={qInput}
                onChange={(e) => {
                  setQInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Keywords or skills..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="jobs-category" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Category
            </label>
            <select
              id="jobs-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">All Categories</option>
              {JOB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="jobs-exp" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Experience
            </label>
            <select
              id="jobs-exp"
              value={experienceLevel}
              onChange={(e) => {
                setExperienceLevel(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">Any Level</option>
              {Object.entries(EXPERIENCE_LEVEL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="jobs-min-budget" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Min (₹)
              </label>
              <input
                id="jobs-min-budget"
                type="number"
                min="1"
                value={minRupees}
                onChange={(e) => {
                  setMinRupees(e.target.value);
                  setPage(1);
                }}
                placeholder="1000"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="jobs-max-budget" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Max (₹)
              </label>
              <input
                id="jobs-max-budget"
                type="number"
                min="1"
                value={maxRupees}
                onChange={(e) => {
                  setMaxRupees(e.target.value);
                  setPage(1);
                }}
                placeholder="50000"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="jobs-sort" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Sort by
            </label>
            <select
              id="jobs-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="newest">Newest first</option>
              <option value="budget_desc">Highest budget</option>
              <option value="budget_asc">Lowest budget</option>
            </select>
          </div>
        </div>
      </section>

      {/* Results */}
      {isLoading ? (
        <LoadingCards count={6} />
      ) : isError ? (
        <ErrorAlert message={error?.message || 'Could not load projects.'} onRetry={refetch} />
      ) : !data?.data?.length ? (
        <EmptyState
          icon={Filter}
          title="No matching projects found"
          description="Try broadening your search terms or clearing budget and category filters."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Clear all filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.data.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

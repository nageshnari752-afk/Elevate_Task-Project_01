import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import {
  EXPERIENCE_LEVEL_LABELS,
  JOB_CATEGORIES,
  paiseToRupeesInput,
  rupeesInputToPaise,
} from '../../utils/format.js';
import { ErrorAlert, LoadingSpinner } from '../../components/ui/StateViews.jsx';

export function EditJobPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['job', id],
    queryFn: () => apiRequest(`/jobs/${id}`),
  });

  const job = data?.data;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(JOB_CATEGORIES[0]);
  const [experienceLevel, setExperienceLevel] = useState('intermediate');
  const [minRupees, setMinRupees] = useState('');
  const [maxRupees, setMaxRupees] = useState('');
  const [durationDays, setDurationDays] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!job) return;
    setTitle(job.title);
    setCategory(job.category);
    setExperienceLevel(job.experienceLevel);
    setMinRupees(paiseToRupeesInput(job.budgetMinMinor));
    setMaxRupees(paiseToRupeesInput(job.budgetMaxMinor));
    setDurationDays(String(job.durationDays));
    setSkillsText((job.skills || []).join(', '));
    setDescription(job.description);
  }, [job]);

  const updateMutation = useMutation({
    mutationFn: (payload) => apiRequest(`/jobs/${id}`, { method: 'PATCH', body: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate(`/jobs/${id}`);
    },
    onError: (err) => setFormError(err.message),
  });

  if (isLoading) return <LoadingSpinner label="Loading project..." />;
  if (isError) return <ErrorAlert message={error?.message || 'Unable to load project.'} />;
  if (!job) return null;

  const isLocked = job.status !== 'OPEN' || (job.bidCount ?? 0) > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    const minMinor = rupeesInputToPaise(minRupees);
    const maxMinor = rupeesInputToPaise(maxRupees);
    if (!minMinor || !maxMinor || maxMinor < minMinor) {
      setFormError('Enter valid budgets with maximum >= minimum.');
      return;
    }
    const skills = Array.from(
      new Set(
        skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
    updateMutation.mutate({
      title: title.trim(),
      category,
      experienceLevel,
      budgetMinMinor: minMinor,
      budgetMaxMinor: maxMinor,
      durationDays: Number(durationDays),
      skills,
      description: description.trim(),
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={`/jobs/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to project</span>
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <h1 className="text-2xl font-bold text-slate-900">Edit Project</h1>
        {isLocked ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            This project cannot be edited because it is either not OPEN or already has active bids. You can cancel an open project from the project page if needed.
          </div>
        ) : null}

        <div className="mt-4">
          <ErrorAlert message={formError} />
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="edit-title" className="block text-sm font-medium text-slate-700">
              Title
            </label>
            <input
              id="edit-title"
              type="text"
              required
              disabled={isLocked}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="edit-category"
                disabled={isLocked}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm disabled:bg-slate-100"
              >
                {JOB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-exp" className="block text-sm font-medium text-slate-700">
                Experience Level
              </label>
              <select
                id="edit-exp"
                disabled={isLocked}
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm disabled:bg-slate-100"
              >
                {Object.entries(EXPERIENCE_LEVEL_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="edit-min" className="block text-sm font-medium text-slate-700">
                Min Budget (₹)
              </label>
              <input
                id="edit-min"
                type="number"
                disabled={isLocked}
                value={minRupees}
                onChange={(e) => setMinRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label htmlFor="edit-max" className="block text-sm font-medium text-slate-700">
                Max Budget (₹)
              </label>
              <input
                id="edit-max"
                type="number"
                disabled={isLocked}
                value={maxRupees}
                onChange={(e) => setMaxRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label htmlFor="edit-days" className="block text-sm font-medium text-slate-700">
                Days
              </label>
              <input
                id="edit-days"
                type="number"
                disabled={isLocked}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-skills" className="block text-sm font-medium text-slate-700">
              Skills (comma-separated)
            </label>
            <input
              id="edit-skills"
              type="text"
              disabled={isLocked}
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <div>
            <label htmlFor="edit-desc" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="edit-desc"
              rows={5}
              disabled={isLocked}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={isLocked || updateMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{updateMutation.isPending ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

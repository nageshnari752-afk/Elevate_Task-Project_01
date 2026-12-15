import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, PlusCircle } from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import {
  EXPERIENCE_LEVEL_LABELS,
  formatINR,
  JOB_CATEGORIES,
  rupeesInputToPaise,
} from '../../utils/format.js';
import { ErrorAlert } from '../../components/ui/StateViews.jsx';

export function PostJobPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(JOB_CATEGORIES[0]);
  const [experienceLevel, setExperienceLevel] = useState('intermediate');
  const [minRupees, setMinRupees] = useState('5000');
  const [maxRupees, setMaxRupees] = useState('12000');
  const [durationDays, setDurationDays] = useState('14');
  const [skillsText, setSkillsText] = useState('React, Node.js, Tailwind CSS');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const createMutation = useMutation({
    mutationFn: (payload) => apiRequest('/jobs', { method: 'POST', body: payload }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['client-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      navigate(`/jobs/${res.data.id}`);
    },
    onError: (err) => setError(err.message),
  });

  const parsedSkills = Array.from(
    new Set(
      skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 15);

  const minMinor = rupeesInputToPaise(minRupees);
  const maxMinor = rupeesInputToPaise(maxRupees);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 5) {
      setError('Project title must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 20) {
      setError('Project description must be at least 20 characters.');
      return;
    }
    if (!minMinor || !maxMinor) {
      setError('Enter valid budgets between ₹1 and ₹10,00,000.');
      return;
    }
    if (maxMinor < minMinor) {
      setError('Maximum budget must be greater than or equal to minimum budget.');
      return;
    }
    const days = Number(durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setError('Duration must be an integer between 1 and 365 days.');
      return;
    }
    if (parsedSkills.length < 1) {
      setError('Add at least one required skill (comma-separated).');
      return;
    }

    createMutation.mutate({
      title: title.trim(),
      category,
      experienceLevel,
      budgetMinMinor: minMinor,
      budgetMaxMinor: maxMinor,
      durationDays: days,
      skills: parsedSkills,
      description: description.trim(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link to="/client/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to dashboard</span>
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Post a New Project</h1>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs lg:col-span-2"
        >
          <ErrorAlert message={error} />

          <div>
            <label htmlFor="job-title" className="block text-sm font-medium text-slate-700">
              Project Title
            </label>
            <input
              id="job-title"
              type="text"
              required
              minLength={5}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Build a responsive SaaS analytics dashboard"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="job-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="job-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {JOB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="job-exp" className="block text-sm font-medium text-slate-700">
                Experience Level
              </label>
              <select
                id="job-exp"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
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
              <label htmlFor="job-min-budget" className="block text-sm font-medium text-slate-700">
                Min Budget (INR ₹)
              </label>
              <input
                id="job-min-budget"
                type="number"
                min="1"
                max="1000000"
                required
                value={minRupees}
                onChange={(e) => setMinRupees(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="job-max-budget" className="block text-sm font-medium text-slate-700">
                Max Budget (INR ₹)
              </label>
              <input
                id="job-max-budget"
                type="number"
                min="1"
                max="1000000"
                required
                value={maxRupees}
                onChange={(e) => setMaxRupees(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="job-duration" className="block text-sm font-medium text-slate-700">
                Expected Days
              </label>
              <input
                id="job-duration"
                type="number"
                min="1"
                max="365"
                required
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="job-skills" className="block text-sm font-medium text-slate-700">
              Required Skills (comma-separated)
            </label>
            <input
              id="job-skills"
              type="text"
              required
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, Node.js, MongoDB"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="job-description" className="block text-sm font-medium text-slate-700">
              Project Description & Deliverables
            </label>
            <textarea
              id="job-description"
              rows={6}
              required
              minLength={20}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline key features, deliverables, and acceptance expectations (min 20 characters)..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{createMutation.isPending ? 'Publishing...' : 'Publish Project'}</span>
          </button>
        </form>

        {/* Live Preview Card */}
        <aside className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Live Marketplace Preview
          </h2>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              {category}
            </span>
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              {title.trim() || 'Your project title will appear here'}
            </h3>
            <p className="mt-2 line-clamp-3 text-sm text-slate-600">
              {description.trim() || 'Your detailed scope summary will help freelancers write accurate proposals.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {parsedSkills.slice(0, 4).map((skill) => (
                <span key={skill} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                  {skill}
                </span>
              ))}
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Budget</span>
                <span className="font-semibold text-slate-900">
                  {minMinor ? formatINR(minMinor) : '₹—'} – {maxMinor ? formatINR(maxMinor) : '₹—'}
                </span>
              </div>
              <div className="mt-1 flex justify-between text-xs text-slate-500">
                <span>Duration: {durationDays || '—'} days</span>
                <span>{EXPERIENCE_LEVEL_LABELS[experienceLevel]}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/api.js';
import {
  EXPERIENCE_LEVEL_LABELS,
  paiseToRupeesInput,
  rupeesInputToPaise,
} from '../../utils/format.js';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { ErrorAlert } from '../../components/ui/StateViews.jsx';

export function ProfilePage() {
  const { user, setUser } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [location, setLocation] = useState(user?.location || '');
  const [skillsText, setSkillsText] = useState((user?.skills || []).join(', '));
  const [experienceLevel, setExperienceLevel] = useState(user?.experienceLevel || '');
  const [portfolioText, setPortfolioText] = useState((user?.portfolioLinks || []).join('\n'));
  const [hourlyRupees, setHourlyRupees] = useState(
    user?.displayHourlyRateMinor ? paiseToRupeesInput(user.displayHourlyRateMinor) : ''
  );
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setBio(user.bio || '');
    setLocation(user.location || '');
    setSkillsText((user.skills || []).join(', '));
    setExperienceLevel(user.experienceLevel || '');
    setPortfolioText((user.portfolioLinks || []).join('\n'));
    setHourlyRupees(user.displayHourlyRateMinor ? paiseToRupeesInput(user.displayHourlyRateMinor) : '');
  }, [user]);

  const saveMutation = useMutation({
    mutationFn: (payload) => apiRequest('/users/me', { method: 'PATCH', body: payload }),
    onSuccess: (res) => {
      setUser(res.data);
      setError('');
      setSavedNotice('Profile saved successfully.');
    },
    onError: (err) => {
      setSavedNotice('');
      setError(err.message);
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSavedNotice('');

    if (name.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }

    const payload = {
      name: name.trim(),
      bio: bio.trim(),
      location: location.trim(),
    };

    if (user?.role === 'freelancer') {
      payload.skills = Array.from(
        new Set(
          skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      ).slice(0, 20);
      payload.experienceLevel = experienceLevel;
      payload.portfolioLinks = portfolioText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5);
      if (hourlyRupees.trim() === '') {
        payload.displayHourlyRateMinor = null;
      } else {
        const paise = rupeesInputToPaise(hourlyRupees);
        if (!paise) {
          setError('Display hourly rate must be a valid INR amount (₹1 to ₹10,00,000).');
          return;
        }
        payload.displayHourlyRateMinor = paise;
      }
    }

    saveMutation.mutate(payload);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-4">
          <Avatar name={user?.name} size="lg" tone={user?.role === 'client' ? 'indigo' : 'emerald'} />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{user?.name}</h1>
            <p className="text-sm text-slate-600">{user?.email}</p>
            <span className="mt-1 inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
              {user?.role} account (immutable)
            </span>
          </div>
        </div>
        {user?.role === 'freelancer' ? (
          <Link
            to={`/freelancers/${user.id}`}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View Public Profile
          </Link>
        ) : null}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
      >
        <h2 className="text-lg font-bold text-slate-900">Edit Profile</h2>
        <ErrorAlert message={error} />
        {savedNotice ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="prof-location" className="block text-sm font-medium text-slate-700">
              Location
            </label>
            <input
              id="prof-location"
              type="text"
              maxLength={120}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Bengaluru, India"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-sm font-medium text-slate-700">
            Bio
          </label>
          <textarea
            id="prof-bio"
            rows={4}
            maxLength={1200}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell clients or freelancers about your background..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        {user?.role === 'freelancer' ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-exp" className="block text-sm font-medium text-slate-700">
                  Experience Level
                </label>
                <select
                  id="prof-exp"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm"
                >
                  <option value="">Not specified</option>
                  {Object.entries(EXPERIENCE_LEVEL_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prof-rate" className="block text-sm font-medium text-slate-700">
                  Display Hourly Rate (INR ₹, display-only)
                </label>
                <input
                  id="prof-rate"
                  type="number"
                  min="1"
                  max="1000000"
                  value={hourlyRupees}
                  onChange={(e) => setHourlyRupees(e.target.value)}
                  placeholder="Optional reference rate"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-skills" className="block text-sm font-medium text-slate-700">
                Skills (comma-separated, up to 20)
              </label>
              <input
                id="prof-skills"
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="React, Node.js, MongoDB, Figma"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-portfolio" className="block text-sm font-medium text-slate-700">
                Portfolio Links (one valid http/https URL per line, max 5)
              </label>
              <textarea
                id="prof-portfolio"
                rows={3}
                value={portfolioText}
                onChange={(e) => setPortfolioText(e.target.value)}
                placeholder="https://github.com/your-handle"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </>
        ) : null}

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{saveMutation.isPending ? 'Saving...' : 'Save Profile'}</span>
        </button>
      </form>
    </div>
  );
}

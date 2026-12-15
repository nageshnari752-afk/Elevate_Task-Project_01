import { Link } from 'react-router-dom';
import { Briefcase } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Briefcase className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>SkillBid</span>
          <span className="font-normal text-slate-500">· Fixed-Price Freelance Marketplace MVP</span>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-600">
          <Link to="/jobs" className="hover:text-indigo-600">
            Browse Projects
          </Link>
          <Link to="/register?role=client" className="hover:text-indigo-600">
            Hire Talent
          </Link>
          <Link to="/register?role=freelancer" className="hover:text-indigo-600">
            Find Work
          </Link>
        </div>
      </div>
    </footer>
  );
}

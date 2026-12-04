import React from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';

interface TopNavLandingProps {
  isAuthenticated: boolean;
}

export const TopNavLanding: React.FC<TopNavLandingProps> = ({ isAuthenticated }) => {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
        <Link to="/" className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded">
          <BrandMark />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#how-it-works"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
          >
            How It Works
          </a>
          <a
            href="#features"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
          >
            Features
          </a>
          <a
            href="#verification"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
          >
            Verification
          </a>
          <a
            href="#formats"
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
          >
            Formats
          </a>
          <Link
            to={isAuthenticated ? '/app/overview' : '/login'}
            className="whitespace-nowrap shrink-0 hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
          >
            {isAuthenticated ? 'Workspace' : 'Sign In'}
          </Link>
        </nav>

        <div className="shrink-0">
          <Link
            to={isAuthenticated ? '/app/overview' : '/register'}
            className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Start Exploring
          </Link>
        </div>
      </div>
    </header>
  );
};

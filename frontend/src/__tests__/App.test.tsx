import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '../App';
import { getFrontendConfig } from '../utils/env';

describe('DocuLens Phase 2 Frontend', () => {
  it('resolves non-blocking frontend env with default /api base URL', () => {
    const config = getFrontendConfig();
    expect(config.apiBaseUrl).toBe('/api');
    expect(config.runtimeMode).toBe('phase2-preview');
  });

  it('renders the DocuLens landing page with hero headline and interactive verification demo', async () => {
    window.history.pushState({}, '', '/');
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: /Your Documents\. Your Answers\. Every Source Verified\./i,
      })
    ).toBeInTheDocument();

    const citationBtn = screen.getByRole('button', { name: /Citation \[2\]/i });
    await user.click(citationBtn);

    expect(
      screen.getByText(/when maximum reranked similarity falls below 0\.35/i)
    ).toBeInTheDocument();
  });

  it('validates password matching on registration', async () => {
    window.history.pushState({}, '', '/register');
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/Full name/i), 'Alex Mercer');
    await user.type(screen.getByLabelText(/Email address/i), 'alex@doculens.ai');
    await user.type(screen.getByLabelText(/^Password$/i), 'Research123');
    await user.type(screen.getByLabelText(/Confirm password/i), 'Different123');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/Passwords do not match/i);
  });

  it('redirects unauthenticated /app/overview visits to /login and validates login inputs', async () => {
    window.history.pushState({}, '', '/app/overview');
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: /Sign in to DocuLens/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email address/i);
  });

  it('allows entering preview workspace, navigating to AI Research Chat, and opening a cited source page', async () => {
    window.history.pushState({}, '', '/login');
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Enter Preview Workspace/i }));
    expect(screen.getByRole('heading', { name: /Welcome back, Dr\. Elena Vance/i })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /AI Research Chat/i }));
    const viewSourceButtons = screen.getAllByRole('button', { name: /View source/i });
    await user.click(viewSourceButtons[0]);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/Viewing Page 8/i);
  });
});

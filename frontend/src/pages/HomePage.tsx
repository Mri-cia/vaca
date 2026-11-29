import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

function formatDate(isoValue: string | undefined): string {
  if (!isoValue) {
    return '—';
  }
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) {
    return isoValue;
  }
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HomePage() {
  const { user, refreshMe, logout } = useAuth();
  const navigate = useNavigate();

  const [isVerifying, setIsVerifying] = useState(false);
  const [lastVerifiedAt, setLastVerifiedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verifySession = useCallback(
    async (signal?: AbortSignal) => {
      setIsVerifying(true);
      setError(null);
      try {
        await refreshMe(signal);
        setLastVerifiedAt(new Date().toISOString());
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Unable to verify session.');
        }
      } finally {
        if (!signal?.aborted) {
          setIsVerifying(false);
        }
      }
    },
    [refreshMe],
  );

  useEffect(() => {
    const controller = new AbortController();
    void verifySession(controller.signal);
    return () => {
      controller.abort();
    };
  }, [verifySession]);

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <section className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-vaca-border pb-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-vaca-muted uppercase">
            Active Session
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-vaca-white sm:text-4xl">
            Member Profile
          </h1>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-vaca-green/30 bg-vaca-green/10 px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-vaca-green uppercase">
          <span className="h-2 w-2 rounded-full bg-vaca-green" aria-hidden="true" />
          In-Memory Bearer JWT
        </span>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 rounded border border-vaca-red/50 bg-vaca-red/10 px-4 py-3 text-sm text-vaca-text"
        >
          {error}
        </div>
      ) : null}

      <div className="mt-8 rounded-md border border-vaca-elevated bg-vaca-surface p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
              Authenticated Account
            </p>
            <p className="mt-1.5 font-serif text-2xl text-vaca-white">
              {user?.email ?? 'Verifying account...'}
            </p>
            <p className="mt-1 text-xs text-vaca-subtle">
              Verified via <code className="text-vaca-blue">GET /api/auth/me</code> using an
              in-memory Bearer token.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void verifySession()}
              disabled={isVerifying}
              className="cursor-pointer rounded bg-vaca-green-cta px-4 py-2 text-[11px] font-bold tracking-[0.1em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isVerifying ? 'Verifying...' : 'Refresh Session'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="cursor-pointer rounded border border-vaca-border px-4 py-2 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
            >
              Sign Out
            </button>
          </div>
        </div>

        <dl className="mt-8 grid gap-4 border-t border-vaca-elevated pt-6 sm:grid-cols-3">
          <div className="rounded border border-vaca-elevated bg-vaca-bg/60 p-4">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
              Account ID
            </dt>
            <dd className="mt-1.5 break-all font-mono text-xs text-vaca-text">
              {user?.id ?? '—'}
            </dd>
          </div>

          <div className="rounded border border-vaca-elevated bg-vaca-bg/60 p-4">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
              Member Since
            </dt>
            <dd className="mt-1.5 text-sm text-vaca-text">{formatDate(user?.createdAt)}</dd>
          </div>

          <div className="rounded border border-vaca-elevated bg-vaca-bg/60 p-4">
            <dt className="text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase">
              Last Verified
            </dt>
            <dd className="mt-1.5 text-sm text-vaca-text">
              {isVerifying ? 'Checking...' : formatDate(lastVerifiedAt ?? undefined)}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

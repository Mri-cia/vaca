import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

interface LoginLocationState {
  registered?: boolean;
  email?: string;
}

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = (location.state as LoginLocationState | null) ?? null;

  const [email, setEmail] = useState(state?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError({ status: 400, message: 'Please enter both your email and password.' });
      return;
    }

    setIsSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setError({
            status: 429,
            message: 'Too many sign-in attempts. Please wait a minute before trying again.',
          });
        } else if (err.status === 401) {
          setError({
            status: 401,
            message: 'Invalid email or password.',
          });
        } else {
          setError({ status: err.status, message: err.message });
        }
      } else {
        setError({ status: 0, message: 'Unexpected error while signing in.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1100px] items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-md rounded-md border border-vaca-elevated bg-vaca-surface p-7 shadow-2xl sm:p-8">
        <div className="border-b border-vaca-border pb-3">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-vaca-muted uppercase">
            Member Access
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-vaca-white">
            Sign in to Vaca
          </h1>
        </div>

        {state?.registered ? (
          <div
            role="status"
            className="mt-5 rounded border border-vaca-green/40 bg-vaca-green/10 px-3.5 py-2.5 text-sm text-vaca-text"
          >
            Account created. Sign in with your email and password to continue.
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className={`mt-5 rounded border px-3.5 py-2.5 text-sm ${
              error.status === 429
                ? 'border-vaca-orange/50 bg-vaca-orange/10 text-vaca-text'
                : 'border-vaca-red/50 bg-vaca-red/10 text-vaca-text'
            }`}
          >
            {error.message}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
            >
              Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="reader@example.com"
              className="mt-1.5 w-full rounded border border-vaca-border bg-vaca-elevated px-3.5 py-2.5 text-sm text-vaca-white placeholder:text-vaca-subtle focus:border-vaca-green focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
            >
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 w-full rounded border border-vaca-border bg-vaca-elevated px-3.5 py-2.5 text-sm text-vaca-white placeholder:text-vaca-subtle focus:border-vaca-green focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full cursor-pointer rounded bg-vaca-green-cta px-4 py-2.5 text-xs font-bold tracking-[0.12em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 border-t border-vaca-elevated pt-4 text-center text-xs text-vaca-muted">
          New to Vaca?{' '}
          <Link to="/register" className="font-semibold text-vaca-blue hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </section>
  );
}

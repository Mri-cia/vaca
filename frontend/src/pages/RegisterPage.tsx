import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register(trimmedEmail, password);
      navigate('/login', {
        replace: true,
        state: { registered: true, email: trimmedEmail },
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unexpected error while creating your account.');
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
            Join the Reading Room
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-vaca-white">
            Create a Vaca account
          </h1>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-5 rounded border border-vaca-red/50 bg-vaca-red/10 px-3.5 py-2.5 text-sm text-vaca-text"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          <div>
            <label
              htmlFor="register-email"
              className="block text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
            >
              Email
            </label>
            <input
              id="register-email"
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
              htmlFor="register-password"
              className="block text-[11px] font-semibold tracking-[0.1em] text-vaca-muted uppercase"
            >
              Password
            </label>
            <input
              id="register-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 w-full rounded border border-vaca-border bg-vaca-elevated px-3.5 py-2.5 text-sm text-vaca-white placeholder:text-vaca-subtle focus:border-vaca-green focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-vaca-subtle">
              Minimum 8 characters. Stored hashed with bcrypt.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full cursor-pointer rounded bg-vaca-green-cta px-4 py-2.5 text-xs font-bold tracking-[0.12em] text-vaca-white uppercase transition-colors hover:bg-vaca-green hover:text-vaca-bg disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 border-t border-vaca-elevated pt-4 text-center text-xs text-vaca-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-vaca-blue hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}

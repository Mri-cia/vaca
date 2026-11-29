import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [navSearch, setNavSearch] = useState('');

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = navSearch.trim();
    if (trimmed) {
      navigate(`/books?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/books');
    }
  };

  const isBooksActive =
    location.pathname === '/books' || location.pathname.startsWith('/books/');
  const isShelfActive = location.pathname === '/shelf';
  const isAccountActive = location.pathname === '/account';

  return (
    <header className="border-b border-vaca-elevated bg-vaca-bg/95 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-[1100px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:flex-nowrap sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to={isAuthenticated ? '/books' : '/login'}
            className="group inline-flex items-center gap-2.5 focus:outline-none"
            aria-label="Vaca home"
          >
            <span className="text-xl font-bold tracking-tight text-vaca-white">vaca</span>
          </Link>

          {isAuthenticated ? (
            <nav aria-label="Catalog navigation" className="flex items-center gap-5">
              <Link
                to="/books"
                className={`text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                  isBooksActive ? 'text-vaca-white' : 'text-vaca-muted hover:text-vaca-white'
                }`}
              >
                Books
              </Link>
              <Link
                to="/shelf"
                className={`text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                  isShelfActive ? 'text-vaca-white' : 'text-vaca-muted hover:text-vaca-white'
                }`}
              >
                My Shelf
              </Link>
            </nav>
          ) : null}
        </div>

        {isAuthenticated ? (
          <div className="flex w-full items-center justify-end gap-3 sm:w-auto sm:gap-4">
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="relative flex-1 sm:w-52 sm:flex-initial md:w-64"
            >
              <label htmlFor="navbar-book-search" className="sr-only">
                Search books
              </label>
              <input
                id="navbar-book-search"
                type="search"
                value={navSearch}
                onChange={(event) => setNavSearch(event.target.value)}
                placeholder="Search books..."
                className="w-full rounded-full border border-vaca-border/70 bg-vaca-elevated px-3.5 py-1.5 pr-9 text-xs text-vaca-white placeholder:text-vaca-muted focus:border-vaca-green focus:bg-vaca-surface focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit book search"
                className="absolute inset-y-0 right-2.5 flex cursor-pointer items-center text-vaca-muted transition-colors hover:text-vaca-white"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="6" />
                  <path d="M13.5 13.5L17.5 17.5" strokeLinecap="round" />
                </svg>
              </button>
            </form>

            <Link
              to="/account"
              className={`hidden max-w-[180px] truncate text-xs font-medium transition-colors md:inline ${
                isAccountActive ? 'text-vaca-white underline underline-offset-4' : 'text-vaca-muted hover:text-vaca-white'
              }`}
              title={user?.email ?? 'Account'}
            >
              {user?.email ?? 'Account'}
            </Link>

            <Link
              to="/account"
              className={`text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors md:hidden ${
                isAccountActive ? 'text-vaca-white' : 'text-vaca-muted hover:text-vaca-white'
              }`}
            >
              Account
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="shrink-0 cursor-pointer rounded border border-vaca-border px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] text-vaca-text uppercase transition-colors hover:border-vaca-white hover:text-vaca-white"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <nav aria-label="Primary navigation" className="flex items-center gap-5">
            <Link
              to="/login"
              className={`text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                location.pathname === '/login'
                  ? 'text-vaca-white'
                  : 'text-vaca-muted hover:text-vaca-white'
              }`}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className={`rounded px-3 py-1.5 text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors ${
                location.pathname === '/register'
                  ? 'bg-vaca-green text-vaca-bg'
                  : 'bg-vaca-green-cta text-vaca-white hover:bg-vaca-green hover:text-vaca-bg'
              }`}
            >
              Create Account
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

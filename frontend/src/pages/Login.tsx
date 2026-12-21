import { Logo, ThemeToggle } from "../components/Logo";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { authConfigured } from "../lib/supabase";

const GITHUB_PATH =
  "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z";

export default function Login() {
  const { user, loading, signInWithGitHub, continueAsGuest } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/builder";
  if (!loading && user) return <Navigate to={from} replace />;

  return (
    <div className="relative flex min-h-full items-center justify-center bg-[radial-gradient(46rem_26rem_at_50%_115%,rgb(var(--sky-500)/0.2),transparent_70%)] p-6">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-10 flex w-fit items-center gap-2 text-slate-300 hover:text-bone">
          <Logo className="h-7 w-7" /> NeuraSim
        </Link>
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <h1 className="display text-6xl text-bone">Come in.</h1>
        <p className="mb-8 mt-5 text-lg leading-relaxed text-slate-300">
          Sign in to put your name on reports, or walk straight in as a guest. Everything in the lab works either way.
        </p>
        <button
          className="btn-primary w-full justify-center py-3 text-base"
          disabled={!authConfigured}
          onClick={signInWithGitHub}
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden>
            <path d={GITHUB_PATH} />
          </svg>
          Sign in with GitHub
        </button>
        {!authConfigured && (
          <p className="mt-2 text-sm text-slate-400">
            GitHub sign-in is not set up on this copy of NeuraSim.
          </p>
        )}
        <button className="btn-ghost mt-3 w-full justify-center py-3 text-base" onClick={continueAsGuest}>
          Continue as guest
        </button>
      </div>
    </div>
  );
}

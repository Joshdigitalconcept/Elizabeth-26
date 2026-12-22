import { useState, type FormEvent } from 'react';
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { ArrowLeft, Loader2, Lock } from 'lucide-react';
import { auth } from '../../lib/firebase';

interface AdminLoginProps {
  onBackToSite: () => void;
}

export function AdminLogin({ onBackToSite }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (loading || googleLoading) return;
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both your administrator email and password.');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email and password sign-in is not enabled yet in Firebase Authentication. Use Google Sign-In below, or enable Email/Password in the Firebase Console.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Invalid email or password. Please verify your administrator credentials.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many sign-in attempts. Please wait a few minutes and try again.');
      } else {
        setError('Unable to sign in right now. Please check your credentials and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (loading || googleLoading) return;
    setError(null);
    setGoogleLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in was cancelled before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Please allow pop-ups in your browser to continue with Google sign-in.');
      } else {
        setError('Google sign-in could not be completed. Please try again.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF9F5] text-[#2A1E24] flex flex-col justify-between">
      <header className="border-b border-[#E6DCE6]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-14 flex items-center justify-between">
          <span className="font-editorial text-xl font-semibold tracking-tight text-[#5B2358]">
            Legal and Blessed <span className="text-[#C89B3C] italic">&apos;26</span>
          </span>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5B65] hover:text-[#5B2358] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Website</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md border border-[#C89B3C]/65 bg-[#FFFFFF] p-7 sm:p-9 shadow-[0_14px_40px_rgba(91,35,88,0.06)]">
          <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#C89B3C] font-medium">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Private Dashboard</span>
          </div>

          <h1 className="mt-2.5 font-editorial text-3xl sm:text-4xl font-semibold text-[#5B2358]">
            Administrator Sign In
          </h1>
          <p className="mt-2 text-sm text-[#6E5B65] leading-relaxed">
            Access is restricted strictly to Elizabeth and authorized administrators. Public
            registration is disabled.
          </p>

          <form onSubmit={handleEmailLogin} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-1.5"
              >
                Email address
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="elizabeth@example.com"
                className="w-full bg-[#F6EFF6]/65 border border-[#E6DCE6] px-4 py-3 text-sm text-[#2A1E24] placeholder:text-[#9A8892] focus:outline-none focus:border-[#5B2358] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs tracking-[0.12em] uppercase text-[#6E5B65] mb-1.5"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full bg-[#F6EFF6]/65 border border-[#E6DCE6] px-4 py-3 text-sm text-[#2A1E24] placeholder:text-[#9A8892] focus:outline-none focus:border-[#5B2358] transition-colors"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="border border-[#7C2D12]/30 bg-[#FEF2F2] text-[#7C2D12] px-4 py-3 text-xs leading-relaxed"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 border-t border-[#E6DCE6]" />
            <span className="text-xs text-[#6E5B65]">or</span>
            <div className="flex-1 border-t border-[#E6DCE6]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading || googleLoading}
            className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-medium border border-[#C89B3C] bg-[#FDF9F5] text-[#5B2358] hover:bg-[#F6EFF6] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {googleLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Connecting...</span>
              </>
            ) : (
              <span>Sign in with Google</span>
            )}
          </button>
        </div>
      </main>

      <footer className="border-t border-[#E6DCE6] py-4 text-center text-xs text-[#6E5B65]">
        Protected Keepsake Administration · No public access
      </footer>
    </div>
  );
}

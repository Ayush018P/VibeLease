import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { loginSchema, registerSchema } from '@vibelease/shared';
import { ArrowRight, Compass } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../lib/api';

const hasGoogleAuth = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

type AuthFormValues = {
  email: string;
  password: string;
};

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [serverError, setServerError] = useState('');
  const [demoLoading, setDemoLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { login, register: registerUser, loginWithGoogle, startDemoSession } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(mode === 'login' ? loginSchema : registerSchema),
  });

  const onSubmit = async (values: AuthFormValues) => {
    setServerError('');
    try {
      const u =
        mode === 'login'
          ? await login(values.email, values.password)
          : await registerUser(values.email, values.password);
      navigate(u.onboardingCompleted ? '/discover' : '/onboarding');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to authenticate');
    }
  };

  const handleDemo = async () => {
    setServerError('');
    setDemoLoading(true);
    try {
      await startDemoSession();
      navigate('/discover');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to start demo session');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-7.5rem)] grid lg:grid-cols-12 gap-10 lg:gap-12 items-center py-4 sm:py-8">
      <div className="lg:col-span-7 space-y-8">
        <div className="space-y-4">
          <p className="text-xs uppercase tracking-widest text-forest font-semibold">
            Pune Co-living &amp; Flatmate Discovery
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] text-charcoal leading-[1.15] tracking-tight">
            Align on habits, boundaries, and rent before signing an 11-month lease.
          </h1>
          <p className="text-muted text-base max-w-xl leading-relaxed">
            Built for students and working professionals in Pune who want fewer surprises after
            moving in—combining transparent compatibility, private house scenarios, and mutual
            living agreements.
          </p>
        </div>

        <div className="border-t border-border pt-6 space-y-4 max-w-xl">
          <div className="flex gap-4 items-baseline">
            <span className="font-serif text-sm text-forest font-semibold">01</span>
            <p className="text-sm text-charcoal">
              <strong className="font-medium">Bidirectional habits:</strong> Define your own routine
              separately from what you accept in a flatmate, with clear non-negotiables.
            </p>
          </div>
          <div className="flex gap-4 items-baseline">
            <span className="font-serif text-sm text-forest font-semibold">02</span>
            <p className="text-sm text-charcoal">
              <strong className="font-medium">Private scenario checks:</strong> Compare how you both
              handle guests, AC bills, and late rent without exposing raw answers.
            </p>
          </div>
          <div className="flex gap-4 items-baseline">
            <span className="font-serif text-sm text-forest font-semibold">03</span>
            <p className="text-sm text-charcoal">
              <strong className="font-medium">Mutual living agreements:</strong> Propose,
              counter-propose, and mutually accept house expectations before moving in.
            </p>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={handleDemo}
            disabled={demoLoading}
            className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-terracotta text-white font-medium text-sm hover:bg-terracotta-dark transition-colors disabled:opacity-60"
          >
            <Compass className="w-4 h-4" />
            {demoLoading ? 'Preparing Pune Demo...' : 'Explore Isolated Pune Demo'}
          </button>
          <p className="text-xs text-muted mt-2">
            Uses isolated fictional Pune profiles across Baner, Kharadi, Kothrud, and Wakad.
          </p>
        </div>
      </div>

      <div className="lg:col-span-5">
        <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8">
          <div className="flex border-b border-border mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setServerError('');
              }}
              className={`flex-1 pb-3 text-sm font-medium border-b-2 transition-colors ${
                mode === 'login'
                  ? 'border-forest text-charcoal'
                  : 'border-transparent text-muted hover:text-charcoal'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setServerError('');
              }}
              className={`flex-1 pb-3 text-sm font-medium border-b-2 transition-colors ${
                mode === 'register'
                  ? 'border-forest text-charcoal'
                  : 'border-transparent text-muted hover:text-charcoal'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-charcoal mb-1.5">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                {...register('email')}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-canvas/40 text-sm focus:border-forest"
              />
              {errors.email && (
                <p className="text-xs text-terracotta-dark mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-charcoal mb-1.5"
              >
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                {...register('password')}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-canvas/40 text-sm focus:border-forest"
              />
              {errors.password && (
                <p className="text-xs text-terracotta-dark mt-1">{errors.password.message}</p>
              )}
            </div>

            {serverError && (
              <div className="p-3 rounded-xl bg-terracotta-soft border border-terracotta/30 text-xs text-terracotta-dark">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || googleLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-forest text-white text-sm font-medium hover:bg-forest-dark transition-colors disabled:opacity-60"
            >
              {isSubmitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign in to VibeLease'
                  : 'Create account & continue'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {hasGoogleAuth && (
            <div className="mt-5 pt-5 border-t border-border space-y-3">
              <p className="text-[11px] uppercase tracking-widest text-muted text-center">
                Or continue with Google
              </p>
              <div className="flex justify-center">
                {googleLoading ? (
                  <p className="text-xs text-muted py-2">Verifying Google account...</p>
                ) : (
                  <GoogleLogin
                    onSuccess={async (cred) => {
                      if (!cred.credential) {
                        setServerError('Google sign-in did not return an ID token');
                        return;
                      }
                      setServerError('');
                      setGoogleLoading(true);
                      try {
                        const u = await loginWithGoogle(cred.credential);
                        navigate(u.onboardingCompleted ? '/discover' : '/onboarding');
                      } catch (err) {
                        setServerError(
                          err instanceof ApiError ? err.message : 'Google sign-in failed'
                        );
                      } finally {
                        setGoogleLoading(false);
                      }
                    }}
                    onError={() => {
                      setServerError('Google sign-in was cancelled or failed');
                    }}
                    text={mode === 'register' ? 'signup_with' : 'continue_with'}
                    shape="rectangular"
                    theme="outline"
                    size="large"
                    width="320"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

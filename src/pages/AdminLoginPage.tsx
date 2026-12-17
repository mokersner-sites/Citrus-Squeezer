import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, KeyRound, Loader2, Shield } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';
import { ASSET_IMAGES } from '../shared/types.ts';
import { SafeImage } from '../components/SafeImage.tsx';

interface AdminLoginPageProps {
  onNavigate: (path: string) => void;
}

export function AdminLoginPage({ onNavigate }: AdminLoginPageProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [needsFirstRunClaim, setNeedsFirstRunClaim] = useState(false);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/auth/status', {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          status: {
            authenticated?: boolean;
            needsFirstRunClaim?: boolean;
          } | null,
        ) => {
          if (status?.authenticated) {
            onNavigate('/admin');
            return;
          }
          setNeedsFirstRunClaim(Boolean(status?.needsFirstRunClaim));
        },
      )
      .catch(() => {
        setError('לא ניתן לבדוק את סטטוס האימות כרגע.');
      })
      .finally(() => setChecking(false));
  }, [onNavigate]);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsFirstRunClaim) {
      if (password.length < 8) {
        setError('הסיסמה חייבת להכיל לפחות 8 תווים.');
        return;
      }
      if (password !== confirmPassword) {
        setError('הסיסמאות אינן תואמות.');
        return;
      }
    } else if (!password) {
      setError('יש להזין סיסמת מנהל.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = needsFirstRunClaim
        ? '/api/admin/auth/claim'
        : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok) {
        setError(json?.error || 'התחברות נכשלה.');
        return;
      }
      onNavigate('/admin');
    } catch {
      setError('אירעה שגיאת תקשורת. נסה שוב.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const credential = await signInWithGoogle();
      const idToken = await credential.user.getIdToken();
      const res = await fetch('/api/admin/auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        setError(json?.error || 'חשבון Google זה אינו מורשה לניהול.');
        return;
      }
      onNavigate('/admin');
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      setError('ההתחברות עם Google בוטלה או נכשלה.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SafeImage
              src={ASSET_IMAGES.logo}
              alt="לוגו מלכה"
              className="h-9 w-9 rounded-full object-cover border border-border"
            />
            <span className="font-editorial text-2xl font-bold text-foreground">
              מלכה — ניהול
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>חזרה לחנות</span>
          </button>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-7 shadow-xs">
          {checking ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#E8742A]" />
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8742A]/12 text-[#C85E1B]">
                  {needsFirstRunClaim ? (
                    <Shield className="h-5 w-5" />
                  ) : (
                    <KeyRound className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h1 className="font-editorial text-2xl font-bold text-foreground">
                    {needsFirstRunClaim
                      ? 'הגדרת סיסמת מנהל ראשונית'
                      : 'כניסה ללוח ניהול החנות'}
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    {needsFirstRunClaim
                      ? 'משתנה ADMIN_PASSWORD לא הוגדר — בחרו סיסמה ראשונית מאובטחת (או הגדירו בסביבה).'
                      : 'הזינו את סיסמת המנהל או התחברו עם חשבון Google המורשה.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-foreground mb-1.5"
                  >
                    {needsFirstRunClaim ? 'סיסמת מנהל חדשה (לפחות 8 תווים)' : 'סיסמת מנהל'}
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    autoComplete={needsFirstRunClaim ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-border bg-background/60 px-3.5 py-2.5 text-sm text-foreground focus:border-[#E8742A] focus:bg-card focus:outline-none focus:ring-2 focus:ring-[#E8742A]/30"
                  />
                </div>

                {needsFirstRunClaim && (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-xs font-medium text-foreground mb-1.5"
                    >
                      אימות סיסמה
                    </label>
                    <input
                      id="admin-password-confirm"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-border bg-background/60 px-3.5 py-2.5 text-sm text-foreground focus:border-[#E8742A] focus:bg-card focus:outline-none focus:ring-2 focus:ring-[#E8742A]/30"
                    />
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 p-3 text-xs text-destructive"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#E8742A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d5651e] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {needsFirstRunClaim ? 'שמירת סיסמה וכניסה' : 'כניסה ללוח הניהול'}
                  </span>
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                <span>או</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <button
                type="button"
                disabled={googleLoading}
                onClick={handleGoogleSignIn}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-60"
              >
                {googleLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>כניסת מנהל עם Google</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { useTheme } from '../../context/ThemeContext';
import { db, describeFirebaseError } from '../../lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, EmailAuthProvider, reauthenticateWithCredential, updatePassword
} from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { CheckCircle2, AlertCircle, LogOut, KeyRound, Lock } from 'lucide-react';
import confetti from 'canvas-confetti';

interface UserProfile {
  fullName: string;
  email: string;
  title: string;
  company: string;
  role: 'admin' | 'user';
  createdAtMs: number;
}

export const AuthPortal: React.FC = () => {
  const { user, logOut } = useAdmin();
  const { isDark } = useTheme();

  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Change password state (for logged-in view)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (user) {
      const fetchProf = async () => {
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          } else {
            setProfile({
              fullName: user.displayName || 'Community Member',
              email: user.email || '',
              title: 'Subscriber & Reader',
              company: 'Community',
              role: user.email === 'asfawg@gmail.com' ? 'admin' : 'user',
              createdAtMs: Date.now(),
            });
          }
        } catch {
          setProfile({
            fullName: user.displayName || 'Community Member',
            email: user.email || '',
            title: 'Subscriber & Reader',
            company: 'Community',
            role: user.email === 'asfawg@gmail.com' ? 'admin' : 'user',
            createdAtMs: Date.now(),
          });
        }
      };
      fetchProf();
    } else {
      setProfile(null);
    }
  }, [user]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mode === 'forgot') {
      if (!email.trim() || !email.includes('@')) {
        setErrorMsg('Please enter a valid registered email address.');
        return;
      }
      setLoading(true);
      try {
        await sendPasswordResetEmail(auth, email.trim());
        setSuccessMsg('If an account exists for that email, a password reset link/instructions have been sent.');
      } catch (err) {
        // Security standard: do not leak whether account exists
        setSuccessMsg('If an account exists for that email, a password reset link/instructions have been sent.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both email/username and password.');
      return;
    }
    if (mode === 'signup' && !fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const prof: UserProfile = {
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          title: 'Subscriber & Reader',
          company: 'Independent',
          role: email.trim().toLowerCase() === 'asfawg@gmail.com' ? 'admin' : 'user',
          createdAtMs: Date.now(),
        };
        await setDoc(doc(db, 'users', cred.user.uid), { ...prof, createdAt: serverTimestamp() });
        setProfile(prof);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch (err) {
      setErrorMsg(describeFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(auth, provider);
      const u = res.user;
      const docRef = doc(db, 'users', u.uid);
      const snap = await getDoc(docRef);
      let prof: UserProfile;
      if (snap.exists()) {
        prof = snap.data() as UserProfile;
      } else {
        prof = {
          fullName: u.displayName || 'Google User',
          email: u.email || '',
          title: 'Google Authenticated Member',
          company: 'Google Community',
          role: u.email === 'asfawg@gmail.com' ? 'admin' : 'user',
          createdAtMs: Date.now(),
        };
        await setDoc(docRef, { ...prof, createdAt: serverTimestamp() });
      }
      setProfile(prof);
      confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
    } catch (err) {
      setErrorMsg(describeFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPassMsg('Please fill in all password fields.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPassMsg('New passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setPassMsg('New password must be at least 6 characters long.');
      return;
    }
    if (!user || !user.email) return;

    setChangingPass(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      setPassMsg('Password successfully updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setPassMsg(describeFirebaseError(err));
    } finally {
      setChangingPass(false);
    }
  };

  const cardBg = isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-300 shadow-sm text-slate-900';
  const subtitleColor = isDark ? 'text-slate-400' : 'text-slate-600';

  if (user && profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className={`p-8 rounded-2xl border shadow-xl ${cardBg} space-y-6`}>
          <div className="flex flex-col sm:flex-row items-center gap-6 border-b pb-6 border-inherit">
            <div className="w-20 h-20 rounded-full bg-rose-600 text-white font-serif text-2xl font-bold flex items-center justify-center shrink-0 shadow-md">
              {profile.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="space-y-2 text-center sm:text-left flex-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Authenticated Session Active</span>
              </div>
              <h1 className="font-serif text-2xl font-extrabold">{profile.fullName}</h1>
              <p className={`text-xs sm:text-sm ${subtitleColor}`}>
                {profile.email} · <span className="font-bold text-rose-600 dark:text-rose-400">{profile.role === 'admin' ? 'Administrator' : 'Community Member'}</span>
              </p>
            </div>
            <button
              onClick={() => logOut()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-mono font-bold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Change Password Section */}
          <div className="space-y-4 pt-2">
            <div className="font-serif font-bold text-base flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-rose-500" />
              <span>Change Password</span>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="auth-current-password" className="text-xs font-mono font-semibold">Current Password</label>
                <input
                  id="auth-current-password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="auth-new-password" className="text-xs font-mono font-semibold">New Password</label>
                  <input
                    id="auth-new-password"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="auth-confirm-password" className="text-xs font-mono font-semibold">Confirm New Password</label>
                  <input
                    id="auth-confirm-password"
                    type="password"
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
              </div>

              {passMsg && (
                <div className={`p-3 rounded-lg text-xs font-mono ${passMsg.includes('success') ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400'}`}>
                  {passMsg}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={changingPass}
                  className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-mono text-xs font-bold transition cursor-pointer"
                >
                  {changingPass ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-8 py-16 sm:py-20">
      <div className={`p-8 sm:p-12 rounded-3xl border shadow-xl ${cardBg} space-y-8`}>
        <div className="space-y-3 text-center">
          <h1 className="font-serif text-2xl sm:text-3xl font-extrabold tracking-tight">
            {mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create an account' : 'Reset Password'}
          </h1>
          <p className={`text-xs sm:text-sm leading-relaxed ${subtitleColor}`}>
            {mode === 'login'
              ? 'Sign in with your email and password or Google account.'
              : mode === 'signup'
              ? 'Join our community to receive research briefings and participate in discussions.'
              : 'Enter your registered email address to receive a password reset link.'}
          </p>
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-full-name" className="block text-xs font-mono font-semibold">
                Full Name
              </label>
              <input
                id="auth-full-name"
                type="text"
                required
                autoComplete="name"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                  isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-mono font-semibold">
              Email address / username
            </label>
            <input
              id="auth-email"
              type="text"
              required
              autoComplete="email"
              placeholder="Enter your email or username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>

          {mode !== 'forgot' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="block text-xs font-mono font-semibold">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => { setMode('forgot'); setErrorMsg(null); setSuccessMsg(null); }}
                    className="text-[11px] font-mono text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                  isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-mono">
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-sans text-sm font-bold transition shadow-md cursor-pointer"
          >
            {loading ? 'Processing…' : mode === 'login' ? 'Login' : mode === 'signup' ? 'Create Account' : 'Send Reset Instructions'}
          </button>
        </form>

        {/* Navigation links */}
        <div className="text-xs font-mono text-center space-y-2">
          {mode === 'login' ? (
            <span className={subtitleColor}>
              New here?{' '}
              <button
                type="button"
                onClick={() => { setMode('signup'); setErrorMsg(null); setSuccessMsg(null); }}
                className="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
              >
                Sign up here
              </button>
            </span>
          ) : (
            <span className={subtitleColor}>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => { setMode('login'); setErrorMsg(null); setSuccessMsg(null); }}
                className="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
              >
                Login here
              </button>
            </span>
          )}
        </div>

        {/* Google Sign-in */}
        {mode !== 'forgot' && (
          <div className="pt-2 border-t border-inherit">
            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={loading}
              className={`w-full py-2.5 px-4 rounded-lg border text-xs font-mono font-semibold transition shadow-sm flex items-center justify-center gap-3 cursor-pointer ${
                isDark ? 'border-slate-700 bg-slate-950 text-white hover:bg-slate-800' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.2v3.15C3.2 21.32 7.24 24 12 24z"/>
                <path fill="#FBBC05" d="M5.28 14.25c-.25-.72-.38-1.5-.38-2.25s.13-1.53.38-2.25V6.6H1.2C.44 8.13 0 9.87 0 12s.44 3.87 1.2 5.4l4.08-3.15z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.24 0 3.2 2.68 1.2 6.6l4.08 3.15c.95-2.84 3.6-4.95 6.72-4.95z"/>
              </svg>
              <span>Continue with Google</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

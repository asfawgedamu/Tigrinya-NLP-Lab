import React, { useState } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { useTheme } from '../../context/ThemeContext';
import { db, describeFirebaseError } from '../../lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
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

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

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

  const cardBg = isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-300 shadow-sm text-slate-900';
  const subtitleColor = isDark ? 'text-slate-400' : 'text-slate-600';

  if (user && profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className={`p-8 sm:p-10 rounded-2xl border shadow-xl ${cardBg} space-y-6 text-center sm:text-left flex flex-col sm:flex-row items-center gap-6`}>
          <div className="w-20 h-20 rounded-full bg-rose-600 text-white font-serif text-2xl font-bold flex items-center justify-center shrink-0 shadow-md">
            {profile.fullName.charAt(0).toUpperCase()}
          </div>
          <div className="space-y-2 flex-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Authenticated Session Active</span>
            </div>
            <h1 className="font-serif text-2xl font-extrabold">Welcome back, {profile.fullName}!</h1>
            <p className={`text-xs sm:text-sm ${subtitleColor}`}>
              Signed in as <span className="font-mono font-semibold">{profile.email}</span> ({profile.role === 'admin' ? 'Administrator' : 'Community Member'}).
            </p>
            <div className="pt-2">
              <button
                onClick={() => logOut()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-mono font-bold transition cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-500" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
      <div className={`p-8 rounded-2xl border shadow-lg ${cardBg} space-y-6`}>
        <div className="space-y-2 text-center">
          <h1 className="font-serif text-2xl sm:text-3xl font-extrabold tracking-tight">
            {mode === 'login' ? 'Welcome back' : 'Create an account'}
          </h1>
          <p className={`text-xs sm:text-sm leading-relaxed ${subtitleColor}`}>
            {mode === 'login'
              ? 'Sign in to access personalized content, save your favorite posts, and join the conversation in our community.'
              : 'Join our community to receive research briefings and participate in discussions.'}
          </p>
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-mono font-semibold">
                Full Name
              </label>
              <input
                type="text"
                required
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
            <label className="block text-xs font-mono font-semibold">
              Email address / username
            </label>
            <input
              type="text"
              required
              placeholder="Enter your email or username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-mono font-semibold">
              Password
            </label>
            <input
              type="password"
              required
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-sans focus:outline-none focus:ring-2 focus:ring-rose-500 ${
                isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-sans text-sm font-bold transition shadow-md cursor-pointer"
          >
            {loading ? 'Processing…' : 'Login'}
          </button>
        </form>

        {/* Sign up / Login toggle link */}
        <div className="text-xs font-mono text-center">
          {mode === 'login' ? (
            <span className={subtitleColor}>
              New here?{' '}
              <button
                type="button"
                onClick={() => { setMode('signup'); setErrorMsg(null); }}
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
                onClick={() => { setMode('login'); setErrorMsg(null); }}
                className="text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
              >
                Login here
              </button>
            </span>
          )}
        </div>

        {/* Google Sign-in */}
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
            <span>በGoogle ይግቡ</span>
          </button>
        </div>
      </div>
    </div>
  );
};

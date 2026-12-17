import React, { useState, useEffect } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { useTheme } from '../../context/ThemeContext';
import { db, describeFirebaseError } from '../../lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Shield, User as UserIcon, Mail, Briefcase, Building2, CheckCircle2, LogIn, LogOut, AlertCircle, Sparkles } from 'lucide-react';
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
  const { user, isAdmin, signIn, logOut, checking } = useAdmin();
  const { isDark } = useTheme();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);

  // Sign up form state
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [companyInput, setCompanyInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setNeedsProfileSetup(false);
      return;
    }

    // Pre-fill email from Google auth if available
    if (user.email) {
      setEmailInput(user.email);
    }
    if (user.displayName) {
      setFullName(user.displayName);
    }

    const fetchProfile = async () => {
      setLoadingProfile(true);
      try {
        const docRef = doc(db, 'users', user.uid);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          setNeedsProfileSetup(false);
        } else {
          // Profile doesn't exist yet -> prompt for professional sign up details
          setNeedsProfileSetup(true);
        }
      } catch (err) {
        console.error('Error fetching user profile:', err);
        setNeedsProfileSetup(true);
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchProfile();
  }, [user]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);

    // Professional validation
    const cleanName = fullName.trim();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanTitle = titleInput.trim();
    const cleanCompany = companyInput.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your full valid name (at least 2 characters).');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setFormError('Please enter a valid professional email address.');
      return;
    }
    if (cleanTitle.length < 2) {
      setFormError('Please enter your professional title (e.g. AI Researcher, Senior Engineer).');
      return;
    }
    if (cleanCompany.length < 2) {
      setFormError('Please enter your company or organization name.');
      return;
    }

    setSubmitting(true);
    try {
      const isUserAdmin = cleanEmail === 'asfawg@gmail.com' || isAdmin;
      const newProfile: UserProfile = {
        fullName: cleanName,
        email: cleanEmail,
        title: cleanTitle,
        company: cleanCompany,
        role: isUserAdmin ? 'admin' : 'user',
        createdAtMs: Date.now(),
      };

      await setDoc(doc(db, 'users', user.uid), {
        ...newProfile,
        createdAt: serverTimestamp(),
      });

      setProfile(newProfile);
      setNeedsProfileSetup(false);
      confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
    } catch (err) {
      setFormError(describeFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const card = isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-300 shadow-sm';
  const muted = isDark ? 'text-slate-300' : 'text-slate-700';
  const faint = isDark ? 'text-slate-400' : 'text-slate-600';

  if (checking || loadingProfile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center font-mono text-xs opacity-70">
        Loading authentication state…
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-8 min-w-0">
      
      {/* Header */}
      <div className={`p-8 rounded-2xl border space-y-4 ${card} text-center`}>
        <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider font-semibold text-rose-600 dark:text-rose-400">
          <Sparkles className="w-4 h-4" />
          <span>Secure Access Portal</span>
        </div>
        <h1 className="font-serif text-3xl font-extrabold tracking-tight">
          Account &amp; Membership
        </h1>
        <p className={`text-sm max-w-lg mx-auto leading-relaxed ${muted}`}>
          {user
            ? 'Manage your professional profile, subscription preferences, and access permissions.'
            : 'Sign in with your Google account or register your professional details to access dispatches and research tools.'}
        </p>
      </div>

      {!user ? (
        /* Not logged in -> Show Sign In / Login with Gmail */
        <div className={`p-8 rounded-2xl border space-y-6 ${card} text-center`}>
          <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <LogIn className="w-6 h-6" />
          </div>

          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-bold">Sign In to Your Account</h2>
            <p className={`text-xs ${faint}`}>
              Quickly authenticate using your Google / Gmail account or register your professional credentials.
            </p>
          </div>

          <div className="pt-2">
            <button
              onClick={() => signIn()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-bold transition shadow-md cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12.24 10.285V14h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.344-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0 5.48 0 0 5.48 0 12.24s5.48 12.24 12.24 12.24c7.058 0 11.734-4.962 11.734-11.96 0-.828-.086-1.453-.19-2.035H12.24z"/>
              </svg>
              <span>Continue with Google / Gmail</span>
            </button>
          </div>

          <div className={`text-[11px] font-mono border-t pt-4 border-inherit ${faint}`}>
            New visitors will be prompted to supply their full name, professional title, and company upon first login.
          </div>
        </div>
      ) : needsProfileSetup ? (
        /* Logged in via Google, but missing profile -> Prompt professional sign up form */
        <div className={`p-8 rounded-2xl border space-y-6 ${card}`}>
          <div className="flex items-center gap-3 border-b pb-4 border-inherit">
            <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400 font-bold font-mono">
              1st
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold">Complete Your Professional Sign Up</h2>
              <p className={`text-xs ${faint}`}>Please provide your professional credentials to finalize your account registration.</p>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-mono font-semibold flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-rose-500" />
                <span>Full Name</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Asfaw Gedamu"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full p-3 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-mono font-semibold flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-rose-500" />
                <span>Email Address (Verified via Google)</span>
              </label>
              <input
                type="email"
                required
                disabled
                value={emailInput}
                className={`w-full p-3 rounded-lg border text-xs font-mono opacity-80 ${isDark ? 'bg-slate-950/50 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-700'}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-mono font-semibold flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-rose-500" />
                  <span>Professional Title</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Senior Backend Engineer"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className={`w-full p-3 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono font-semibold flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-rose-500" />
                  <span>Company / Organization</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tech Horizon CoE"
                  value={companyInput}
                  onChange={(e) => setCompanyInput(e.target.value)}
                  className={`w-full p-3 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-500 text-xs font-mono flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-mono text-xs font-bold transition shadow-md cursor-pointer"
              >
                {submitting ? 'Registering Profile…' : 'Complete Registration'}
              </button>
            </div>
          </form>
        </div>
      ) : profile ? (
        /* Logged in & profile exists -> Show Account Dashboard / Profile Card */
        <div className={`p-8 rounded-2xl border space-y-6 ${card}`}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-6 border-inherit">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-rose-600 text-white font-serif font-extrabold text-2xl flex items-center justify-center shadow-lg">
                {profile.fullName.charAt(0).toUpperCase()}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="font-serif text-2xl font-bold">{profile.fullName}</h2>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                    profile.role === 'admin' || profile.email === 'asfawg@gmail.com'
                      ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/40'
                      : 'bg-teal-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/40'
                  }`}>
                    {profile.role === 'admin' || profile.email === 'asfawg@gmail.com' ? 'Administrator' : 'Standard User'}
                  </span>
                </div>
                <p className={`text-xs font-mono ${faint}`}>{profile.email}</p>
              </div>
            </div>

            <button
              onClick={() => logOut()}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-semibold border transition cursor-pointer ${
                isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-white' : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Professional Title</div>
              <div className="text-sm font-bold mt-1">{profile.title}</div>
            </div>

            <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Company / Organization</div>
              <div className="text-sm font-bold mt-1">{profile.company}</div>
            </div>
          </div>

          <div className={`p-5 rounded-xl border space-y-3 ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
            <div className="font-serif font-bold text-sm flex items-center gap-2">
              <Shield className="w-4 h-4 text-rose-500" />
              <span>Permissions &amp; Capabilities</span>
            </div>
            <ul className={`text-xs space-y-2 ${muted}`}>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Read published issues, research notes, and live code repositories.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Subscribe to newsletter briefings and receive email dispatches.</span>
              </li>
              {profile.role === 'admin' || profile.email === 'asfawg@gmail.com' ? (
                <li className="flex items-center gap-2 font-bold text-rose-600 dark:text-rose-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Full Administrator Privileges: Publish/edit newsletters, moderate model predictions, and review comments.</span>
                </li>
              ) : (
                <li className="flex items-center gap-2 opacity-70">
                  <span className="w-4 h-4 rounded-full bg-slate-500/20 text-center text-[10px] font-mono">i</span>
                  <span>Standard User Mode: Content editing and moderation require administrator credentials (asfawg@gmail.com).</span>
                </li>
              )}
            </ul>
          </div>
        </div>
      ) : null}

    </div>
  );
};

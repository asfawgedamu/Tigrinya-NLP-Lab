import React, { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useAdmin } from '../../context/AdminContext';
import {
  NewsletterArticle, NewsletterSubscriber, subscribeNewsletterArticles, subscribeEmail, publishNewsletterArticle, deleteNewsletterArticle
} from '../../lib/newsletter';
import { describeFirebaseError } from '../../lib/firebase';
import { Mail, Send, CheckCircle2, BookOpen, Clock, Tag, Sparkles, PlusCircle, Trash2, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';

export const NewsletterPortal: React.FC = () => {
  const { isDark } = useTheme();
  const { isAdmin } = useAdmin();
  const [articles, setArticles] = useState<NewsletterArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Subscription state
  const [emailInput, setEmailInput] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subscribedOk, setSubscribedOk] = useState(false);

  // Selected article reader state
  const [selectedArticle, setSelectedArticle] = useState<NewsletterArticle | null>(null);

  // Admin Publish Modal state
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [pubTitle, setPubTitle] = useState('');
  const [pubIssue, setPubIssue] = useState(1);
  const [pubSummary, setPubSummary] = useState('');
  const [pubContent, setPubContent] = useState('');
  const [pubImageUrl, setPubImageUrl] = useState('');
  const [pubCategory, setPubCategory] = useState<NewsletterArticle['category']>('NLP Research');
  const [pubReadTime, setPubReadTime] = useState('5 min read');
  const [publishing, setPublishing] = useState(false);
  const [pubError, setPubError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeNewsletterArticles(
      (items) => {
        setArticles(items);
        setLoading(false);
        setLoadError(null);
      },
      (err) => {
        setLoadError(describeFirebaseError(err));
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSubscribing(true);
    setSubError(null);
    try {
      await subscribeEmail(emailInput);
      setSubscribedOk(true);
      setEmailInput('');
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch (err) {
      setSubError(describeFirebaseError(err));
    } finally {
      setSubscribing(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim() || !pubContent.trim()) return;
    setPublishing(true);
    setPubError(null);
    try {
      await publishNewsletterArticle({
        title: pubTitle,
        issueNumber: Number(pubIssue),
        summary: pubSummary,
        content: pubContent,
        imageUrl: pubImageUrl,
        category: pubCategory,
        readTime: pubReadTime,
      });
      setShowPublishModal(false);
      setPubTitle('');
      setPubSummary('');
      setPubContent('');
      setPubImageUrl('');
      setPubIssue(prev => prev + 1);
      confetti({ particleCount: 100, spread: 90, origin: { y: 0.6 } });
    } catch (err) {
      setPubError(describeFirebaseError(err));
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this newsletter issue?')) return;
    try {
      await deleteNewsletterArticle(id);
    } catch (err) {
      alert(describeFirebaseError(err));
    }
  };

  const card = isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-300 shadow-sm';
  const muted = isDark ? 'text-slate-300' : 'text-slate-700';
  const faint = isDark ? 'text-slate-400' : 'text-slate-600';
  const accent = isDark ? 'text-rose-400' : 'text-rose-700';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 min-w-0">
      
      {/* Substack/Beehiiv Style Header & Subscribe Banner */}
      <section className={`p-6 sm:p-10 rounded-2xl border space-y-6 ${card} text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-8`}>
        <div className="space-y-3 max-w-2xl">
          <div className="text-xs font-mono uppercase tracking-wider font-semibold text-rose-600 dark:text-rose-400">
            OFFICIAL NEWSLETTER &amp; RESEARCH NOTES
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-extrabold tracking-tight">
            The Enabler&apos;s Journal
          </h1>
          <p className={`text-sm sm:text-base leading-relaxed ${muted}`}>
            Ideas, experiments, and reflections on learning, technology, human capability, and building agency.
          </p>

          {isAdmin && (
            <div className="pt-2">
              <button
                onClick={() => setShowPublishModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-bold transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" /> Publish New Issue
              </button>
            </div>
          )}
        </div>

        {/* Subscribe Box */}
        <div className={`w-full sm:w-80 p-5 rounded-xl border space-y-3 ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}>
          <div className="font-serif font-bold text-base">Subscribe to The Enabler&apos;s Journal</div>
          <p className={`text-xs ${faint}`}>Join engineers, researchers, and learners receiving each new publication directly in your inbox.</p>

          {subscribedOk ? (
            <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-xs font-mono flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Subscribed successfully! Thank you.</span>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="space-y-2">
              <input
                type="email"
                required
                placeholder="Enter your email address…"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className={`w-full p-2.5 rounded-lg border text-xs font-mono ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
              <button
                type="submit"
                disabled={subscribing}
                className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-mono text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{subscribing ? 'Subscribing…' : 'Subscribe Free'}</span>
              </button>
              {subError && <div className="text-red-500 text-[11px] font-mono">{subError}</div>}
            </form>
          )}
        </div>
      </section>

      {/* Published Issues Archive */}
      <section className="space-y-6">
        <div className="flex items-center justify-between border-b pb-3 border-inherit">
          <h2 className="font-serif text-2xl font-bold">Published Issues Archive</h2>
          <span className={`text-xs font-mono ${faint}`}>{articles.length} Issues Available</span>
        </div>

        {loading ? (
          <div className="text-center py-12 font-mono text-xs opacity-70">Loading newsletter issues…</div>
        ) : loadError ? (
          <div role="alert" className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-red-500 font-mono text-xs">
            Could not load dispatches: {loadError}
          </div>
        ) : articles.length === 0 ? (
          <div className={`p-8 rounded-2xl border text-center space-y-3 ${card}`}>
            <Mail className="w-8 h-8 mx-auto opacity-40 text-rose-500" />
            <div className="font-serif font-bold text-lg">No Dispatches Published Yet</div>
            <p className={`text-sm max-w-md mx-auto ${faint}`}>
              {isAdmin ? 'Click "Publish New Issue" above to release your first newsletter briefing.' : 'Stay tuned! The first edition will be published soon.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {articles.map((art) => (
              <article key={art.id} className={`p-6 rounded-2xl border space-y-4 flex flex-col justify-between transition-all hover:shadow-md ${card}`}>
                <div className="space-y-3">
                  {art.imageUrl && (
                    <div className="w-full h-44 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 border border-inherit mb-3">
                      <img src={art.imageUrl} alt={art.title} className="w-full h-full object-cover" />
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="px-2.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold">
                      Issue #{art.issueNumber} · {art.category}
                    </span>
                    <span className={faint}>{art.publishedDate}</span>
                  </div>

                  <h3 className="font-serif text-xl font-bold leading-snug hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer" onClick={() => setSelectedArticle(art)}>
                    {art.title}
                  </h3>

                  <p className={`text-sm line-clamp-3 leading-relaxed ${muted}`}>
                    {art.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-inherit flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-mono opacity-70">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{art.readTime}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <button
                        onClick={() => handleDelete(art.id)}
                        className="p-1.5 rounded text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                        title="Delete issue"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedArticle(art)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-rose-600 text-white hover:bg-rose-700 transition cursor-pointer"
                    >
                      <span>Read Issue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Article Reader Modal */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-10 rounded-2xl border space-y-6 shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
          }`}>
            <div className="flex items-center justify-between pb-4 border-b border-inherit">
              <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                Issue #{selectedArticle.issueNumber} · {selectedArticle.category}
              </span>
              <button
                onClick={() => setSelectedArticle(null)}
                className={`px-3 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                  isDark ? 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700' : 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'
                }`}
              >
                Close ✕
              </button>
            </div>

            <div className="space-y-3">
              <h2 className="font-serif text-2xl sm:text-3xl font-extrabold leading-tight">
                {selectedArticle.title}
              </h2>
              <div className={`flex items-center gap-3 text-xs font-mono ${faint}`}>
                <span>Published {selectedArticle.publishedDate}</span>
                <span>·</span>
                <span>{selectedArticle.readTime}</span>
              </div>
            </div>

            {selectedArticle.imageUrl && (
              <div className="w-full h-64 sm:h-80 overflow-hidden rounded-xl border border-inherit bg-slate-100 dark:bg-slate-800">
                <img src={selectedArticle.imageUrl} alt={selectedArticle.title} className="w-full h-full object-cover" />
              </div>
            )}

            <div className="article-body space-y-4 pt-2">
              {selectedArticle.content.split('\n\n').map((paragraph, idx) => (
                <p key={idx} className="leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="pt-6 border-t border-inherit flex items-center justify-between">
              <span className={`text-xs font-mono ${faint}`}>Written by Asfaw Gedamu</span>
              <button
                onClick={() => setSelectedArticle(null)}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-mono text-xs font-semibold hover:bg-rose-700 transition cursor-pointer"
              >
                Finished Reading
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Publish Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 rounded-2xl border space-y-5 shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-inherit">
              <h3 className="font-serif text-xl font-bold">Publish New Newsletter Issue</h3>
              <button
                onClick={() => setShowPublishModal(false)}
                className="text-xs font-mono px-2.5 py-1 rounded border border-slate-400 cursor-pointer"
              >
                Cancel ✕
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-mono font-semibold">Issue Title / Heading</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Scaling African Low-Resource NLP"
                    value={pubTitle}
                    onChange={(e) => setPubTitle(e.target.value)}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-mono font-semibold">Issue #</label>
                  <input
                    type="number"
                    required
                    value={pubIssue}
                    onChange={(e) => setPubIssue(Number(e.target.value))}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono font-semibold">Cover Image URL (Optional)</label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/... or image URL"
                  value={pubImageUrl}
                  onChange={(e) => setPubImageUrl(e.target.value)}
                  className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-mono font-semibold">Category</label>
                  <select
                    value={pubCategory}
                    onChange={(e) => setPubCategory(e.target.value as NewsletterArticle['category'])}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  >
                    <option value="NLP Research">NLP Research</option>
                    <option value="Engineering">Engineering</option>
                    <option value="AI Training">AI Training</option>
                    <option value="Enterprise Systems">Enterprise Systems</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-mono font-semibold">Read Time</label>
                  <input
                    type="text"
                    required
                    value={pubReadTime}
                    onChange={(e) => setPubReadTime(e.target.value)}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono font-semibold">Scroll-Stopping Summary (Hook / Preview text)</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Short summary displayed on the archive card…"
                  value={pubSummary}
                  onChange={(e) => setPubSummary(e.target.value)}
                  className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono font-semibold">Full Article Content &amp; Subheadings (Paragraphs separated by blank lines)</label>
                <textarea
                  required
                  rows={8}
                  placeholder="Write your article content here with subheadings…"
                  value={pubContent}
                  onChange={(e) => setPubContent(e.target.value)}
                  className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                />
              </div>

              {pubError && <div className="text-red-500 text-xs font-mono">{pubError}</div>}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="px-4 py-2 rounded-lg border text-xs font-mono cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-mono text-xs font-bold transition cursor-pointer"
                >
                  {publishing ? 'Publishing…' : 'Publish Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};


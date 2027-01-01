import React, { useState, useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useAdmin } from '../../context/AdminContext';
import {
  NewsletterArticle, NewsletterSubscriber, NewsletterDispatchLog,
  subscribeNewsletterArticles, subscribeSubscribers, subscribeDispatchLogs,
  subscribeEmail, publishNewsletterArticle, updateNewsletterArticle, deleteNewsletterArticle,
  dispatchNewsletterToSubscribers, calculateReadTime, compressImageFile
} from '../../lib/newsletter';
import { describeFirebaseError } from '../../lib/firebase';
import { Mail, Send, CheckCircle2, Clock, Sparkles, PlusCircle, Trash2, ArrowRight, Edit3, Image as ImageIcon, Link as LinkIcon, Bold, Italic, List, ListOrdered, Quote, Heading2, Heading3, Upload, Users, SendHorizonal, History, ShieldAlert } from 'lucide-react';
import confetti from 'canvas-confetti';

export const NewsletterPortal: React.FC = () => {
  const { isDark } = useTheme();
  const { isAdmin } = useAdmin();
  const [articles, setArticles] = useState<NewsletterArticle[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [dispatchLogs, setDispatchLogs] = useState<NewsletterDispatchLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Pagination state (4 articles per page)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;
  const totalPages = Math.ceil(articles.length / itemsPerPage);
  const paginatedArticles = articles.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Subscription state
  const [emailInput, setEmailInput] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subscribedOk, setSubscribedOk] = useState(false);

  // Selected article reader state
  const [selectedArticle, setSelectedArticle] = useState<NewsletterArticle | null>(null);

  // Admin Publish / Edit Modal state
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [pubTitle, setPubTitle] = useState('');
  const [pubIssue, setPubIssue] = useState(1);
  const [pubSummary, setPubSummary] = useState('');
  const [pubContent, setPubContent] = useState('');
  const [pubImageUrl, setPubImageUrl] = useState('');
  const [pubCategory, setPubCategory] = useState('NLP Research');
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [isAddingCustomCategory, setIsAddingCustomCategory] = useState(false);
  const [pubReadTime, setPubReadTime] = useState('3 min read');
  const [manualReadTimeOverride, setManualReadTimeOverride] = useState(false);
  const [sendEmailOnPublish, setSendEmailOnPublish] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [pubError, setPubError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const defaultCategories = ['NLP Research', 'Engineering', 'AI Training', 'Enterprise Systems'];
  const allCategories = Array.from(new Set([...defaultCategories, ...articles.map(a => a.category)]));

  useEffect(() => {
    const unsubArticles = subscribeNewsletterArticles(
      (items) => { setArticles(items); setLoading(false); setLoadError(null); },
      (err) => { setLoadError(describeFirebaseError(err)); setLoading(false); }
    );
    const unsubSubs = subscribeSubscribers((items) => setSubscribers(items), () => {});
    const unsubLogs = subscribeDispatchLogs((items) => setDispatchLogs(items), () => {});
    return () => {
      unsubArticles();
      unsubSubs();
      unsubLogs();
    };
  }, []);

  useEffect(() => {
    if (!manualReadTimeOverride) {
      setPubReadTime(calculateReadTime(pubContent));
    }
  }, [pubContent, manualReadTimeOverride]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSubscribing(true);
    setSubError(null);
    setSubscribedOk(false);
    try {
      const { savedRemote } = await subscribeEmail(emailInput);
      setEmailInput('');
      if (savedRemote) {
        setSubscribedOk(true);
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } else {
        setSubError('Could not reach the subscriber database right now. Your email was saved locally in this browser only—please try again once connected or after firestore.rules are published.');
      }
    } catch (err) {
      setSubError(describeFirebaseError(err));
    } finally {
      setSubscribing(false);
    }
  };

  const handleOpenPublish = (art?: NewsletterArticle) => {
    if (art) {
      setEditingArticleId(art.id);
      setPubTitle(art.title);
      setPubIssue(art.issueNumber);
      setPubSummary(art.summary);
      setPubContent(art.content);
      setPubImageUrl(art.imageUrl || '');
      setPubCategory(art.category);
      setPubReadTime(art.readTime);
      setSendEmailOnPublish(false); // Default unchecked for edits
    } else {
      setEditingArticleId(null);
      setPubTitle('');
      setPubIssue(articles.length + 1);
      setPubSummary('');
      setPubContent('');
      setPubImageUrl('');
      setPubCategory('NLP Research');
      setPubReadTime('3 min read');
      setSendEmailOnPublish(true); // Default checked for new posts
    }
    setManualReadTimeOverride(false);
    setPubError(null);
    setShowPublishModal(true);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim() || !pubContent.trim()) return;
    setPublishing(true);
    setPubError(null);
    const finalCategory = isAddingCustomCategory && customCategoryInput.trim() ? customCategoryInput.trim() : pubCategory;
    try {
      if (editingArticleId) {
        await updateNewsletterArticle(editingArticleId, {
          title: pubTitle,
          issueNumber: Number(pubIssue),
          summary: pubSummary,
          content: pubContent,
          imageUrl: pubImageUrl,
          category: finalCategory,
          readTime: pubReadTime,
        });
      } else {
        await publishNewsletterArticle({
          title: pubTitle,
          issueNumber: Number(pubIssue),
          summary: pubSummary,
          content: pubContent,
          imageUrl: pubImageUrl,
          category: finalCategory,
          readTime: pubReadTime,
          sendEmailOnPublish,
        });
      }
      setShowPublishModal(false);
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

  const handleManualDispatch = async (art: NewsletterArticle) => {
    if (!window.confirm(`Queue Issue #${art.issueNumber} ("${art.title}") for active subscribers?`)) return;
    setDispatchingId(art.id);
    try {
      const count = await dispatchNewsletterToSubscribers(art.id, art);
      setSubError(`Queued Issue #${art.issueNumber} as pending for ${count} subscriber(s). Connect a server-side email endpoint to deliver emails automatically.`);
    } catch (err) {
      setSubError(`Dispatch failed: ${describeFirebaseError(err)}`);
    } finally {
      setDispatchingId(null);
    }
  };

  const handleCoverImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPubImageUrl(compressed);
    } catch {
      alert('Failed to process image file.');
    }
  };

  const insertFormatting = (prefix: string, suffix = '') => {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const val = ta.value;
    const selected = val.substring(start, end);
    const replacement = `${prefix}${selected || 'text'}${suffix}`;
    const newVal = val.substring(0, start) + replacement + val.substring(end);
    setPubContent(newVal);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(start + prefix.length, start + prefix.length + (selected.length || 4));
    }, 0);
  };

  const handleLinkInsert = () => {
    const url = prompt('Enter hyperlink URL:', 'https://');
    if (!url) return;
    insertFormatting('[', `](${url})`);
  };

  const handleInlineImageUpload = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const base64 = await compressImageFile(file, 900, 0.8);
        const mdImage = `\n![Inline Image](${base64})\n`;
        const ta = textareaRef.current;
        if (ta) {
          const start = ta.selectionStart;
          const val = ta.value;
          setPubContent(val.substring(0, start) + mdImage + val.substring(start));
        } else {
          setPubContent(prev => prev + mdImage);
        }
      } catch {
        alert('Failed to insert inline image.');
      }
    };
    input.click();
  };

  const handleTextareaPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.indexOf('image') !== -1) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;
        try {
          const base64 = await compressImageFile(file, 900, 0.8);
          const mdImage = `\n![Pasted Image](${base64})\n`;
          const ta = textareaRef.current;
          if (ta) {
            const start = ta.selectionStart;
            const val = ta.value;
            setPubContent(val.substring(0, start) + mdImage + val.substring(start));
          } else {
            setPubContent(prev => prev + mdImage);
          }
        } catch {
          alert('Failed to paste image.');
        }
        break;
      }
    }
  };

  const isSafeLinkUrl = (raw: string): boolean => {
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
    } catch {
      return false;
    }
  };

  const isSafeImageUrl = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (/^data:image\/(webp|png|jpeg|jpg|gif);base64,/i.test(trimmed)) return true;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  };

  const renderInlineMarkdown = (input: string, keyPrefix: string): React.ReactNode[] => {
    const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
    const parts = input.split(tokenRegex);
    return parts.map((part, i) => {
      const key = `${keyPrefix}-${i}`;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <em key={key}>{part.slice(1, -1)}</em>;
      }
      const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        if (isSafeLinkUrl(href)) {
          return (
            <a
              key={key}
              href={href.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="text-rose-600 dark:text-rose-400 underline font-semibold"
            >
              {label}
            </a>
          );
        }
        return <span key={key}>{label}</span>;
      }
      return <React.Fragment key={key}>{part}</React.Fragment>;
    });
  };

  const renderRichContent = (text: string) => {
    if (!text) return null;
    const paragraphs = text.split('\n\n');
    return paragraphs.map((p, idx) => {
      const trimmed = p.trim();
      if (trimmed.startsWith('## ')) {
        return <h2 key={idx} className="font-serif text-xl sm:text-2xl font-bold mt-6 mb-3">{trimmed.slice(3)}</h2>;
      }
      if (trimmed.startsWith('### ')) {
        return <h3 key={idx} className="font-serif text-lg sm:text-xl font-bold mt-4 mb-2">{trimmed.slice(4)}</h3>;
      }
      if (trimmed.startsWith('> ')) {
        return (
          <blockquote key={idx} className="border-l-4 border-rose-500 pl-4 italic my-4 text-slate-700 dark:text-slate-300">
            {renderInlineMarkdown(trimmed.slice(2), `bq-${idx}`)}
          </blockquote>
        );
      }
      if (trimmed.startsWith('![')) {
        const match = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
        if (match && isSafeImageUrl(match[2])) {
          return (
            <div key={idx} className="my-4 rounded-xl overflow-hidden border border-inherit bg-slate-100 dark:bg-slate-800">
              <img src={match[2].trim()} alt={match[1]} className="w-full max-h-[450px] object-cover" />
            </div>
          );
        }
        return null;
      }

      return (
        <p key={idx} className="leading-relaxed my-2">
          {renderInlineMarkdown(trimmed, `p-${idx}`)}
        </p>
      );
    });
  };

  const activeSubCount = subscribers.filter(s => s.active !== false).length;
  const card = isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-300 shadow-sm';
  const muted = isDark ? 'text-slate-300' : 'text-slate-700';
  const faint = isDark ? 'text-slate-400' : 'text-slate-600';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 min-w-0">
      
      {/* Header & Subscribe Banner */}
      <section className={`p-6 sm:p-10 rounded-2xl border ${card} text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-8 min-w-0 overflow-hidden`}>
        <div className="space-y-3 min-w-0 flex-1 w-full">
          <div className="text-xs font-mono uppercase tracking-wider font-semibold text-rose-600 dark:text-rose-400 break-words">
            OFFICIAL NEWSLETTER &amp; RESEARCH NOTES
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-extrabold tracking-tight break-words">
            The Enabler&apos;s Journal
          </h1>
          <p className={`text-sm sm:text-base leading-relaxed break-words ${muted}`}>
            Ideas, experiments, and reflections on learning, technology, human capability, and building agency.
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2">
            {isAdmin && (
              <button
                onClick={() => handleOpenPublish()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-bold transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" /> Publish New Issue
              </button>
            )}
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-mono text-xs">
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{activeSubCount} Active Subscribers</span>
            </div>
          </div>
        </div>

        {/* Subscribe Box */}
        <div className={`w-full sm:w-80 shrink-0 min-w-0 p-5 rounded-xl border space-y-3 ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}>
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

      {/* Admin Distribution Dashboard & Logs */}
      {isAdmin && (
        <section className={`p-6 rounded-2xl border space-y-4 ${card}`}>
          <div className="flex items-center justify-between border-b pb-3 border-inherit">
            <div className="flex items-center gap-2 font-serif font-bold text-lg">
              <History className="w-5 h-5 text-rose-500" />
              <span>Newsletter Distribution &amp; Delivery Log</span>
            </div>
            <span className={`text-xs font-mono ${faint}`}>{dispatchLogs.length} Dispatches Recorded</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className={`border-b ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
                  <th className="pb-2.5 font-semibold">Issue</th>
                  <th className="pb-2.5 font-semibold">Article Title</th>
                  <th className="pb-2.5 font-semibold">Recipients</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold">Dispatched At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-inherit">
                {dispatchLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center opacity-60">No email dispatches recorded yet. Publish an issue with email delivery enabled.</td>
                  </tr>
                ) : (
                  dispatchLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-500/5 transition">
                      <td className="py-3 font-bold text-rose-600 dark:text-rose-400">#{log.issueNumber}</td>
                      <td className="py-3 font-semibold truncate max-w-xs">{log.articleTitle}</td>
                      <td className="py-3">{log.recipientCount} subscribers</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                          {log.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 opacity-80">{log.dispatchedAt}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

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
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {paginatedArticles.map((art) => (
                <article key={art.id} className={`row-hover p-6 rounded-2xl border space-y-4 flex flex-col justify-between transition-all hover:shadow-md ${card}`}>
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

                  <div className="pt-4 border-t border-inherit flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 text-xs font-mono opacity-70">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{art.readTime}</span>
                      {art.emailSentAt && (
                        <span className="text-emerald-600 dark:text-emerald-400 ml-2">✓ Emailed ({art.recipientCount || 0})</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {isAdmin && (
                        <>
                          {(!art.emailSentAt || art.dispatchStatus !== 'sent') && (
                            <button
                              onClick={() => handleManualDispatch(art)}
                              disabled={dispatchingId === art.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-mono font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer"
                              title="Send to Subscribers"
                            >
                              <SendHorizonal className="w-3.5 h-3.5" />
                              <span>{dispatchingId === art.id ? 'Sending…' : 'Send to Subs'}</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenPublish(art)}
                            className="p-1.5 rounded text-teal-600 hover:bg-teal-500/10 transition cursor-pointer"
                            title="Edit issue"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(art.id)}
                            className="p-1.5 rounded text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                            title="Delete issue"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => setSelectedArticle(art)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-rose-600 text-white hover:bg-rose-700 transition cursor-pointer"
                      >
                        <span>Read Issue</span>
                        <ArrowRight className="row-arrow w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4 font-mono text-xs">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded border border-inherit disabled:opacity-40 hover:bg-slate-500/10 cursor-pointer"
                >
                  First
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => setCurrentPage(p)}
                    className={`px-3 py-1.5 rounded border font-bold transition cursor-pointer ${
                      currentPage === p
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'border-inherit hover:bg-slate-500/10'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded border border-inherit disabled:opacity-40 hover:bg-slate-500/10 cursor-pointer"
                >
                  Next
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded border border-inherit disabled:opacity-40 hover:bg-slate-500/10 cursor-pointer"
                >
                  Last
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Full-Page Article Reader View */}
      {selectedArticle ? (
        <div className={`p-6 sm:p-12 rounded-3xl border space-y-8 ${card}`}>
          <div className="flex items-center justify-between border-b pb-4 border-inherit">
            <button
              onClick={() => { setSelectedArticle(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              ← Back to Journal Archive
            </button>
            <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
              Issue #{selectedArticle.issueNumber} · {selectedArticle.category}
            </span>
          </div>

          <div className="space-y-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-extrabold leading-tight">
              {selectedArticle.title}
            </h1>
            <div className={`flex items-center gap-3 text-xs font-mono ${faint}`}>
              <span>Published {selectedArticle.publishedDate}</span>
              <span>·</span>
              <span>{selectedArticle.readTime}</span>
            </div>
          </div>

          {selectedArticle.imageUrl && (
            <div className="w-full h-80 sm:h-96 overflow-hidden rounded-2xl border border-inherit bg-slate-100 dark:bg-slate-800 shadow-md">
              <img src={selectedArticle.imageUrl} alt={selectedArticle.title} className="w-full h-full object-cover" />
            </div>
          )}

          <div className="article-body space-y-6 pt-4 text-base sm:text-lg leading-relaxed">
            {renderRichContent(selectedArticle.content)}
          </div>

          <div className="pt-8 border-t border-inherit flex items-center justify-between">
            <span className={`text-xs font-mono ${faint}`}>Written by Asfaw Gedamu</span>
            <button
              onClick={() => { setSelectedArticle(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="px-5 py-2.5 rounded-xl bg-rose-600 text-white font-mono text-xs font-bold hover:bg-rose-700 transition cursor-pointer shadow-md"
            >
              ← Back to Journal Archive
            </button>
          </div>
        </div>
      ) : null}

      {/* Admin Publish / Edit Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 rounded-2xl border space-y-5 shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-inherit">
              <h3 className="font-serif text-xl font-bold">
                {editingArticleId ? 'Edit Newsletter Issue' : 'Publish New Newsletter Issue'}
              </h3>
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

              {/* Cover Image Upload, Paste & URL support */}
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-semibold flex items-center justify-between">
                  <span>Cover Image (URL, Upload, or Paste Ctrl+V)</span>
                  {pubImageUrl && (
                    <button
                      type="button"
                      onClick={() => setPubImageUrl('')}
                      className="text-red-500 hover:underline text-[11px]"
                    >
                      Remove Cover Image
                    </button>
                  )}
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="url"
                    placeholder="https://... or paste image"
                    value={pubImageUrl.startsWith('data:') ? '[Compressed Image Attached]' : pubImageUrl}
                    onChange={(e) => setPubImageUrl(e.target.value)}
                    className={`flex-1 p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                  <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-mono text-xs font-bold cursor-pointer hover:bg-rose-500/20 transition">
                    <Upload className="w-4 h-4" />
                    <span>Upload File</span>
                    <input type="file" accept="image/*" onChange={handleCoverImageFile} className="hidden" />
                  </label>
                </div>
                {pubImageUrl && (
                  <div className="w-full h-32 rounded-xl overflow-hidden border border-inherit bg-slate-100 dark:bg-slate-800 mt-2">
                    <img src={pubImageUrl} alt="Cover Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-mono font-semibold">Category (Select or add custom)</label>
                  <select
                    value={isAddingCustomCategory ? 'custom' : pubCategory}
                    onChange={(e) => {
                      if (e.target.value === 'custom') {
                        setIsAddingCustomCategory(true);
                      } else {
                        setIsAddingCustomCategory(false);
                        setPubCategory(e.target.value);
                      }
                    }}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  >
                    {allCategories.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    <option value="custom">+ Add custom category...</option>
                  </select>
                  {isAddingCustomCategory && (
                    <input
                      type="text"
                      placeholder="Enter new category name..."
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      className={`mt-2 w-full p-2.5 rounded-lg border text-xs font-mono ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-mono font-semibold">Read Time</label>
                    <button
                      type="button"
                      onClick={() => setManualReadTimeOverride(!manualReadTimeOverride)}
                      className="text-[10px] font-mono text-rose-500 hover:underline"
                    >
                      {manualReadTimeOverride ? 'Use Auto' : 'Manual Override'}
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    readOnly={!manualReadTimeOverride}
                    value={pubReadTime}
                    onChange={(e) => setPubReadTime(e.target.value)}
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono ${!manualReadTimeOverride ? 'opacity-80' : ''} ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
                  />
                </div>
              </div>

              {/* Email Dispatch Toggle */}
              {!editingArticleId && (
                <div className={`p-3.5 rounded-xl border flex items-center gap-3 ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
                  <input
                    type="checkbox"
                    id="sendEmailToggle"
                    checked={sendEmailOnPublish}
                    onChange={(e) => setSendEmailOnPublish(e.target.checked)}
                    className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                  />
                  <label htmlFor="sendEmailToggle" className="text-xs font-mono font-semibold cursor-pointer">
                    Email this issue to all active subscribers ({activeSubCount}) on publish
                  </label>
                </div>
              )}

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

              {/* Rich Text Editor Toolbar & Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-mono font-semibold">Full Article Content &amp; Subheadings</label>
                  <div className="flex flex-wrap items-center gap-1">
                    <button type="button" onClick={() => insertFormatting('**', '**')} className="p-1 rounded hover:bg-slate-500/20" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('*', '*')} className="p-1 rounded hover:bg-slate-500/20" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('## ')} className="p-1 rounded hover:bg-slate-500/20" title="Heading 2"><Heading2 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('### ')} className="p-1 rounded hover:bg-slate-500/20" title="Heading 3"><Heading3 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('> ')} className="p-1 rounded hover:bg-slate-500/20" title="Blockquote"><Quote className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('- ')} className="p-1 rounded hover:bg-slate-500/20" title="Bullet List"><List className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('1. ')} className="p-1 rounded hover:bg-slate-500/20" title="Numbered List"><ListOrdered className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={handleLinkInsert} className="p-1 rounded hover:bg-slate-500/20" title="Insert Link"><LinkIcon className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={handleInlineImageUpload} className="p-1 rounded hover:bg-slate-500/20 text-rose-500" title="Upload Inline Image"><ImageIcon className="w-3.5 h-3.5" /></button>
                  </div>
                </div>

                <textarea
                  ref={textareaRef}
                  required
                  rows={9}
                  placeholder="Write your article content here with rich formatting or paste images (Ctrl+V)..."
                  value={pubContent}
                  onChange={(e) => setPubContent(e.target.value)}
                  onPaste={handleTextareaPaste}
                  className={`w-full p-3 rounded-lg border text-xs font-mono leading-relaxed ${isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}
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
                  {publishing ? 'Saving…' : editingArticleId ? 'Save Changes' : 'Publish Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

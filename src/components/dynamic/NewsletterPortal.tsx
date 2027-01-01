import React, { useState, useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useAdmin } from '../../context/AdminContext';
import {
  NewsletterArticle, NewsletterSubscriber, NewsletterDispatchLog,
  subscribeNewsletterArticles, subscribeSubscribers, subscribeDispatchLogs,
  subscribeEmail, publishNewsletterArticle, updateNewsletterArticle, deleteNewsletterArticle,
  dispatchNewsletterToSubscribers, calculateReadTime, calculateWordCount, compressImageFile,
  isSafeNewsletterImageUrl,
} from '../../lib/newsletter';
import { describeFirebaseError } from '../../lib/firebase';
import {
  Mail, Send, CheckCircle2, Clock, PlusCircle, Trash2, ArrowRight, Edit3,
  Image as ImageIcon, Link as LinkIcon, Bold, Italic, List, ListOrdered, Quote,
  Heading2, Heading3, Upload, Users, SendHorizonal, History, X, AlertCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';

function describeNewsletterError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code.includes('permission-denied')) {
    return 'Permission denied while saving to the newsletter database. Make sure you are signed in with your verified owner Google account (Email/Password accounts must have a verified email address).';
  }
  return describeFirebaseError(err);
}

export const NewsletterPortal: React.FC = () => {
  const { isDark } = useTheme();
  const { isAdmin } = useAdmin();
  const [articles, setArticles] = useState<NewsletterArticle[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [dispatchLogs, setDispatchLogs] = useState<NewsletterDispatchLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Pagination state (4 articles per page)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;
  const totalPages = Math.max(1, Math.ceil(articles.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedArticles = articles.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  // Subscription state
  const [emailInput, setEmailInput] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subscribedOk, setSubscribedOk] = useState(false);

  // Selected article reader state
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const selectedArticle = selectedArticleId ? articles.find((a) => a.id === selectedArticleId) ?? null : null;

  // Inline confirm states (no browser confirm/alert/prompt inside sandboxed iframes)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDispatchId, setConfirmDispatchId] = useState<string | null>(null);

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
  const [sendEmailOnPublish, setSendEmailOnPublish] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pubError, setPubError] = useState<string | null>(null);

  // Inline link insertion bar (replaces window.prompt)
  const [showLinkBar, setShowLinkBar] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const defaultCategories = ['NLP Research', 'Engineering', 'AI Training', 'Enterprise Systems'];
  const allCategories = Array.from(new Set([...defaultCategories, ...articles.map((a) => a.category)]));

  const computedWordCount = calculateWordCount(pubContent);
  const computedReadTime = calculateReadTime(pubContent);

  // Public articles stream
  useEffect(() => {
    const unsubArticles = subscribeNewsletterArticles(
      (items) => { setArticles(items); setLoading(false); setLoadError(null); },
      (err) => { setLoadError(describeFirebaseError(err)); setLoading(false); }
    );
    return () => unsubArticles();
  }, []);

  // Private admin-only streams (prevents permission-denied queries for visitors)
  useEffect(() => {
    if (!isAdmin) {
      setSubscribers([]);
      setDispatchLogs([]);
      return;
    }
    const unsubSubs = subscribeSubscribers(
      (items) => setSubscribers(items),
      () => {}
    );
    const unsubLogs = subscribeDispatchLogs(
      (items) => setDispatchLogs(items),
      () => {}
    );
    return () => {
      unsubSubs();
      unsubLogs();
    };
  }, [isAdmin]);

  // Close modal with Escape key
  useEffect(() => {
    if (!showPublishModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !publishing) {
        setShowPublishModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPublishModal, publishing]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSubscribing(true);
    setSubError(null);
    setSubscribedOk(false);
    try {
      await subscribeEmail(emailInput);
      setEmailInput('');
      setSubscribedOk(true);
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch (err) {
      setSubError(describeFirebaseError(err));
    } finally {
      setSubscribing(false);
    }
  };

  const handleOpenPublish = (art?: NewsletterArticle) => {
    setActionNotice(null);
    setIsAddingCustomCategory(false);
    setCustomCategoryInput('');
    setShowLinkBar(false);
    setLinkUrlInput('https://');
    setPubError(null);

    if (art) {
      setEditingArticleId(art.id);
      setPubTitle(art.title);
      setPubIssue(art.issueNumber);
      setPubSummary(art.summary);
      setPubContent(art.content);
      setPubImageUrl(art.imageUrl || '');
      setPubCategory(art.category);
      setSendEmailOnPublish(false);
    } else {
      const maxIssue = articles.reduce((max, item) => Math.max(max, item.issueNumber), 0);
      setEditingArticleId(null);
      setPubTitle('');
      setPubIssue(maxIssue + 1);
      setPubSummary('');
      setPubContent('');
      setPubImageUrl('');
      setPubCategory('NLP Research');
      setSendEmailOnPublish(false);
    }
    setShowPublishModal(true);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPubError(null);

    const finalCategory = isAddingCustomCategory && customCategoryInput.trim()
      ? customCategoryInput.trim()
      : pubCategory;

    if (isAddingCustomCategory && !customCategoryInput.trim()) {
      setPubError('Please enter a name for the custom category or select an existing one.');
      return;
    }

    setPublishing(true);
    try {
      if (editingArticleId) {
        await updateNewsletterArticle(editingArticleId, {
          title: pubTitle,
          issueNumber: Number(pubIssue),
          summary: pubSummary,
          content: pubContent,
          imageUrl: pubImageUrl,
          category: finalCategory,
        });
        setActionNotice({ type: 'success', text: `Saved changes to Issue #${pubIssue}.` });
      } else {
        await publishNewsletterArticle({
          title: pubTitle,
          issueNumber: Number(pubIssue),
          summary: pubSummary,
          content: pubContent,
          imageUrl: pubImageUrl,
          category: finalCategory,
          sendEmailOnPublish,
        });
        setActionNotice({ type: 'success', text: `Published Issue #${pubIssue}.` });
        confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
      }
      setShowPublishModal(false);
      setIsAddingCustomCategory(false);
      setCustomCategoryInput('');
    } catch (err) {
      setPubError(describeNewsletterError(err));
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setActionNotice(null);
    try {
      await deleteNewsletterArticle(id);
      if (selectedArticleId === id) setSelectedArticleId(null);
      setConfirmDeleteId(null);
      setActionNotice({ type: 'success', text: 'Newsletter issue deleted.' });
    } catch (err) {
      setActionNotice({ type: 'error', text: describeNewsletterError(err) });
    } finally {
      setDeletingId(null);
    }
  };

  const handleManualDispatch = async (art: NewsletterArticle) => {
    setDispatchingId(art.id);
    setActionNotice(null);
    try {
      const count = await dispatchNewsletterToSubscribers(art.id, art);
      setConfirmDispatchId(null);
      setActionNotice({
        type: 'success',
        text: `Queued Issue #${art.issueNumber} as pending for ${count} subscriber(s). Connect a server-side email service to send emails automatically.`,
      });
    } catch (err) {
      setActionNotice({ type: 'error', text: `Dispatch failed: ${describeNewsletterError(err)}` });
    } finally {
      setDispatchingId(null);
    }
  };

  const handleCoverImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPubError(null);
    try {
      const compressed = await compressImageFile(file);
      setPubImageUrl(compressed);
    } catch (err) {
      setPubError(err instanceof Error ? err.message : 'Failed to process cover image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCoverImagePaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;
        setPubError(null);
        try {
          const compressed = await compressImageFile(file);
          setPubImageUrl(compressed);
        } catch (err) {
          setPubError(err instanceof Error ? err.message : 'Failed to paste cover image.');
        }
        break;
      }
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

  const isSafeLinkUrl = (raw: string): boolean => {
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
    } catch {
      return false;
    }
  };

  const handleConfirmLinkInsert = () => {
    const cleaned = linkUrlInput.trim();
    if (!isSafeLinkUrl(cleaned)) {
      setPubError('Please enter a valid https://, http://, or mailto: link URL.');
      return;
    }
    setPubError(null);
    insertFormatting('[', `](${cleaned})`);
    setShowLinkBar(false);
    setLinkUrlInput('https://');
  };

  const handleInlineImageUpload = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      setPubError(null);
      try {
        const base64 = await compressImageFile(file, 850, 0.72);
        const mdImage = `\n\n![Inline Image](${base64})\n\n`;
        const ta = textareaRef.current;
        if (ta) {
          const start = ta.selectionStart;
          const val = ta.value;
          setPubContent(val.substring(0, start) + mdImage + val.substring(start));
        } else {
          setPubContent((prev) => prev + mdImage);
        }
      } catch (err) {
        setPubError(err instanceof Error ? err.message : 'Failed to insert inline image.');
      }
    };
    input.click();
  };

  const handleTextareaPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;
        setPubError(null);
        try {
          const base64 = await compressImageFile(file, 850, 0.72);
          const mdImage = `\n\n![Pasted Image](${base64})\n\n`;
          const ta = textareaRef.current;
          if (ta) {
            const start = ta.selectionStart;
            const val = ta.value;
            setPubContent(val.substring(0, start) + mdImage + val.substring(start));
          } else {
            setPubContent((prev) => prev + mdImage);
          }
        } catch (err) {
          setPubError(err instanceof Error ? err.message : 'Failed to paste inline image.');
        }
        break;
      }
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
              className={`underline font-semibold ${isDark ? 'text-rose-400 hover:text-rose-300' : 'text-rose-700 hover:text-rose-800'}`}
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
    const blocks = text.split(/\n{2,}/);
    return blocks.map((rawBlock, idx) => {
      const trimmed = rawBlock.trim();
      if (!trimmed) return null;

      if (trimmed.startsWith('## ')) {
        return <h2 key={idx} className="font-serif text-xl sm:text-2xl font-bold mt-6 mb-3">{renderInlineMarkdown(trimmed.slice(3), `h2-${idx}`)}</h2>;
      }
      if (trimmed.startsWith('### ')) {
        return <h3 key={idx} className="font-serif text-lg sm:text-xl font-bold mt-4 mb-2">{renderInlineMarkdown(trimmed.slice(4), `h3-${idx}`)}</h3>;
      }
      if (trimmed.startsWith('> ')) {
        return (
          <blockquote key={idx} className={`border-l-4 border-rose-500 pl-4 italic my-4 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {renderInlineMarkdown(trimmed.replace(/^>\s?/gm, ''), `bq-${idx}`)}
          </blockquote>
        );
      }
      if (trimmed.startsWith('![')) {
        const match = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
        if (match && isSafeNewsletterImageUrl(match[2])) {
          return (
            <div key={idx} className={`my-4 rounded-xl overflow-hidden border ${isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'}`}>
              <img src={match[2].trim()} alt={match[1]} className="w-full max-h-[450px] object-cover" />
            </div>
          );
        }
        return null;
      }

      const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length > 0 && lines.every((l) => /^[-*]\s+/.test(l))) {
        return (
          <ul key={idx} className="list-disc pl-6 space-y-1.5 my-3">
            {lines.map((line, li) => (
              <li key={li}>{renderInlineMarkdown(line.replace(/^[-*]\s+/, ''), `ul-${idx}-${li}`)}</li>
            ))}
          </ul>
        );
      }
      if (lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l))) {
        return (
          <ol key={idx} className="list-decimal pl-6 space-y-1.5 my-3">
            {lines.map((line, li) => (
              <li key={li}>{renderInlineMarkdown(line.replace(/^\d+\.\s+/, ''), `ol-${idx}-${li}`)}</li>
            ))}
          </ol>
        );
      }

      return (
        <p key={idx} className="leading-relaxed my-2 whitespace-pre-line">
          {renderInlineMarkdown(trimmed, `p-${idx}`)}
        </p>
      );
    });
  };

  const activeSubCount = subscribers.filter((s) => s.active !== false).length;
  const card = isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-300 shadow-sm';
  const muted = isDark ? 'text-slate-300' : 'text-slate-700';
  const faint = isDark ? 'text-slate-400' : 'text-slate-600';
  const accent = isDark ? 'text-rose-400' : 'text-rose-700';
  const inputCls = `w-full p-2.5 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 ${
    isDark ? 'bg-slate-950 border-slate-700 text-white placeholder:text-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
  }`;
  const subtleBtn = `rounded-lg border text-xs font-mono transition cursor-pointer ${
    isDark ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700' : 'border-slate-300 bg-slate-100 text-slate-900 hover:bg-slate-200'
  }`;
  const divider = isDark ? 'border-slate-800' : 'border-slate-200';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 min-w-0">
      {/* Header & Subscribe Banner */}
      <section className={`p-6 sm:p-10 rounded-2xl border ${card} text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-8 min-w-0 overflow-hidden`}>
        <div className="space-y-3 min-w-0 flex-1 w-full">
          <div className={`text-xs font-mono uppercase tracking-wider font-semibold break-words ${accent}`}>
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
              <>
                <button
                  type="button"
                  onClick={() => handleOpenPublish()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-mono text-xs font-bold transition cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" /> Publish New Issue
                </button>
                <div
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border font-mono text-xs ${
                    isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>{activeSubCount} Active Subscribers</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Subscribe Box */}
        <div className={`w-full sm:w-80 shrink-0 min-w-0 p-5 rounded-xl border space-y-3 ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}>
          <div className="font-serif font-bold text-base">Subscribe to The Enabler&apos;s Journal</div>
          <p className={`text-xs ${faint}`}>Join engineers, researchers, and learners receiving each new publication directly in your inbox.</p>

          {subscribedOk ? (
            <div
              role="status"
              className={`p-3 rounded-lg border text-xs font-mono flex items-center gap-2 ${
                isDark ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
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
                className={inputCls}
              />
              <button
                type="submit"
                disabled={subscribing}
                className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-mono text-xs font-bold transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{subscribing ? 'Subscribing…' : 'Subscribe Free'}</span>
              </button>
              {subError && <div role="alert" className={`text-[11px] font-mono ${isDark ? 'text-red-300' : 'text-red-700'}`}>{subError}</div>}
            </form>
          )}
        </div>
      </section>

      {/* Inline Action Notice */}
      {actionNotice && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs font-mono flex items-center justify-between gap-3 ${
            actionNotice.type === 'success'
              ? isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : isDark ? 'bg-red-500/15 border-red-500/30 text-red-300' : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            {actionNotice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span className="break-words">{actionNotice.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Dismiss notice"
            className="p-1 rounded hover:bg-black/10 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Admin Distribution Dashboard & Logs */}
      {isAdmin && (
        <section className={`p-6 rounded-2xl border space-y-4 ${card}`}>
          <div className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${divider}`}>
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
                  <th className="pb-2.5 pr-4 font-semibold">Issue</th>
                  <th className="pb-2.5 pr-4 font-semibold">Article Title</th>
                  <th className="pb-2.5 pr-4 font-semibold">Recipients</th>
                  <th className="pb-2.5 pr-4 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold">Queued At</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {dispatchLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={`py-6 text-center ${faint}`}>
                      No email dispatches recorded yet. Use &ldquo;Send to Subs&rdquo; on an issue or enable queueing on publish.
                    </td>
                  </tr>
                ) : (
                  dispatchLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-500/5 transition">
                      <td className={`py-3 pr-4 font-bold ${accent}`}>#{log.issueNumber}</td>
                      <td className="py-3 pr-4 font-semibold truncate max-w-xs">{log.articleTitle}</td>
                      <td className="py-3 pr-4">{log.recipientCount} subscribers</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            log.status === 'sent'
                              ? isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
                              : log.status === 'failed'
                                ? isDark ? 'bg-red-500/15 text-red-300' : 'bg-red-50 text-red-800'
                                : isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {log.status.toUpperCase()}
                        </span>
                      </td>
                      <td className={`py-3 ${faint}`}>{log.dispatchedAt}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Full-Page Article Reader View */}
      {selectedArticle && (
        <article className={`p-6 sm:p-10 rounded-3xl border space-y-6 ${card}`}>
          <div className={`flex flex-wrap items-center justify-between gap-3 border-b pb-4 ${divider}`}>
            <button
              type="button"
              onClick={() => { setSelectedArticleId(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className={`inline-flex items-center gap-2 px-4 py-2 font-bold ${subtleBtn}`}
            >
              ← Back to Journal Archive
            </button>
            <div className="flex items-center gap-2">
              <span className={`font-mono text-xs font-bold uppercase tracking-wider ${accent}`}>
                Issue #{selectedArticle.issueNumber} · {selectedArticle.category}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleOpenPublish(selectedArticle)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 font-semibold ${subtleBtn}`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="font-serif text-3xl sm:text-4xl font-extrabold leading-tight">
              {selectedArticle.title}
            </h1>
            <div className={`flex flex-wrap items-center gap-3 text-xs font-mono ${faint}`}>
              <span>Published {selectedArticle.publishedDate}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {calculateReadTime(selectedArticle.content)}
              </span>
            </div>
          </div>

          {selectedArticle.imageUrl && isSafeNewsletterImageUrl(selectedArticle.imageUrl) && (
            <div className={`w-full h-80 sm:h-96 overflow-hidden rounded-2xl border shadow-md ${isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'}`}>
              <img src={selectedArticle.imageUrl} alt={selectedArticle.title} className="w-full h-full object-cover" />
            </div>
          )}

          <div className="article-body space-y-5 pt-2 text-base sm:text-lg leading-relaxed">
            {renderRichContent(selectedArticle.content)}
          </div>

          <div className={`pt-6 border-t flex flex-wrap items-center justify-between gap-3 ${divider}`}>
            <span className={`text-xs font-mono ${faint}`}>Written by Asfaw Gedamu</span>
            <button
              type="button"
              onClick={() => { setSelectedArticleId(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              className="px-5 py-2.5 rounded-xl bg-rose-600 text-white font-mono text-xs font-bold hover:bg-rose-700 transition cursor-pointer shadow-md"
            >
              ← Back to Journal Archive
            </button>
          </div>
        </article>
      )}

      {/* Published Issues Archive */}
      <section className="space-y-6">
        <div className={`flex items-center justify-between border-b pb-3 ${divider}`}>
          <h2 className="font-serif text-2xl font-bold">Published Issues Archive</h2>
          <span className={`text-xs font-mono ${faint}`}>{articles.length} Issues Available</span>
        </div>

        {loading ? (
          <div className={`text-center py-12 font-mono text-xs ${faint}`}>Loading newsletter issues…</div>
        ) : loadError ? (
          <div role="alert" className={`p-4 rounded-xl border font-mono text-xs ${isDark ? 'border-red-500/40 bg-red-500/15 text-red-300' : 'border-red-200 bg-red-50 text-red-800'}`}>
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
                    {art.imageUrl && isSafeNewsletterImageUrl(art.imageUrl) && (
                      <div className={`w-full h-44 overflow-hidden rounded-xl border mb-3 ${isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'}`}>
                        <img src={art.imageUrl} alt={art.title} className="w-full h-full object-cover" />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className={`px-2.5 py-0.5 rounded font-bold ${isDark ? 'bg-rose-500/15 text-rose-300' : 'bg-rose-50 text-rose-700'}`}>
                        Issue #{art.issueNumber} · {art.category}
                      </span>
                      <span className={faint}>{art.publishedDate}</span>
                    </div>

                    <h3
                      className={`font-serif text-xl font-bold leading-snug transition-colors cursor-pointer ${isDark ? 'hover:text-rose-300' : 'hover:text-rose-700'}`}
                      onClick={() => { setSelectedArticleId(art.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    >
                      {art.title}
                    </h3>

                    <p className={`text-sm line-clamp-3 leading-relaxed ${muted}`}>
                      {art.summary}
                    </p>
                  </div>

                  <div className={`pt-4 border-t flex flex-wrap items-center justify-between gap-3 ${divider}`}>
                    <div className={`flex items-center gap-1.5 text-xs font-mono ${faint}`}>
                      <Clock className="w-3.5 h-3.5" />
                      <span>{calculateReadTime(art.content)}</span>
                      {isAdmin && art.emailSentAt && (
                        <span className={`ml-2 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          {art.dispatchStatus === 'sent' ? `✓ Sent (${art.recipientCount || 0})` : `Queued (${art.recipientCount || 0})`}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isAdmin && (
                        <>
                          {(!art.emailSentAt || art.dispatchStatus !== 'sent') && (
                            confirmDispatchId === art.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleManualDispatch(art)}
                                  disabled={dispatchingId === art.id}
                                  className="px-2 py-1 rounded text-[11px] font-mono font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
                                >
                                  {dispatchingId === art.id ? 'Queueing…' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDispatchId(null)}
                                  className={`px-2 py-1 text-[11px] ${subtleBtn}`}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => { setConfirmDispatchId(art.id); setConfirmDeleteId(null); }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-mono font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer"
                                title="Queue for subscribers"
                              >
                                <SendHorizonal className="w-3.5 h-3.5" />
                                <span>Queue</span>
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenPublish(art)}
                            aria-label={`Edit Issue ${art.issueNumber}`}
                            className={`p-1.5 rounded transition cursor-pointer ${isDark ? 'text-teal-300 hover:bg-teal-500/15' : 'text-teal-700 hover:bg-teal-50'}`}
                            title="Edit issue"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === art.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(art.id)}
                                disabled={deletingId === art.id}
                                className="px-2 py-1 rounded text-[11px] font-mono font-bold bg-red-600 text-white hover:bg-red-700 cursor-pointer disabled:opacity-60"
                              >
                                {deletingId === art.id ? 'Deleting…' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className={`px-2 py-1 text-[11px] ${subtleBtn}`}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => { setConfirmDeleteId(art.id); setConfirmDispatchId(null); }}
                              aria-label={`Delete Issue ${art.issueNumber}`}
                              className={`p-1.5 rounded transition cursor-pointer ${isDark ? 'text-red-400 hover:bg-red-500/15' : 'text-red-600 hover:bg-red-50'}`}
                              title="Delete issue"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => { setSelectedArticleId(art.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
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
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={safePage === 1}
                  className={`px-3 py-1.5 disabled:opacity-40 ${subtleBtn}`}
                >
                  First
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCurrentPage(p)}
                    className={`px-3 py-1.5 rounded-lg border font-bold transition cursor-pointer ${
                      safePage === p
                        ? 'bg-rose-600 text-white border-rose-600'
                        : isDark ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={safePage === totalPages}
                  className={`px-3 py-1.5 disabled:opacity-40 ${subtleBtn}`}
                >
                  Next
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safePage === totalPages}
                  className={`px-3 py-1.5 disabled:opacity-40 ${subtleBtn}`}
                >
                  Last
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Admin Publish / Edit Modal */}
      {showPublishModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingArticleId ? 'Edit Newsletter Issue' : 'Publish New Newsletter Issue'}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 rounded-2xl border space-y-5 shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${divider}`}>
              <h3 className="font-serif text-xl font-bold">
                {editingArticleId ? 'Edit Newsletter Issue' : 'Publish New Newsletter Issue'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className={`px-2.5 py-1 ${subtleBtn}`}
              >
                Cancel ✕
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label htmlFor="nl-title" className="text-xs font-mono font-semibold">Issue Title / Heading</label>
                  <input
                    id="nl-title"
                    type="text"
                    required
                    maxLength={200}
                    placeholder="e.g. Scaling African Low-Resource NLP"
                    value={pubTitle}
                    onChange={(e) => setPubTitle(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="nl-issue" className="text-xs font-mono font-semibold">Issue #</label>
                  <input
                    id="nl-issue"
                    type="number"
                    min={1}
                    required
                    value={pubIssue}
                    onChange={(e) => setPubIssue(Math.max(1, Number(e.target.value)))}
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Cover Image Upload, Paste & URL support */}
              <div className="space-y-1.5">
                <label htmlFor="nl-cover" className="text-xs font-mono font-semibold flex items-center justify-between">
                  <span>Cover Image (URL, Upload, or Paste Ctrl+V)</span>
                  {pubImageUrl && (
                    <button
                      type="button"
                      onClick={() => setPubImageUrl('')}
                      className={`hover:underline text-[11px] cursor-pointer ${isDark ? 'text-red-400' : 'text-red-700'}`}
                    >
                      Remove Cover Image
                    </button>
                  )}
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="nl-cover"
                    type="text"
                    readOnly={pubImageUrl.startsWith('data:')}
                    placeholder="https://... or paste image"
                    value={pubImageUrl.startsWith('data:') ? 'Compressed image attached' : pubImageUrl}
                    onChange={(e) => setPubImageUrl(e.target.value)}
                    onPaste={handleCoverImagePaste}
                    className={`flex-1 ${inputCls} ${pubImageUrl.startsWith('data:') ? 'opacity-80' : ''}`}
                  />
                  <label className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-dashed font-mono text-xs font-bold cursor-pointer transition shrink-0 ${
                    isDark
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                      : 'border-rose-400 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  }`}>
                    <Upload className="w-4 h-4" />
                    <span>Upload File</span>
                    <input type="file" accept="image/*" onChange={handleCoverImageFile} className="hidden" />
                  </label>
                </div>
                {pubImageUrl && isSafeNewsletterImageUrl(pubImageUrl) && (
                  <div className={`w-full h-32 rounded-xl overflow-hidden border mt-2 ${isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'}`}>
                    <img src={pubImageUrl} alt="Cover Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div className="space-y-1">
                  <label htmlFor="nl-category" className="text-xs font-mono font-semibold">Category</label>
                  <select
                    id="nl-category"
                    value={isAddingCustomCategory ? 'custom' : pubCategory}
                    onChange={(e) => {
                      if (e.target.value === 'custom') {
                        setIsAddingCustomCategory(true);
                      } else {
                        setIsAddingCustomCategory(false);
                        setCustomCategoryInput('');
                        setPubCategory(e.target.value);
                      }
                    }}
                    className={inputCls}
                  >
                    {allCategories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                    <option value="custom">+ Add custom category…</option>
                  </select>
                  {isAddingCustomCategory && (
                    <input
                      type="text"
                      maxLength={50}
                      placeholder="Enter new category name…"
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      className={`mt-2 ${inputCls}`}
                    />
                  )}
                </div>

                {/* Automatic read-only reading time */}
                <div className="space-y-1">
                  <span className="block text-xs font-mono font-semibold">Estimated Read Time (Auto)</span>
                  <div
                    className={`w-full p-2.5 rounded-lg border text-xs font-mono flex items-center justify-between gap-2 ${
                      isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-rose-500" />
                      {computedReadTime}
                    </span>
                    <span className={faint}>{computedWordCount} {computedWordCount === 1 ? 'word' : 'words'}</span>
                  </div>
                </div>
              </div>

              {/* Email Queue Toggle (new posts only) */}
              {!editingArticleId && (
                <div className={`p-3.5 rounded-xl border flex items-center gap-3 ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <input
                    type="checkbox"
                    id="sendEmailToggle"
                    checked={sendEmailOnPublish}
                    onChange={(e) => setSendEmailOnPublish(e.target.checked)}
                    className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                  />
                  <label htmlFor="sendEmailToggle" className="text-xs font-mono font-semibold cursor-pointer">
                    Queue dispatch record for active subscribers ({activeSubCount}) on publish
                  </label>
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="nl-summary" className="text-xs font-mono font-semibold">Summary (Archive preview)</label>
                <textarea
                  id="nl-summary"
                  required
                  maxLength={500}
                  rows={2}
                  placeholder="Short summary displayed on the archive card…"
                  value={pubSummary}
                  onChange={(e) => setPubSummary(e.target.value)}
                  className={inputCls}
                />
              </div>

              {/* Rich Text Editor Toolbar & Textarea */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="nl-content" className="text-xs font-mono font-semibold">Full Article Content &amp; Subheadings</label>
                  <div className="flex flex-wrap items-center gap-1">
                    <button type="button" onClick={() => insertFormatting('**', '**')} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Bold"><Bold className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('*', '*')} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Italic"><Italic className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('## ')} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Heading 2"><Heading2 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('### ')} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Heading 3"><Heading3 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('> ')} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Blockquote"><Quote className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('- ')} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Bullet List"><List className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => insertFormatting('1. ')} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Numbered List"><ListOrdered className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => setShowLinkBar((v) => !v)} className="p-1.5 rounded hover:bg-slate-500/20 cursor-pointer" title="Insert Link"><LinkIcon className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={handleInlineImageUpload} className="p-1.5 rounded hover:bg-slate-500/20 text-rose-500 cursor-pointer" title="Upload Inline Image"><ImageIcon className="w-3.5 h-3.5" /></button>
                  </div>
                </div>

                {showLinkBar && (
                  <div className={`p-2.5 rounded-lg border flex flex-wrap items-center gap-2 ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                    <input
                      type="url"
                      placeholder="https://example.com"
                      value={linkUrlInput}
                      onChange={(e) => setLinkUrlInput(e.target.value)}
                      className={`flex-1 min-w-[180px] ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={handleConfirmLinkInsert}
                      className="px-3 py-2 rounded-lg bg-rose-600 text-white font-mono text-xs font-bold hover:bg-rose-700 cursor-pointer"
                    >
                      Insert
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowLinkBar(false); setLinkUrlInput('https://'); }}
                      className={`px-3 py-2 ${subtleBtn}`}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <textarea
                  id="nl-content"
                  ref={textareaRef}
                  required
                  maxLength={50000}
                  rows={9}
                  placeholder="Write your article content here with rich formatting or paste images (Ctrl+V)…"
                  value={pubContent}
                  onChange={(e) => setPubContent(e.target.value)}
                  onPaste={handleTextareaPaste}
                  className={`${inputCls} leading-relaxed`}
                />
              </div>

              {pubError && (
                <div
                  role="alert"
                  className={`p-3 rounded-lg border text-xs font-mono flex items-start gap-2 ${
                    isDark ? 'bg-red-500/15 border-red-500/30 text-red-300' : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pubError}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className={`px-4 py-2 ${subtleBtn}`}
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

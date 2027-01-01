import React, { Suspense, lazy, useState, useEffect, useCallback } from 'react';
import { Navbar, ActiveTab } from './components/Navbar';
import { Footer } from './components/Footer';
import { OverviewHero } from './components/dynamic/OverviewHero';
const ProjectsPage = lazy(() => import('./components/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const InteractiveResume = lazy(() => import('./components/dynamic/InteractiveResume').then((m) => ({ default: m.InteractiveResume })));
const LiveGitHubExplorer = lazy(() => import('./components/dynamic/LiveGitHubExplorer').then((m) => ({ default: m.LiveGitHubExplorer })));
const InteractiveContact = lazy(() => import('./components/dynamic/InteractiveContact').then((m) => ({ default: m.InteractiveContact })));
const NewsletterPortal = lazy(() => import('./components/dynamic/NewsletterPortal').then((m) => ({ default: m.NewsletterPortal })));
const AuthPortal = lazy(() => import('./components/dynamic/AuthPortal').then((m) => ({ default: m.AuthPortal })));
import { CommandPalette } from './components/dynamic/CommandPalette';
import { useTheme } from './context/ThemeContext';

type ProjectsSubView = 'none' | 'nlp' | 'data-portal';

function parseLocation(pathname: string): { tab: ActiveTab; subView: ProjectsSubView } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/projects/corpus') return { tab: 'projects', subView: 'data-portal' };
  if (clean === '/projects/benchmarks') return { tab: 'projects', subView: 'nlp' };
  if (clean === '/projects') return { tab: 'projects', subView: 'none' };
  if (clean === '/resume') return { tab: 'resume', subView: 'none' };
  if (clean === '/code') return { tab: 'code', subView: 'none' };
  if (clean === '/newsletter' || clean === '/blog') return { tab: 'blog', subView: 'none' };
  if (clean === '/contact') return { tab: 'contact', subView: 'none' };
  if (clean === '/login' || clean === '/auth') return { tab: 'auth', subView: 'none' };
  return { tab: 'home', subView: 'none' };
}

function toPath(tab: ActiveTab, subView: ProjectsSubView = 'none'): string {
  if (tab === 'projects') {
    if (subView === 'data-portal') return '/projects/corpus';
    if (subView === 'nlp') return '/projects/benchmarks';
    return '/projects';
  }
  if (tab === 'resume') return '/resume';
  if (tab === 'code') return '/code';
  if (tab === 'blog') return '/newsletter';
  if (tab === 'contact') return '/contact';
  if (tab === 'auth') return '/login';
  return '/';
}

export default function App() {
  const initial = parseLocation(window.location.pathname);
  const [activeTab, setActiveTabState] = useState<ActiveTab>(initial.tab);
  const [projectsSubView, setProjectsSubView] = useState<ProjectsSubView>(initial.subView);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const { isDark } = useTheme();

  const navigateTo = useCallback((tab: ActiveTab, subView: ProjectsSubView = 'none') => {
    setActiveTabState(tab);
    setProjectsSubView(subView);
    const nextPath = toPath(tab, subView);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ tab, subView }, '', nextPath + window.location.hash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Keep browser Back/Forward synchronized
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocation(window.location.pathname);
      setActiveTabState(parsed.tab);
      setProjectsSubView(parsed.subView);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep SEO metadata, OpenGraph/Twitter tags, and canonical URL synced per route
  useEffect(() => {
    const metaByRoute: Record<string, { title: string; description: string }> = {
      '/': {
        title: 'Asfaw Gedamu – Tigrinya NLP, Backend & Enterprise Training',
        description: "Explore Asfaw Gedamu's Tigrinya Dialect Identification Lab (92.98% Char-CNN benchmark), FastAPI backend work, code, newsletter, and 19+ years of training.",
      },
      '/projects': {
        title: 'Tigrinya Dialect Lab & Research | Asfaw Gedamu',
        description: 'Classify Tigrinya Ge’ez text into Varieties Z, L, or D right in your browser with an Amharic language gate, verified samples, and research benchmarks.',
      },
      '/projects/corpus': {
        title: 'Tigrinya Parallel Sample Corpus | Asfaw Gedamu',
        description: 'Browse, compare, and export 52 aligned thematic Tigrinya texts across Variety Z (Standard), Variety L (Enderta/Mekelle), and Variety D (Rayya).',
      },
      '/projects/benchmarks': {
        title: 'NLP Benchmarks & Ge’ez Fidel Explorer | Asfaw Gedamu',
        description: 'Inspect the Ge’ez Fidel matrix, morphological rules, and published Tigrinya Dialect Identification benchmarks achieving 92.98% Char-CNN accuracy.',
      },
      '/resume': {
        title: 'Résumé & Experience | Asfaw Gedamu',
        description: '19+ years in telecom, enterprise technical training for 500+ professionals, backend engineering, databases, and low-resource NLP research.',
      },
      '/code': {
        title: 'GitHub Code & Repositories | Asfaw Gedamu',
        description: 'Explore Asfaw Gedamu’s public GitHub repositories spanning Tigrinya NLP, FastAPI architecture, database administration, and open-source tools.',
      },
      '/newsletter': {
        title: "The Enabler's Journal – Newsletter | Asfaw Gedamu",
        description: 'Essays, research notes, and experiments on African-language NLP, engineering capability, learning, and building agency.',
      },
      '/contact': {
        title: 'Contact | Asfaw Gedamu',
        description: 'Reach Asfaw Gedamu for Tigrinya NLP research collaboration, backend engineering, and enterprise technical training partnerships.',
      },
      '/login': {
        title: 'Sign In | Asfaw Gedamu',
        description: 'Sign in to participate in dialect feedback moderation and newsletter administration.',
      },
    };
    const path = toPath(activeTab, projectsSubView);
    const meta = metaByRoute[path] ?? metaByRoute['/'];
    const canonicalUrl = `${window.location.origin}${path}`;

    document.title = meta.title;
    const setMeta = (selector: string, attr: string, value: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', 'content', meta.description);
    setMeta('meta[property="og:title"]', 'content', meta.title);
    setMeta('meta[property="og:description"]', 'content', meta.description);
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);
    setMeta('meta[name="twitter:title"]', 'content', meta.title);
    setMeta('meta[name="twitter:description"]', 'content', meta.description);
    setMeta('link[rel="canonical"]', 'href', canonicalUrl);
  }, [activeTab, projectsSubView]);

  // Bandwidth-friendly idle prefetch: only prefetch ProjectsPage when not in Save-Data mode
  // (hover/focus prefetching in Navbar loads the remaining views on intent)
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }
    const prefetch = () => {
      import('./components/ProjectsPage');
    };
    if ('requestIdleCallback' in window) {
      const id = (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(prefetch, { timeout: 1500 });
      return () => (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(id);
    }
    const t = setTimeout(prefetch, 1200);
    return () => clearTimeout(t);
  }, []);

  // Global keyboard shortcut for Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigate = (target: string) => {
    if (target === 'corpus' || target === 'sample-corpus') {
      navigateTo('projects', 'data-portal');
    } else if (target === 'benchmarks') {
      navigateTo('projects', 'nlp');
    } else if (target === 'nlp-lab' || target === 'fastapi-arch' || target === 'database-console' || target === 'projects') {
      navigateTo('projects', 'none');
    } else if (target === 'resume-cv' || target === 'resume') {
      navigateTo('resume');
    } else if (target === 'github-hub' || target === 'code') {
      navigateTo('code');
    } else if (target === 'blog' || target === 'newsletter') {
      navigateTo('blog');
    } else if (target === 'contact') {
      navigateTo('contact');
    } else if (target === 'auth' || target === 'signin' || target === 'signup' || target === 'login') {
      navigateTo('auth');
    } else {
      navigateTo('home');
    }
  };

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-150 ${
      isDark
        ? 'bg-slate-950 text-slate-100'
        : 'bg-[#f3f2ef] text-[#17262A]'
    }`}>

      {/* Navigation Header (Home, Projects, Resume, Code, Newsletter, Contact, Login) */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => navigateTo(tab)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />

      {/* Command Palette Modal */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={handleNavigate}
      />

      {/* Main Content Router */}
      <main className="flex-1">
        <Suspense fallback={<div className="p-12 text-center font-mono text-xs opacity-70">Loading view…</div>}>
          {activeTab === 'home' && (
            <OverviewHero onNavigate={handleNavigate} />
          )}

          {activeTab === 'projects' && (
            <ProjectsPage initialModule={projectsSubView} onModuleChange={(m) => navigateTo('projects', m)} />
          )}

          {activeTab === 'resume' && (
            <InteractiveResume />
          )}

          {activeTab === 'code' && (
            <LiveGitHubExplorer />
          )}

          {activeTab === 'blog' && (
            <NewsletterPortal />
          )}

          {activeTab === 'contact' && (
            <InteractiveContact />
          )}

          {activeTab === 'auth' && (
            <AuthPortal />
          )}
        </Suspense>
      </main>

      {/* Clean Footer (Hero badges, divider rule, © 2026 Asfaw Gedamu) */}
      <Footer />

    </div>
  );
}

import React from 'react';
import { USER_INFO, PUBLICATIONS } from '../../data/portfolioData';
import { useTheme } from '../../context/ThemeContext';
import { ZoomableImage } from '../ZoomableImage';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Database,
  ExternalLink,
  FileText,
  GitBranch,
  Mail,
  Newspaper,
  Sparkles,
} from 'lucide-react';

interface OverviewHeroProps {
  onNavigate: (tabId: string) => void;
}

const TOTAL_SENTENCES = 2964;

const VARIETIES = [
  {
    key: 'Z',
    name: 'Variety Z',
    sub: 'Standard',
    prefix: 'ዝ- / ዘ-',
    marker: 'ዘሎ · ዘለው',
    connector: 'ን  (ስብኣይን ሰበይትን)',
    count: '1,041',
    countNum: 1041,
    barColorLight: 'bg-rose-700',
    barColorDark: 'bg-rose-400',
  },
  {
    key: 'L',
    name: 'Variety L',
    sub: 'Enderta / Mekelle',
    prefix: 'ል- / ለ-',
    marker: 'ለሎ · ለለው',
    connector: 'ይ  (ስብኣይይ ሰበይትይ)',
    count: '1,169',
    countNum: 1169,
    barColorLight: 'bg-amber-600',
    barColorDark: 'bg-amber-400',
  },
  {
    key: 'D',
    name: 'Variety D',
    sub: 'Rayya',
    prefix: 'ድ- / ደ-',
    marker: 'ድንሆ · ድንሀው',
    connector: 'ይ  (ስብኣይይ ሰበይትይ)',
    count: '754',
    countNum: 754,
    barColorLight: 'bg-blue-700',
    barColorDark: 'bg-blue-400',
  },
];

const QUICK_SAMPLES = [
  {
    key: 'Z',
    label: 'Variety Z (Standard)',
    prefix: 'ዝ-',
    parts: ['እቲ ሰብ ', 'ን', 'ዕኡ ', 'ዝ', 'ገበረ ስራሕ'] as const,
  },
  {
    key: 'L',
    label: 'Variety L (Enderta)',
    prefix: 'ል-',
    parts: ['እት ሰብ ', 'ል', 'ኡ ', 'ል', 'ገበረ ስራሕ'] as const,
  },
  {
    key: 'D',
    label: 'Variety D (Rayya)',
    prefix: 'ድ-',
    parts: ['እት ሰብ ', 'ድ', 'ኡ ', 'ድ', 'ገበረ ስራሕ'] as const,
  },
];

export const OverviewHero: React.FC<OverviewHeroProps> = ({ onNavigate }) => {
  const { isDark } = useTheme();
  const [selectedQuickVariety, setSelectedQuickVariety] = React.useState<string>('Z');
  const paper = PUBLICATIONS[0];

  const card = isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-300 shadow-sm';
  const muted = isDark ? 'text-slate-300' : 'text-slate-700';
  const faint = isDark ? 'text-slate-400' : 'text-slate-600';
  const accent = isDark ? 'text-rose-300' : 'text-rose-700';
  const highlightMark = isDark
    ? 'inline-block px-1 rounded bg-rose-500/20 text-rose-200 font-bold'
    : 'inline-block px-1 rounded bg-rose-100 text-rose-800 font-bold';
  const primaryBtn = `inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer transition-colors text-white ${
    isDark ? 'bg-rose-600 hover:bg-rose-500' : 'bg-rose-700 hover:bg-rose-800'
  }`;
  const ghostBtn = `inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border cursor-pointer transition-colors ${
    isDark ? 'border-slate-600 text-slate-100 hover:bg-slate-800' : 'border-slate-400 text-slate-900 hover:bg-slate-100'
  }`;

  const activeSample = QUICK_SAMPLES.find((s) => s.key === selectedQuickVariety) ?? QUICK_SAMPLES[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12 min-w-0">
      {/* Intro Hero (2-column personal brand layout) */}
      <section className={`p-5 sm:p-8 rounded-2xl border space-y-6 min-w-0 overflow-hidden ${card}`}>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 lg:gap-10 min-w-0">
          <div className="space-y-3 min-w-0 flex-1">
            <p className={`text-xs font-mono font-semibold uppercase tracking-wider break-words ${accent}`}>
              Ethio Telecom · Tech Horizon CoE · Addis Ababa · MSc, AAU
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight break-words">
              {USER_INFO.name}
            </h1>
            <p className={`text-lg sm:text-xl leading-relaxed break-words ${muted}`}>{USER_INFO.roleShort}.</p>
            <p className={`text-base leading-relaxed break-words ${muted}`}>
              I build language technology for Tigrinya, architect backend &amp; database systems, and train engineers at scale.
              This site hosts the working tools from my MSc research on identifying Tigrinya varieties from text, alongside
              my résumé, code, and writing.
            </p>
          </div>

          <figure className="w-full max-w-xs md:max-w-none md:w-72 lg:w-[21rem] shrink-0 mx-auto md:mx-0">
            <ZoomableImage
              src="/assets/img/asfaw-flipchart.webp"
              alt="Asfaw Gedamu standing beside a flip chart reading: Some people give you a job opportunity. Others give you a job of honor. If you've experienced both, you're lucky. If you provide the latter, you're a legend!"
              width={832}
              height={1173}
              loading="eager"
              decoding="async"
              dialogLabel="Asfaw Gedamu flip-chart photo"
              buttonLabel="Zoom flip-chart photo"
              frameClassName={`aspect-[20/21] w-full rounded-2xl overflow-hidden border shadow-md ${
                isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-300 bg-slate-100'
              }`}
              className="w-full h-full object-cover object-top brightness-[1.03] contrast-[1.05] saturate-[1.06]"
              fallback={
                <div
                  aria-hidden="true"
                  className={`aspect-[20/21] w-full rounded-2xl border flex items-center justify-center font-serif text-5xl font-bold ${
                    isDark ? 'border-slate-700 bg-slate-800 text-rose-300' : 'border-slate-300 bg-slate-100 text-rose-700'
                  }`}
                >
                  AG
                </div>
              }
            />
          </figure>
        </div>

        {/* Interactive Quick-Compare Widget */}
        <div className={`p-4 sm:p-5 rounded-xl border space-y-3 min-w-0 ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-mono">
            <span className={`font-bold uppercase tracking-wider ${accent}`}>Interactive Dialect Quick-Compare</span>
            <span className={faint}>Click to preview morphological shift</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {QUICK_SAMPLES.map((v) => (
              <button
                key={v.key}
                type="button"
                aria-pressed={selectedQuickVariety === v.key}
                onClick={() => setSelectedQuickVariety(v.key)}
                className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                  selectedQuickVariety === v.key
                    ? isDark
                      ? 'bg-slate-900 border-rose-400 text-white shadow-xs ring-1 ring-rose-400/30'
                      : 'bg-white border-rose-700 text-slate-900 shadow-xs ring-2 ring-rose-700/15'
                    : isDark
                      ? 'bg-slate-950/50 border-slate-800 text-slate-400 hover:text-slate-200'
                      : 'bg-white/70 border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                <div className="font-bold text-xs">{v.label}</div>
                <div className={`font-mono text-[11px] mt-0.5 ${accent}`}>Marker: {v.prefix}</div>
              </button>
            ))}
          </div>
          <div className={`p-3.5 rounded-lg border space-y-1.5 ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
            <span className={`font-mono text-[10px] uppercase font-bold block ${accent}`}>Live Output Preview:</span>
            <div className="font-serif text-base sm:text-lg leading-relaxed break-words">
              “{activeSample.parts[0]}
              <span className={highlightMark}>{activeSample.parts[1]}</span>
              {activeSample.parts[2]}
              <span className={highlightMark}>{activeSample.parts[3]}</span>
              {activeSample.parts[4]}”
            </div>
            <p className={`text-xs leading-relaxed ${faint}`}>
              English gloss: <em>“The work that the person did for him.”</em> Highlighted characters show the shifted connector and relative prefix.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button type="button" onClick={() => onNavigate('projects')} className={`row-hover ${primaryBtn}`}>
            <Sparkles className="w-4 h-4" />
            <span>Try the Dialect Lab</span>
            <ArrowRight className="row-arrow w-4 h-4" />
          </button>
          <button type="button" onClick={() => onNavigate('resume')} className={ghostBtn}>
            <FileText className="w-4 h-4" /> Résumé
          </button>
          <button type="button" onClick={() => onNavigate('contact')} className={ghostBtn}>
            <Mail className="w-4 h-4" /> Contact
          </button>
        </div>
      </section>

      {/* Flagship research */}
      <section className={`p-5 sm:p-8 rounded-2xl border space-y-6 min-w-0 overflow-hidden ${card}`}>
        <div className="space-y-2 min-w-0">
          <p className={`text-xs font-mono font-semibold uppercase tracking-widest ${accent}`}>Featured research</p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold break-words">Tigrinya Dialect Identification</h2>
          <p className={`leading-relaxed break-words ${muted}`}>
            Tigrinya varieties are defined by their linguistic markers, not by where people live. The study groups them as
            Z, L and D, built the first annotated dataset for the task, and compared classical and deep learning models.
            Character-level CNNs reached {USER_INFO.stats.accuracyNlp} accuracy in the paper; the interactive lab runs a fast,
            privacy-preserving TF-IDF + logistic regression model directly in your browser.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {VARIETIES.map((v) => {
            const sharePct = (v.countNum / TOTAL_SENTENCES) * 100;
            return (
              <div key={v.key} className={`p-4 rounded-xl border space-y-3 min-w-0 ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-serif text-lg font-bold">{v.name}</div>
                    <div className={`text-sm ${faint}`}>{v.sub}</div>
                  </div>
                  <div className={`text-xs sm:text-sm font-mono shrink-0 ${faint}`}>
                    {v.count} <span className="opacity-75">({sharePct.toFixed(0)}%)</span>
                  </div>
                </div>
                <div
                  className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}
                  aria-label={`${v.name} share of dataset: ${sharePct.toFixed(1)}%`}
                >
                  <div
                    className={`h-full rounded-full ${isDark ? v.barColorDark : v.barColorLight}`}
                    style={{ width: `${sharePct.toFixed(1)}%` }}
                  />
                </div>
                <dl className="text-sm space-y-1.5">
                  <div className="flex gap-2"><dt className={`w-20 shrink-0 ${faint}`}>Prefix</dt><dd className="font-semibold min-w-0 break-words">{v.prefix}</dd></div>
                  <div className="flex gap-2"><dt className={`w-20 shrink-0 ${faint}`}>Existential</dt><dd className="font-semibold min-w-0 break-words">{v.marker}</dd></div>
                  <div className="flex gap-2"><dt className={`w-20 shrink-0 ${faint}`}>Connector</dt><dd className="font-semibold min-w-0 break-words">{v.connector}</dd></div>
                </dl>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            [USER_INFO.stats.datasetSentences, 'annotated sentences'],
            ['3', 'varieties: Z, L, D'],
            [USER_INFO.stats.accuracyNlp, 'peak accuracy (Char-CNN)'],
            ['52', 'parallel texts in the Sample Corpus'],
          ].map(([n, l]) => (
            <div key={l}>
              <div className="font-serif text-2xl sm:text-3xl font-bold">{n}</div>
              <div className={`text-sm ${faint}`}>{l}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => onNavigate('corpus')} className={ghostBtn}>
            <Database className="w-4 h-4" /> Browse the Sample Corpus
          </button>
          <button type="button" onClick={() => onNavigate('benchmarks')} className={ghostBtn}>
            <BarChart3 className="w-4 h-4" /> Explore Benchmarks &amp; Fidel
          </button>
          <a href={paper.url} target="_blank" rel="noopener noreferrer" className={ghostBtn}>
            <BookOpen className="w-4 h-4" /> Read the paper <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      {/* Balanced 4-pillar navigation row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 min-w-0">
        <button
          type="button"
          onClick={() => onNavigate('resume')}
          className={`row-hover text-left p-5 rounded-2xl border cursor-pointer transition-colors min-w-0 ${card} ${isDark ? 'hover:border-rose-400' : 'hover:border-rose-700'}`}
        >
          <FileText className={`w-5 h-5 mb-3 ${accent}`} />
          <div className="font-serif text-lg font-bold flex items-center justify-between gap-2">
            <span>Experience</span>
            <ArrowRight className={`row-arrow w-4 h-4 shrink-0 ${accent}`} />
          </div>
          <p className={`text-sm mt-1 leading-relaxed break-words ${muted}`}>
            {USER_INFO.stats.yearsAtEthioTelecom} years in telecom, {USER_INFO.stats.engineersUpskilled} professionals trained in AI, ML, cybersecurity and FinTech.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('code')}
          className={`row-hover text-left p-5 rounded-2xl border cursor-pointer transition-colors min-w-0 ${card} ${isDark ? 'hover:border-rose-400' : 'hover:border-rose-700'}`}
        >
          <GitBranch className={`w-5 h-5 mb-3 ${accent}`} />
          <div className="font-serif text-lg font-bold flex items-center justify-between gap-2">
            <span>Backend &amp; Code</span>
            <ArrowRight className={`row-arrow w-4 h-4 shrink-0 ${accent}`} />
          </div>
          <p className={`text-sm mt-1 leading-relaxed break-words ${muted}`}>
            FastAPI architecture series, database tools, and public repositories on GitHub.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('blog')}
          className={`row-hover text-left p-5 rounded-2xl border cursor-pointer transition-colors min-w-0 ${card} ${isDark ? 'hover:border-rose-400' : 'hover:border-rose-700'}`}
        >
          <Newspaper className={`w-5 h-5 mb-3 ${accent}`} />
          <div className="font-serif text-lg font-bold flex items-center justify-between gap-2">
            <span>Newsletter</span>
            <ArrowRight className={`row-arrow w-4 h-4 shrink-0 ${accent}`} />
          </div>
          <p className={`text-sm mt-1 leading-relaxed break-words ${muted}`}>
            Essays and notes from <em>The Enabler&apos;s Journal</em> on NLP, learning, and engineering.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className={`row-hover text-left p-5 rounded-2xl border cursor-pointer transition-colors min-w-0 ${card} ${isDark ? 'hover:border-rose-400' : 'hover:border-rose-700'}`}
        >
          <Mail className={`w-5 h-5 mb-3 ${accent}`} />
          <div className="font-serif text-lg font-bold flex items-center justify-between gap-2">
            <span>Contact</span>
            <ArrowRight className={`row-arrow w-4 h-4 shrink-0 ${accent}`} />
          </div>
          <p className={`text-sm mt-1 leading-relaxed break-words ${muted}`}>
            Research collaboration, Tigrinya NLP and enterprise training enquiries.
          </p>
        </button>
      </section>
    </div>
  );
};

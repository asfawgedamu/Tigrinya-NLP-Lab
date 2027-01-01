import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { ResearchDataPortal } from './dynamic/ResearchDataPortal';
import { TigrinyaDialectLab } from './TigrinyaDialectLab';
import { TigrinyaNlpExplorer } from './dynamic/TigrinyaNlpExplorer';

interface ProjectsPageProps {
  initialModule?: 'none' | 'nlp' | 'data-portal';
  onModuleChange?: (module: 'none' | 'nlp' | 'data-portal') => void;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({ initialModule = 'none', onModuleChange }) => {
  const { isDark } = useTheme();
  const [activeSecondaryModule, setActiveSecondaryModuleState] = useState<'none' | 'nlp' | 'data-portal'>(initialModule);
  const [labInitialText, setLabInitialText] = useState<string | undefined>(undefined);

  React.useEffect(() => {
    setActiveSecondaryModuleState(initialModule);
  }, [initialModule]);

  const setActiveSecondaryModule = (module: 'none' | 'nlp' | 'data-portal') => {
    setActiveSecondaryModuleState(module);
    onModuleChange?.(module);
  };

  const handleSendToDialectLab = (text: string) => {
    setLabInitialText(text);
    setActiveSecondaryModule('none');
    window.scrollTo({ top: 300, behavior: 'smooth' });
  };

  return (
    <div className={`max-w-7xl mx-auto px-3 sm:px-6 py-8 space-y-8 min-w-0 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      
      {/* Header Card */}
      <div className={`p-4 sm:p-8 rounded-2xl border backdrop-blur-xl shadow-xl space-y-2 ${
        isDark ? 'border-slate-800 bg-slate-900/80 text-white' : 'border-slate-300 bg-white text-slate-900'
      }`}>
        <div className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-400 mb-1 uppercase tracking-wider">
          <span>Peer-Reviewed Research &amp; Interactive AI Labs</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-extrabold tracking-tight">
          Selected Work &amp; Research Labs
        </h1>
        <p className={`text-sm sm:text-base leading-relaxed break-words ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          Published research in low-resource African NLP, clean dataset pipelines, and interactive dialect identification across Tigrinya varieties.
        </p>
      </div>

      {/* PRIMARY HERO FEATURE: Tigrinya Dialect Lab Rendered Directly Inline */}
      <div className={`p-4 sm:p-8 rounded-2xl border backdrop-blur-xl shadow-2xl space-y-6 min-w-0 overflow-hidden ${
        isDark ? 'border-slate-800 bg-slate-900/80 text-white' : 'border-slate-300 bg-white text-slate-900'
      }`}>
        <div className="pb-4 border-b border-inherit min-w-0">
          <div className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400 mb-2 uppercase tracking-wider break-words">
            Primary Research Lab · OpenReview kiG8qiUFm2u · 92.98% Char-CNN accuracy
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold break-words">
            Tigrinya Dialect Lab (TDI Benchmark)
          </h2>
          <p className={`text-xs sm:text-sm mt-1.5 leading-relaxed break-words ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            Classifies Tigrinya text into one of three varieties: Variety Z (Standard Tigrinya), Variety L (Enderta/Mekelle) or Variety D (Rayya). Varieties are defined by linguistic markers, mainly the ዝ- / ል- / ድ- prefixes, not by where speakers live. Paste a Ge&apos;ez sentence, or open the Sample Corpus tab to browse verified examples and score your own file.
          </p>
        </div>

        {/* Embedded Tigrinya Dialect Lab Main View */}
        <TigrinyaDialectLab initialText={labInitialText} />
      </div>

      {/* SECONDARY RESEARCH PORTALS & LABS (Switchable below) */}
      <div className={`p-4 sm:p-8 rounded-2xl border backdrop-blur-xl shadow-2xl space-y-6 ${
        isDark ? 'border-slate-800 bg-slate-900/80 text-white' : 'border-slate-300 bg-white text-slate-900'
      }`}>
        <div className="pb-4 border-b border-inherit">
          <div>
            <h3 className="text-xl font-bold font-serif">Additional Research Portals</h3>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Explore the Ge&apos;ez Fidel matrix, model benchmarks and the Sample Corpus.
            </p>
          </div>

        </div>

        {activeSecondaryModule === 'nlp' && (
          <div className={`p-4 sm:p-8 rounded-2xl border backdrop-blur-xl shadow-xl ${
            isDark ? 'border-slate-800 bg-slate-900/80 text-white' : 'border-slate-300 bg-white text-slate-900'
          }`}>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-inherit">
              <h3 className="font-serif text-xl font-bold">Benchmarks &amp; Ge&apos;ez Fidel Explorer</h3>
              <button
                onClick={() => setActiveSecondaryModule('none')}
                className={`px-3 py-1 rounded-lg text-xs font-mono border cursor-pointer ${isDark ? 'border-slate-600 bg-slate-800 text-slate-100' : 'border-slate-400 bg-white text-slate-900 hover:bg-slate-100'}`}
              >
                Close Portal ✕
              </button>
            </div>
            <TigrinyaNlpExplorer />
          </div>
        )}

        {activeSecondaryModule === 'data-portal' && (
          <div className={`p-4 sm:p-8 rounded-2xl border backdrop-blur-xl shadow-xl ${
            isDark ? 'border-slate-800 bg-slate-900/80 text-white' : 'border-slate-300 bg-white text-slate-900'
          }`}>
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-inherit">
              <h3 className="font-serif text-xl font-bold">Sample Corpus (52 Verified Texts)</h3>
              <button
                onClick={() => setActiveSecondaryModule('none')}
                className={`px-3 py-1 rounded-lg text-xs font-mono border cursor-pointer ${isDark ? 'border-slate-600 bg-slate-800 text-slate-100' : 'border-slate-400 bg-white text-slate-900 hover:bg-slate-100'}`}
              >
                Close Portal ✕
              </button>
            </div>
            <ResearchDataPortal onSendToDialectLab={handleSendToDialectLab} />
          </div>
        )}

        {activeSecondaryModule === 'none' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div 
              onClick={() => setActiveSecondaryModule('nlp')}
              className={`row-hover p-5 rounded-2xl border transition cursor-pointer group ${
                isDark ? 'border-slate-800 bg-slate-900/60 hover:border-rose-500/50' : 'border-slate-300 bg-white hover:border-rose-600 shadow-md'
              }`}
            >
              <h4 className="font-serif font-bold text-base group-hover:text-rose-400 transition-colors">
                Benchmarks &amp; Ge&apos;ez Fidel
                <span aria-hidden="true" className="row-arrow ml-1.5 text-rose-600 dark:text-rose-400">&rarr;</span>
              </h4>
              <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Explore character consonant &amp; vowel matrix and model accuracy scores.</p>
            </div>
            <div 
              onClick={() => setActiveSecondaryModule('data-portal')}
              className={`row-hover p-5 rounded-2xl border transition cursor-pointer group ${
                isDark ? 'border-slate-800 bg-slate-900/60 hover:border-rose-500/50' : 'border-slate-300 bg-white hover:border-rose-600 shadow-md'
              }`}
            >
              <h4 className="font-serif font-bold text-base group-hover:text-rose-400 transition-colors">
                Sample Corpus
                <span aria-hidden="true" className="row-arrow ml-1.5 text-rose-600 dark:text-rose-400">&rarr;</span>
              </h4>
              <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Browse the 52 verified parallel texts in all three varieties, send any text to the Lab, or export the data.</p>
            </div>
          </div>
        )}
      </div>

    </div>
  );
};

import { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_TERMS,
  type GlossaryCategory,
} from '../data/glossaryTerms';

interface GlossaryModalProps {
  initialQuery?: string;
  onClose: () => void;
}

export function GlossaryModal({ initialQuery = '', onClose }: GlossaryModalProps) {
  const [search, setSearch] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<'All' | GlossaryCategory>('All');

  const filteredTerms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        (item.alsoCalled && item.alsoCalled.toLowerCase().includes(q)) ||
        item.plainMeaning.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    }).sort((a, b) => a.term.localeCompare(b.term));
  }, [search, activeCategory]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-blue-700">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="text-xs font-mono font-semibold uppercase tracking-wider">
                Plain-English Guide
              </span>
            </div>
            <h2 id="glossary-modal-title" className="text-lg font-bold text-slate-900">
              Index of Terms (Glossary)
            </h2>
            <p className="text-xs text-slate-600">
              Simple explanations for every research, metric, and privacy term used in Kendake.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Index of Terms"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Category Controls */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search any term or phrase (e.g., non-probability, mean, Cronbach, POPIA, directional)..."
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {(['All', ...GLOSSARY_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'All' ? `All Terms (${GLOSSARY_TERMS.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {!search.trim() && activeCategory === 'All' && (
            <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-1.5 text-xs">
              <p className="font-semibold text-slate-900">
                Quick Example: Translating Research Notes into Plain English
              </p>
              <p className="text-slate-600">
                <span className="font-medium text-slate-800">Technical phrasing:</span>{' '}
                “Non-probability corporate convenience sample; findings indicate directional patterns among engaged stakeholders rather than universal market prevalence.”
              </p>
              <p className="text-slate-800">
                <span className="font-semibold text-blue-800">Plain meaning:</span>{' '}
                “We surveyed a selected group of business contacts we invited—not the entire market. Use the results as helpful signals from the people we reached, rather than assuming every company everywhere feels the same way.”
              </p>
            </div>
          )}

          {filteredTerms.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                No matching terms found for “{search}”.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveCategory('All');
                }}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Show all {GLOSSARY_TERMS.length} terms
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTerms.map((item) => (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-mono text-blue-700 font-medium">
                      {item.category}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900">{item.term}</h3>
                    {item.alsoCalled && (
                      <p className="text-[11px] text-slate-500">
                        Also called: {item.alsoCalled}
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{item.plainMeaning}</p>
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2.5 leading-relaxed">
                    <strong className="text-slate-800">Example:</strong> {item.example}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4 text-xs text-slate-500 shrink-0">
          <span className="tabular-nums">
            Showing {filteredTerms.length} of {GLOSSARY_TERMS.length} terms
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

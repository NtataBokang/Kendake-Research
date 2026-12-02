import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { TERRITORY_OPTIONS } from '../data/privacyRegimes';
import { STUDY_TEMPLATE_LIBRARY, type StudyTemplateMeta } from '../data/studyTemplates';
import { SUPPORTED_LANGUAGES } from '../data/translations';
import { RESEARCH_TRADITIONS } from '../utils/researchStats';
import type { PrivacyRegime, ResearchTradition, StudyLanguage } from '../types/research';
import type { GeneratedStudyBlueprint } from './StudyGeneratorModal';

interface NewStudyModalProps {
  workspaceName: string;
  defaultRegime: PrivacyRegime;
  onClose: () => void;
  onCreateFromTemplate: (params: {
    templateId: StudyTemplateMeta['id'];
    title: string;
    clientName: string;
    goal: string;
    decisionContext: string;
    researchQuestions: string[];
    privacyRegime: PrivacyRegime;
    startDate: string;
    endDate: string;
    language: StudyLanguage;
    researchTradition: ResearchTradition;
    integrationPurpose: string;
    pilotMode: boolean;
  }) => Promise<void>;
  onCreateFromAi: (
    meta: {
      title: string;
      clientName: string;
      decisionContext: string;
      privacyRegime: PrivacyRegime;
      startDate: string;
      endDate: string;
      language: StudyLanguage;
      researchTradition: ResearchTradition;
      integrationPurpose: string;
      pilotMode: boolean;
    },
    blueprint: GeneratedStudyBlueprint
  ) => Promise<void>;
}

export function NewStudyModal({
  workspaceName,
  defaultRegime,
  onClose,
  onCreateFromTemplate,
  onCreateFromAi,
}: NewStudyModalProps) {
  const [mode, setMode] = useState<'template' | 'ai'>('template');
  const [selectedTemplate, setSelectedTemplate] =
    useState<StudyTemplateMeta['id']>('brand_awareness');

  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState(workspaceName);
  const [goal, setGoal] = useState('');
  const [decisionContext, setDecisionContext] = useState('');
  const [rqsText, setRqsText] = useState('');
  const [privacyRegime, setPrivacyRegime] = useState<PrivacyRegime>(defaultRegime);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() =>
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [language, setLanguage] = useState<StudyLanguage>('en');
  const [researchTradition, setResearchTradition] =
    useState<ResearchTradition>('mixed_convergent');
  const [integrationPurpose, setIntegrationPurpose] = useState('');
  const [pilotMode, setPilotMode] = useState(false);

  // AI mode extra fields
  const [targetPopulation, setTargetPopulation] = useState(
    'Corporate brand, marketing, and executive buyers (50+ employees)'
  );
  const [timelineBudget, setTimelineBudget] = useState('3 weeks · Digital corporate outreach');
  const [balance, setBalance] = useState<'equal' | 'qual-heavy' | 'quant-heavy'>('equal');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (startDate && endDate && endDate < startDate) {
      setError('End date must be on or after the start date.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'template') {
        const parsedRqs = rqsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        await onCreateFromTemplate({
          templateId: selectedTemplate,
          title: title.trim(),
          clientName: clientName.trim() || workspaceName,
          goal: goal.trim(),
          decisionContext: decisionContext.trim(),
          researchQuestions: parsedRqs,
          privacyRegime,
          startDate,
          endDate,
          language,
          researchTradition,
          integrationPurpose: integrationPurpose.trim(),
          pilotMode,
        });
      } else {
        if (goal.trim().length < 8) {
          setError('Please enter a research goal (at least 8 characters) for AI study design.');
          setLoading(false);
          return;
        }
        const res = await fetch('/api/gemini/design-study', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || 'Corporate Brand & Creative Study',
            clientName: clientName.trim() || workspaceName,
            goal: goal.trim(),
            decisionContext: decisionContext.trim(),
            targetPopulation: targetPopulation.trim(),
            timelineBudget: timelineBudget.trim(),
            balance,
            privacyRegime,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to generate study.');
        }
        await onCreateFromAi(
          {
            title: title.trim() || 'Corporate Brand & Creative Study',
            clientName: clientName.trim() || workspaceName,
            decisionContext: decisionContext.trim() || 'Inform brand and creative strategy.',
            privacyRegime,
            startDate,
            endDate,
            language,
            researchTradition,
            integrationPurpose: integrationPurpose.trim(),
            pilotMode,
          },
          data as GeneratedStudyBlueprint
        );
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create study.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">New Study</h2>
            <p className="text-xs text-slate-500 mt-0.5">{workspaceName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setMode('template')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'template' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Template Library
          </button>
          <button
            type="button"
            onClick={() => setMode('ai')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'ai' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            AI Custom Designer
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {mode === 'template' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Select Research Template
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STUDY_TEMPLATE_LIBRARY.map((tpl) => {
                  const active = selectedTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplate(tpl.id)}
                      className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50/70 border-blue-700'
                          : 'bg-white border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-slate-900">{tpl.name}</span>
                        <span className="text-[11px] font-mono text-slate-500">{tpl.category}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{tpl.summary}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Study Title {mode === 'template' ? '(Optional override)' : ''}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Q1 Brand Positioning Study"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Client / Corporate Target
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Research Objective {mode === 'ai' ? '(Required)' : '(Optional override)'}
            </label>
            <textarea
              rows={2}
              required={mode === 'ai'}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Describe what you want to learn and measure..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          {mode === 'template' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Custom Research Questions (One per line — leave blank to use template defaults)
              </label>
              <textarea
                rows={3}
                value={rqsText}
                onChange={(e) => setRqsText(e.target.value)}
                placeholder="RQ1: How well do enterprise buyers recall our brand message?&#10;RQ2: Which creative proof points reduce procurement friction?"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          )}

          {mode === 'ai' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Population
                </label>
                <input
                  type="text"
                  value={targetPopulation}
                  onChange={(e) => setTargetPopulation(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Timeline & Budget
                </label>
                <input
                  type="text"
                  value={timelineBudget}
                  onChange={(e) => setTimelineBudget(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Method Balance
                </label>
                <select
                  value={balance}
                  onChange={(e) =>
                    setBalance(e.target.value as 'equal' | 'qual-heavy' | 'quant-heavy')
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="equal">Equal (Qual + Quant)</option>
                  <option value="qual-heavy">Qual-Heavy</option>
                  <option value="quant-heavy">Quant-Heavy</option>
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Territory / Privacy
              </label>
              <select
                value={privacyRegime}
                onChange={(e) => setPrivacyRegime(e.target.value as PrivacyRegime)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {TERRITORY_OPTIONS.map((opt) => (
                  <option key={opt.regime} value={opt.regime}>
                    {opt.territoryLabel}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Survey Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as StudyLanguage)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Date (Optional)
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Date (Optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Methodological Tradition
              </label>
              <select
                value={researchTradition}
                onChange={(e) => setResearchTradition(e.target.value as ResearchTradition)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {RESEARCH_TRADITIONS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.family}: {tr.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purposeful Integration Note (Optional)
              </label>
              <input
                type="text"
                value={integrationPurpose}
                onChange={(e) => setIntegrationPurpose(e.target.value)}
                placeholder="How quantitative & qualitative strands inform each other..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={pilotMode}
              onChange={(e) => setPilotMode(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>
              Start in <strong>Pilot Test Mode</strong> (tags initial test submissions as pilot responses before live launch)
            </span>
          </label>

          {error && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading
                ? 'Initializing Study...'
                : mode === 'template'
                  ? 'Create Study from Template'
                  : 'Generate Custom Study'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

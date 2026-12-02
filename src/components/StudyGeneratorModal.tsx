import { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import type { PrivacyRegime } from '../types/research';

export interface GeneratedStudyBlueprint {
  restatedGoal: string;
  researchQuestions: string[];
  mixedMethodsDesign: string;
  samplingPlan: {
    targetPopulation: string;
    quantTargetN: number;
    qualTargetN: number;
    strategy: string;
    caveats: string;
  };
  screeningQuestions: {
    id: string;
    prompt: string;
    options: string[];
    passOptions: string[];
  }[];
  surveyQuestions: {
    id: string;
    prompt: string;
    type: 'likert_5' | 'nps_10' | 'single_choice' | 'multi_select';
    options: string[];
    required: boolean;
    routingNote: string;
    analysisNote: string;
  }[];
  interviewGuide: {
    id: string;
    prompt: string;
    probe: string;
    enableDynamicProbe: boolean;
  }[];
  collectionPlan: {
    sequence: string;
    timeline: string;
    pilotTest: string;
    qualityChecks: string;
  };
  analysisPlan: {
    qualitativeApproach: string;
    quantitativeApproach: string;
    biasChecks: string;
  };
  assumptions: string[];
  missingDataNotes: string[];
}

interface StudyGeneratorModalProps {
  workspaceName: string;
  defaultRegime: PrivacyRegime;
  onClose: () => void;
  onCreateStudy: (
    meta: {
      title: string;
      clientName: string;
      decisionContext: string;
      privacyRegime: PrivacyRegime;
    },
    blueprint: GeneratedStudyBlueprint
  ) => Promise<void>;
}

export function StudyGeneratorModal({
  workspaceName,
  defaultRegime,
  onClose,
  onCreateStudy,
}: StudyGeneratorModalProps) {
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState(workspaceName);
  const [goal, setGoal] = useState('');
  const [decisionContext, setDecisionContext] = useState('');
  const [targetPopulation, setTargetPopulation] = useState(
    'Corporate brand, marketing, and executive buyers (50+ employees)'
  );
  const [timelineBudget, setTimelineBudget] = useState('3 weeks · Digital self-serve corporate outreach');
  const [balance, setBalance] = useState<'equal' | 'qual-heavy' | 'quant-heavy'>('equal');
  const [privacyRegime, setPrivacyRegime] = useState<PrivacyRegime>(defaultRegime);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (goal.trim().length < 8) {
      setError('Please describe the research goal in at least a few words.');
      return;
    }

    setLoading(true);
    try {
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
        throw new Error(data.error || 'Failed to design study.');
      }

      await onCreateStudy(
        {
          title: title.trim() || 'Corporate Brand & Creative Study',
          clientName: clientName.trim() || workspaceName,
          decisionContext: decisionContext.trim() || 'Inform brand positioning and creative strategy.',
          privacyRegime,
        },
        data as GeneratedStudyBlueprint
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Design New Mixed-Methods Study
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Workspace: {workspaceName} · Generates RQs, sampling caveats, survey scales, and interview guide.
            </p>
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Study Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Enterprise Rebrand Credibility Audit"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Corporate Client Name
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
              Research Goal (Required)
            </label>
            <textarea
              rows={3}
              required
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Understand why corporate procurement teams hesitate during brand pitches and quantify which creative proof points drive shortlist conversion."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Decision This Research Will Inform
            </label>
            <input
              type="text"
              value={decisionContext}
              onChange={(e) => setDecisionContext(e.target.value)}
              placeholder="e.g., Q2 visual identity refresh, pitch narrative, and case study format"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Corporate Population
              </label>
              <input
                type="text"
                value={targetPopulation}
                onChange={(e) => setTargetPopulation(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Timeline & Constraints
              </label>
              <input
                type="text"
                value={timelineBudget}
                onChange={(e) => setTimelineBudget(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mixed-Methods Balance
              </label>
              <select
                value={balance}
                onChange={(e) => setBalance(e.target.value as 'equal' | 'qual-heavy' | 'quant-heavy')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-700"
              >
                <option value="equal">Equal (Convergent Qual + Quant)</option>
                <option value="qual-heavy">Qualitative-Heavy (Deep Narrative + Core Scales)</option>
                <option value="quant-heavy">Quantitative-Heavy (Metrics + Open Probes)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Applicable Privacy Regime
              </label>
              <select
                value={privacyRegime}
                onChange={(e) => setPrivacyRegime(e.target.value as PrivacyRegime)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-700"
              >
                <option value="POPIA">POPIA (South Africa)</option>
                <option value="GDPR">GDPR (Europe / UK)</option>
                <option value="CCPA">CCPA / CPRA (California)</option>
                <option value="CUSTOM">Custom Corporate NDA</option>
              </select>
            </div>
          </div>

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
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Designing Study...' : 'Generate Study & Instruments'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

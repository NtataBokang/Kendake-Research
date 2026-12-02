import { useState } from 'react';
import { ArrowRight, BookOpen, Calculator, Compass, Loader2, ShieldCheck, X } from 'lucide-react';
import {
  calculateRecommendedSampleSize,
  RESEARCH_TRADITIONS,
} from '../../utils/researchStats';
import type {
  PrivacyConfig,
  ResearchTradition,
  SamplingPlan,
  Study,
} from '../../types/research';

interface MethodsWizardModalProps {
  study: Study;
  saving?: boolean;
  onApplyMethodology: (patch: {
    researchTradition: ResearchTradition;
    integrationPurpose: string;
    mixedMethodsDesign: string;
    samplingPlan: SamplingPlan;
    collectionPlan: Study['collectionPlan'];
    analysisPlan: Study['analysisPlan'];
    privacyConfig: PrivacyConfig;
  }) => Promise<void>;
  onClose: () => void;
  onOpenGlossary?: (search?: string) => void;
}

export function MethodsWizardModal({
  study,
  saving = false,
  onApplyMethodology,
  onClose,
  onOpenGlossary,
}: MethodsWizardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [tradition, setTradition] = useState<ResearchTradition>(
    study.researchTradition || 'mixed_convergent'
  );
  const [integrationPurpose, setIntegrationPurpose] = useState(
    study.integrationPurpose ||
      'Combine structured benchmark scores with open-ended stakeholder explanations to identify both what changed and why.'
  );

  // Interactive Sampling Advisor inputs
  const [populationSize, setPopulationSize] = useState<number>(500);
  const [confidenceLevel, setConfidenceLevel] = useState<90 | 95 | 99>(95);
  const [marginOfErrorPct, setMarginOfErrorPct] = useState<number>(5);
  const [quantTargetN, setQuantTargetN] = useState<number>(
    study.samplingPlan?.quantTargetN || 60
  );
  const [qualTargetN, setQualTargetN] = useState<number>(
    study.samplingPlan?.qualTargetN || 20
  );
  const [strategy, setStrategy] = useState<string>(
    study.samplingPlan?.strategy || ''
  );
  const [caveats, setCaveats] = useState<string>(
    study.samplingPlan?.caveats || ''
  );

  // POPIA data minimization review
  const [anonymizeResponses, setAnonymizeResponses] = useState(
    study.privacyConfig.anonymizeResponses
  );
  const [collectRole, setCollectRole] = useState(
    study.privacyConfig.collectRespondentRole
  );
  const [collectSize, setCollectSize] = useState(
    study.privacyConfig.collectCompanySize
  );
  const [collectEmail, setCollectEmail] = useState(
    study.privacyConfig.collectOptionalEmail
  );

  const selectedMeta =
    RESEARCH_TRADITIONS.find((t) => t.id === tradition) || RESEARCH_TRADITIONS[0];

  const calc = calculateRecommendedSampleSize(
    populationSize,
    confidenceLevel,
    marginOfErrorPct
  );

  async function handleSave() {
    await onApplyMethodology({
      researchTradition: tradition,
      integrationPurpose: integrationPurpose.trim(),
      mixedMethodsDesign: selectedMeta.defaultDesignStatement,
      samplingPlan: {
        ...study.samplingPlan,
        quantTargetN: Math.max(1, quantTargetN),
        qualTargetN: Math.max(1, qualTargetN),
        strategy: strategy.trim() || calc.strategyHint,
        caveats:
          caveats.trim() ||
          'Treat subgroups with fewer than 30 replies as early clues; separate early discoveries from final proof.',
      },
      collectionPlan: {
        ...study.collectionPlan,
        sequence: selectedMeta.defaultCollectionSequence,
      },
      analysisPlan: {
        ...study.analysisPlan,
        qualitativeApproach:
          selectedMeta.family === 'Qualitative' || selectedMeta.family === 'Mixed Methods'
            ? selectedMeta.defaultAnalysisApproach
            : study.analysisPlan.qualitativeApproach,
        quantitativeApproach:
          selectedMeta.family === 'Quantitative' || selectedMeta.family === 'Mixed Methods'
            ? 'Summary scores (average, middle, spread), question consistency check, and group comparisons.'
            : study.analysisPlan.quantitativeApproach,
      },
      privacyConfig: {
        ...study.privacyConfig,
        anonymizeResponses,
        collectRespondentRole: collectRole,
        collectCompanySize: collectSize,
        collectOptionalEmail: anonymizeResponses ? false : collectEmail,
      },
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="methods-wizard-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-7 space-y-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            <p className="text-xs font-mono text-blue-700">
              Guided Study Design · Step {step} of 4
            </p>
            <h2 id="methods-wizard-title" className="text-lg font-bold text-slate-900">
              Study Design &amp; Response Goal Guide
            </h2>
            <p className="text-xs text-slate-500">{study.title}</p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenGlossary && (
              <button
                type="button"
                onClick={() => onOpenGlossary('')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Index of Terms
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close study design guide"
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Step Navigation */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { n: 1, label: '01. Research Approach' },
              { n: 2, label: '02. Numbers & Stories' },
              { n: 3, label: '03. Reply Goal Calculator' },
              { n: 4, label: '04. Privacy & Data Limits' },
            ] as const
          ).map((item) => (
            <button
              key={item.n}
              type="button"
              onClick={() => setStep(item.n)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                step === item.n
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Compass className="w-4 h-4 text-blue-700 shrink-0" />
              <span>
                Choose the overall style that best fits how you want to collect answers and report findings.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {RESEARCH_TRADITIONS.map((item) => {
                const active = tradition === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTradition(item.id)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                      active
                        ? 'bg-blue-50/70 border-blue-700'
                        : 'bg-white border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono text-blue-700 font-semibold">{item.family}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.shortDesc}</p>
                  </button>
                );
              })}
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <p className="text-xs font-semibold text-slate-900">Quality Tip</p>
              <p className="text-xs text-slate-700 leading-relaxed">{selectedMeta.bestPracticeRule}</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <p className="text-xs font-semibold text-slate-900">
                Chosen Approach: {selectedMeta.label}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {selectedMeta.defaultDesignStatement}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-800">
                How Ratings &amp; Written Feedback Work Together
              </label>
              <p className="text-xs text-slate-500">
                In one or two sentences, describe what you want to learn and how scores and open-ended feedback will connect.
              </p>
              <textarea
                rows={4}
                value={integrationPurpose}
                onChange={(e) => setIntegrationPurpose(e.target.value)}
                placeholder="e.g., Measure overall satisfaction scores first, then read open-ended answers from people who rated 6 or lower to learn why..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 space-y-1">
              <p className="font-semibold">Pick Your Main Questions Upfront</p>
              <p className="leading-relaxed">
                Decide the key questions you want answered before you start collecting replies, rather than hunting through dozens of random comparisons afterward.
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-blue-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    How Many Survey Replies Do You Need?
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQuantTargetN(calc.requiredN);
                    if (!strategy.trim()) setStrategy(calc.strategyHint);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  Apply n = {calc.requiredN}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Total Audience Size (0 = large/unknown)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={populationSize}
                    onChange={(e) => setPopulationSize(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    How Sure (Confidence)
                  </label>
                  <select
                    value={confidenceLevel}
                    onChange={(e) => setConfidenceLevel(Number(e.target.value) as 90 | 95 | 99)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value={90}>90% Sure</option>
                    <option value={95}>95% Sure (Standard)</option>
                    <option value={99}>99% Sure</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Wiggle Room (Margin of Error)
                  </label>
                  <select
                    value={marginOfErrorPct}
                    onChange={(e) => setMarginOfErrorPct(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value={3}>±3%</option>
                    <option value={5}>±5% (Standard)</option>
                    <option value={8}>±8%</option>
                    <option value={10}>±10% (Early Signals)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-slate-700">{calc.strategyHint}</span>
                <span className="font-mono font-bold text-blue-700 tabular-nums shrink-0">
                  Suggested Goal = {calc.requiredN} replies
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Study Survey Reply Goal (n)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={quantTargetN}
                  onChange={(e) => setQuantTargetN(Math.max(1, Number(e.target.value) || 30))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Interview / Open-Feedback Goal (n)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={qualTargetN}
                  onChange={(e) => setQualTargetN(Math.max(1, Number(e.target.value) || 12))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  How You Will Invite People (Sampling Strategy)
                </label>
                <input
                  type="text"
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Important Things to Keep in Mind (Caveats)
                </label>
                <input
                  type="text"
                  value={caveats}
                  onChange={(e) => setCaveats(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                <strong>Keep Only What You Need (POPIA Review):</strong> Only ask for personal details you genuinely need to answer your study questions.
              </span>
            </div>

            <div className="space-y-3">
              <label className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={anonymizeResponses}
                  onChange={(e) => {
                    setAnonymizeResponses(e.target.checked);
                    if (e.target.checked) setCollectEmail(false);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-900 block">
                    Use anonymous KR- ID codes (Recommended)
                  </span>
                  <span className="text-slate-600">
                    Turns off email collection so respondents stay anonymous behind a random code.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={collectRole}
                  onChange={(e) => setCollectRole(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-900 block">
                    Ask for job role
                  </span>
                  <span className="text-slate-600">
                    Turn on only if you need to compare answers by role (e.g., Executive vs. Procurement).
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={collectSize}
                  onChange={(e) => setCollectSize(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-900 block">
                    Ask for company size
                  </span>
                  <span className="text-slate-600">
                    Turn on only if you need to compare smaller vs. larger companies.
                  </span>
                </div>
              </label>

              {!anonymizeResponses && (
                <label className="flex items-start gap-3 p-3.5 border border-amber-200 bg-amber-50/50 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={collectEmail}
                    onChange={(e) => setCollectEmail(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <div className="text-xs">
                    <span className="font-semibold text-slate-900 block">
                      Allow optional follow-up email
                    </span>
                    <span className="text-slate-600">
                      Adds extra privacy responsibility—only enable if you plan to invite people to follow-up interviews.
                    </span>
                  </div>
                </label>
              )}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((step - 1) as 1 | 2 | 3 | 4) : onClose())}
            className="px-4 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
          >
            {step > 1 ? 'Previous Step' : 'Cancel'}
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((step + 1) as 1 | 2 | 3 | 4)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Next Step
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Design to Study
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

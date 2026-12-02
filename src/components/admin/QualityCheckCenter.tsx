import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  calculateRecommendedSampleSize,
  computeCronbachAlpha,
  RESEARCH_TRADITIONS,
} from '../../utils/researchStats';
import { auditSurveyInstrument } from '../../utils/surveyLinter';
import type { Study, Submission } from '../../types/research';

interface QualityCheckCenterProps {
  study: Study;
  submissions: Submission[];
  saving?: boolean;
  onTogglePilotMode: (nextPilot: boolean) => Promise<void>;
  onOpenQuestions: () => void;
  onOpenMethodsWizard: () => void;
  onOpenGlossary?: (search?: string) => void;
}

export function QualityCheckCenter({
  study,
  submissions,
  saving = false,
  onTogglePilotMode,
  onOpenQuestions,
  onOpenMethodsWizard,
  onOpenGlossary,
}: QualityCheckCenterProps) {
  const numericItems = useMemo(
    () => study.surveyQuestions.filter((q) => q.type === 'likert_5' || q.type === 'nps_10'),
    [study.surveyQuestions]
  );
  const [selectedScaleIds, setSelectedScaleIds] = useState<string[]>(() =>
    numericItems.filter((q) => q.type === 'likert_5').map((q) => q.id)
  );
  const [popSize, setPopSize] = useState(500);
  const [conf, setConf] = useState<90 | 95 | 99>(95);
  const [moe, setMoe] = useState(5);

  const liveSubs = useMemo(() => submissions.filter((s) => !s.isPilot), [submissions]);
  const pilotSubs = useMemo(() => submissions.filter((s) => Boolean(s.isPilot)), [submissions]);
  const screenedLive = useMemo(() => liveSubs.filter((s) => s.screenedIn), [liveSubs]);

  const audit = useMemo(() => auditSurveyInstrument(study), [study]);

  const activeScaleIds = useMemo(() => {
    const valid = selectedScaleIds.filter((id) => numericItems.some((q) => q.id === id));
    if (valid.length >= 2) return valid;
    return numericItems.map((q) => q.id);
  }, [selectedScaleIds, numericItems]);

  const cronbach = useMemo(
    () => computeCronbachAlpha(study.surveyQuestions, liveSubs, activeScaleIds),
    [study.surveyQuestions, liveSubs, activeScaleIds]
  );

  const sampleCalc = calculateRecommendedSampleSize(popSize, conf, moe);
  const traditionMeta = RESEARCH_TRADITIONS.find((t) => t.id === study.researchTradition);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Quality Check Center</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Automated checks for question consistency, response count, clear wording, test-run mode, and privacy.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary('')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Index of Terms
            </button>
          )}
          <button
            type="button"
            onClick={onOpenMethodsWizard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700" />
            Study Design Guide
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onTogglePilotMode(!study.pilotMode)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
              study.pilotMode
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            {study.pilotMode ? 'Test Run Active (Switch to Live)' : 'Start Test Run (Pilot Mode)'}
          </button>
        </div>
      </div>

      {/* 4-Pillar Status Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Question Consistency (α)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {cronbach.alpha !== null ? cronbach.alpha.toFixed(2) : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {cronbach.rating === 'acceptable'
              ? 'Strong consistency (≥ 0.70)'
              : cronbach.rating === 'questionable'
                ? 'Early / moderate (0.60–0.69)'
                : cronbach.rating === 'poor'
                  ? 'Low consistency (< 0.60)'
                  : 'Needs ≥ 2 rating items & 3 replies'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Live Replies vs. Goal</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {screenedLive.length} / {study.samplingPlan.quantTargetN}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {pilotSubs.length} test · {screenedLive.length < 30 ? 'Small group (under 30)' : '30+ replies met'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Question Clarity Check</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {audit.wordingIssuesCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {audit.wordingIssuesCount === 0
              ? 'All questions look clear'
              : 'Question(s) to review'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Privacy Readiness</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {audit.ethicsScoreLabel}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {study.privacyConfig.regime} · {study.privacyConfig.anonymizeResponses ? 'Anonymous IDs' : 'Identifiable'}
          </p>
        </div>
      </div>

      {study.pilotMode && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <span>
            <strong>Test Run (Pilot Mode) Active:</strong> Replies sent right now are marked as test runs so you can check question flow and wording without mixing them into live results.
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => onTogglePilotMode(false)}
            className="px-3 py-1.5 font-semibold bg-white border border-amber-300 rounded-lg hover:bg-amber-100 whitespace-nowrap cursor-pointer"
          >
            End Test Run &amp; Go Live
          </button>
        </div>
      )}

      {traditionMeta && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-mono text-blue-700">
              Chosen Study Style · {traditionMeta.family}
            </p>
            <h3 className="text-sm font-semibold text-slate-900">{traditionMeta.label}</h3>
            <p className="text-xs text-slate-600">{study.integrationPurpose || traditionMeta.bestPracticeRule}</p>
          </div>
          <button
            type="button"
            onClick={onOpenMethodsWizard}
            className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Change Style
          </button>
        </div>
      )}

      {/* Cronbach's Alpha Psychometric Validation */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              01. Question Consistency Check (Cronbach’s Alpha)
            </h3>
            <p className="text-xs text-slate-500">
              Checks whether rating questions about the same topic get consistent answers (aim for 0.70 or higher).
            </p>
          </div>
          {cronbach.applicable && cronbach.alpha !== null && (
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                cronbach.rating === 'acceptable'
                  ? 'text-emerald-700'
                  : cronbach.rating === 'questionable'
                    ? 'text-amber-700'
                    : 'text-red-700'
              }`}
            >
              α = {cronbach.alpha.toFixed(3)} · n = {cronbach.completeCases}
            </span>
          )}
        </div>

        {numericItems.length >= 2 && (
          <div className="flex flex-wrap gap-2">
            {numericItems.map((item, idx) => {
              const checked = activeScaleIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedScaleIds((prev) =>
                        prev.includes(item.id)
                          ? prev.filter((x) => x !== item.id)
                          : [...prev, item.id]
                      )
                    }
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                  />
                  <span className="truncate max-w-[220px]">
                    Item {idx + 1}: {item.prompt}
                  </span>
                </label>
              );
            })}
          </div>
        )}

        <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          {cronbach.applicable ? cronbach.interpretation : cronbach.reason}
        </p>

        {cronbach.items.length > 0 && (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Rating Question</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Average</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Variance</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Match Score</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Consistency if Removed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cronbach.items.map((row) => (
                  <tr key={row.questionId}>
                    <td className="py-2.5 px-3 text-slate-900 max-w-md">{row.prompt}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.mean.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{row.variance.toFixed(2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.itemTotalCorrelation !== null ? row.itemTotalCorrelation.toFixed(3) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {row.alphaIfDeleted !== null ? row.alphaIfDeleted.toFixed(3) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Question Wording & POPIA Completeness Audit */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              02. Question Clarity &amp; Privacy Checks
            </h3>
            <p className="text-xs text-slate-500">
              Spots two-in-one questions, leading wording, missing middle ratings, and extra personal data fields you may not need.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenQuestions}
            className="px-3.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap cursor-pointer"
          >
            Edit Questions
          </button>
        </div>

        {audit.findings.length === 0 ? (
          <div className="flex items-center gap-2.5 p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              Every survey question looks clear and unbiased, and your privacy settings follow POPIA best practice.
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {audit.findings.map((f) => (
              <div
                key={f.id}
                className={`p-3.5 rounded-lg border text-xs space-y-1 ${
                  f.severity === 'error'
                    ? 'bg-red-50 border-red-200 text-red-950'
                    : f.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {f.targetType === 'ethics' ? (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{f.rule}</span>
                </div>
                <p>{f.message}</p>
                <p className="text-slate-600">Recommendation: {f.suggestion}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sampling Adequacy Calculator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">
              03. How Many Replies Do You Need?
            </h3>
          </div>
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary('Margin of Error')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              What does margin of error mean? →
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Total Audience Size (0 = large/unknown)
            </label>
            <input
              type="number"
              min={0}
              value={popSize}
              onChange={(e) => setPopSize(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">How Sure (Confidence)</label>
            <select
              value={conf}
              onChange={(e) => setConf(Number(e.target.value) as 90 | 95 | 99)}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value={90}>90%</option>
              <option value={95}>95% (Standard)</option>
              <option value={99}>99%</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Wiggle Room (Margin of Error)</label>
            <select
              value={moe}
              onChange={(e) => setMoe(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value={3}>±3% (Very precise)</option>
              <option value={5}>±5% (Standard)</option>
              <option value={10}>±10% (Early signals)</option>
            </select>
          </div>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-slate-700">{sampleCalc.strategyHint}</span>
          <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
            Suggested Goal: {sampleCalc.requiredN} replies (Live now: {screenedLive.length})
          </span>
        </div>
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Filter, GitMerge, Scale } from 'lucide-react';
import { runHypothesisTest } from '../../utils/researchStats';
import type { QuantSummary } from '../../utils/quantStats';
import type { AnalysisReport, Study, Submission } from '../../types/research';

interface JointDisplayPanelProps {
  study: Study;
  submissions: Submission[];
  quant: QuantSummary;
  latestReport: AnalysisReport | null;
  onOpenGlossary?: (search?: string) => void;
}

function parseNumericScore(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const match = val.match(/^(\d+(?:\.\d+)?)/);
    if (match) return Number(match[1]);
  }
  return null;
}

export function JointDisplayPanel({
  study,
  submissions,
  quant,
  latestReport,
  onOpenGlossary,
}: JointDisplayPanelProps) {
  const screened = useMemo(() => submissions.filter((s) => s.screenedIn), [submissions]);

  // Guided Hypothesis Test state
  const testableQuestions = useMemo(
    () =>
      study.surveyQuestions.filter(
        (q) => q.type === 'likert_5' || q.type === 'nps_10' || q.type === 'single_choice'
      ),
    [study.surveyQuestions]
  );

  const singleChoiceQuestions = useMemo(
    () => study.surveyQuestions.filter((q) => q.type === 'single_choice'),
    [study.surveyQuestions]
  );

  const [outcomeQuestionId, setOutcomeQuestionId] = useState<string>(
    () => testableQuestions[0]?.id || ''
  );
  const [groupByKey, setGroupByKey] = useState<string>('__companySize__');

  // Explanatory Sequential Follow-Up Selector state
  const numericQuestions = useMemo(
    () => study.surveyQuestions.filter((q) => q.type === 'likert_5' || q.type === 'nps_10'),
    [study.surveyQuestions]
  );
  const [followUpQuestionId, setFollowUpQuestionId] = useState<string>(
    () => numericQuestions.find((q) => q.type === 'nps_10')?.id || numericQuestions[0]?.id || ''
  );
  const [thresholdMode, setThresholdMode] = useState<'low' | 'high'>('low');

  const activeOutcomeId = testableQuestions.some((q) => q.id === outcomeQuestionId)
    ? outcomeQuestionId
    : testableQuestions[0]?.id || '';

  const hypothesisResult = useMemo(() => {
    if (!activeOutcomeId) return null;
    return runHypothesisTest(study.surveyQuestions, screened, activeOutcomeId, groupByKey);
  }, [study.surveyQuestions, screened, activeOutcomeId, groupByKey]);

  const activeFollowUpQ =
    numericQuestions.find((q) => q.id === followUpQuestionId) || numericQuestions[0] || null;

  const followUpRespondents = useMemo(() => {
    if (!activeFollowUpQ) return [];
    const cutoff = activeFollowUpQ.type === 'nps_10' ? (thresholdMode === 'low' ? 6 : 9) : thresholdMode === 'low' ? 2 : 4;
    return screened
      .map((s) => {
        const score = parseNumericScore(s.quantAnswers?.[activeFollowUpQ.id]);
        if (score === null) return null;
        const match = thresholdMode === 'low' ? score <= cutoff : score >= cutoff;
        if (!match) return null;
        const firstQuote =
          s.qualResponses.find((qr) => qr.answer.trim())?.answer.trim() ||
          s.audioTranscripts?.[0]?.transcript.trim() ||
          'No open-ended response captured.';
        return {
          id: s.id,
          token: s.participantToken,
          role: s.respondentMeta?.role || 'Unspecified',
          companySize: s.respondentMeta?.companySize || 'Unspecified',
          score,
          codes: s.assignedCodes,
          quote: firstQuote,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [screened, activeFollowUpQ, thresholdMode]);

  // Build Joint Display Matrix aligning Quant Items with Qual Themes/Codes
  const jointDisplayRows = useMemo(() => {
    const manualGroups = study.thematicGroups || [];
    const reportThemes = latestReport?.themes || [];

    return quant.questionStats
      .filter((qs) => qs.type !== 'open_text')
      .map((qs, idx) => {
        const matchedManual = manualGroups[idx % Math.max(1, manualGroups.length)];
        const matchedReportTheme = reportThemes[idx % Math.max(1, reportThemes.length)];

        const qualLabel =
          matchedReportTheme?.theme ||
          matchedManual?.name ||
          (latestReport?.codebook?.[0]?.code
            ? `Topic: ${latestReport.codebook[0].code}`
            : 'Waiting for Theme Analysis');

        const qualSummary =
          matchedReportTheme?.summary ||
          matchedManual?.definition ||
          'Click Generate Summary Report or group topic tags in Themes, Notes & Evidence to connect themes with this question.';

        const sampleQuote =
          latestReport?.codebook?.[idx % Math.max(1, latestReport.codebook.length)]
            ?.exampleQuotes?.[0] || null;

        let metricText = 'No answers yet';
        let alignmentStatus = 'Waiting for Replies';
        if (qs.answeredCount > 0) {
          if (qs.mean !== undefined) {
            metricText = `Avg ${qs.mean.toFixed(2)} · Middle ${qs.median ?? '—'} · Spread ${qs.stdDev?.toFixed(2) ?? '—'}${
              qs.npsScore !== undefined ? ` · NPS ${qs.npsScore}` : ''
            }`;
            if (qs.npsScore !== undefined) {
              alignmentStatus = qs.npsScore >= 30 ? 'Strong Positive Match' : qs.npsScore < 0 ? 'Warning Signal' : 'Mixed / Review';
            } else {
              alignmentStatus = qs.mean >= 3.8 ? 'Strong Positive Match' : qs.mean <= 2.8 ? 'Needs Attention' : 'Room to Improve';
            }
          } else if (qs.distribution.length > 0) {
            const top = qs.distribution[0];
            metricText = `Top: "${top.label}" (${top.pct}%, n=${qs.answeredCount})`;
            alignmentStatus = matchedReportTheme || matchedManual ? 'Confirmed Across Sources' : 'Numbers Only';
          }
        }

        return {
          questionId: qs.questionId,
          prompt: qs.prompt,
          metricText,
          qualLabel,
          qualSummary,
          sampleQuote,
          alignmentStatus,
        };
      });
  }, [quant.questionStats, study.thematicGroups, latestReport]);

  return (
    <div className="space-y-8">
      {/* 1. Mixed-Methods Joint Display Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <GitMerge className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                01. Numbers &amp; Feedback Side-by-Side
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                How ratings and real comments fit together: {study.integrationPurpose || study.mixedMethodsDesign}
              </p>
            </div>
          </div>
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary('Side-by-Side')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Index of Terms
            </button>
          )}
        </div>

        {jointDisplayRows.length === 0 ? (
          <p className="text-xs text-slate-600">
            Add rating or multiple-choice questions to match numbers against feedback themes here.
          </p>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Survey Question &amp; Score</th>
                  <th className="py-3 px-4 font-semibold">Matching Feedback Theme &amp; Quote</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Overall Takeaway</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jointDisplayRows.map((row) => (
                  <tr key={row.questionId} className="align-top">
                    <td className="py-3 px-4 max-w-xs space-y-1">
                      <p className="font-semibold text-slate-900">{row.prompt}</p>
                      <p className="font-mono text-slate-600 tabular-nums">{row.metricText}</p>
                    </td>
                    <td className="py-3 px-4 max-w-md space-y-1">
                      <p className="font-semibold text-blue-800">{row.qualLabel}</p>
                      <p className="text-slate-700 leading-relaxed">{row.qualSummary}</p>
                      {row.sampleQuote && (
                        <p className="text-slate-600 italic">
                          “{row.sampleQuote.quote}”{' '}
                          <span className="font-mono not-italic text-slate-500">
                            ({row.sampleQuote.participantToken})
                          </span>
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                      {row.alignmentStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Explanatory Sequential Follow-Up Selector */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <Filter className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                02. See Why Low or High Scorers Gave Their Ratings
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Filter to people who gave low or high scores on a rating question and read what they wrote in their own words.
              </p>
            </div>
          </div>

          {numericQuestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={activeFollowUpQ?.id || ''}
                onChange={(e) => setFollowUpQuestionId(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg max-w-xs"
              >
                {numericQuestions.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.prompt.slice(0, 48)}
                  </option>
                ))}
              </select>
              <select
                value={thresholdMode}
                onChange={(e) => setThresholdMode(e.target.value as 'low' | 'high')}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="low">
                  {activeFollowUpQ?.type === 'nps_10' ? 'Unhappy / Low (0–6)' : 'Low Ratings (1–2)'}
                </option>
                <option value="high">
                  {activeFollowUpQ?.type === 'nps_10' ? 'Fans / High (9–10)' : 'High Ratings (4–5)'}
                </option>
              </select>
            </div>
          )}
        </div>

        {followUpRespondents.length === 0 ? (
          <p className="text-xs text-slate-600">
            No qualified respondents match this score filter yet.
          </p>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Respondent ID</th>
                  <th className="py-2.5 px-4 font-semibold">Group</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Score</th>
                  <th className="py-2.5 px-4 font-semibold">What They Explained</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {followUpRespondents.map((resp) => (
                  <tr key={resp.id} className="align-top">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {resp.token}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                      {resp.role} · {resp.companySize}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-blue-700">
                      {resp.score}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 max-w-lg leading-relaxed">
                      “{resp.quote}”
                      {resp.codes.length > 0 && (
                        <span className="block font-mono text-[11px] text-slate-500 mt-0.5">
                          Codes: {resp.codes.join(', ')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. Guided Inferential Hypothesis Test Builder */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <Scale className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                03. Compare Groups (Is the Difference Real?)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Checks whether score differences between company sizes or roles are likely real, and automatically switches to small-group checks when needed.
              </p>
            </div>
          </div>

          {testableQuestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={activeOutcomeId}
                onChange={(e) => setOutcomeQuestionId(e.target.value)}
                aria-label="Outcome survey question"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg max-w-xs"
              >
                {testableQuestions.map((q) => (
                  <option key={q.id} value={q.id}>
                    Question: {q.prompt.slice(0, 44)}
                  </option>
                ))}
              </select>

              <select
                value={groupByKey}
                onChange={(e) => setGroupByKey(e.target.value)}
                aria-label="Grouping variable"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="__companySize__">Compare by: Company Size</option>
                <option value="__role__">Compare by: Job Role</option>
                {singleChoiceQuestions
                  .filter((q) => q.id !== activeOutcomeId)
                  .map((q) => (
                    <option key={q.id} value={q.id}>
                      Compare by: {q.prompt.slice(0, 32)}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>

        {!hypothesisResult ? (
          <p className="text-xs text-slate-600">
            Add rating or single-choice questions to compare differences between groups.
          </p>
        ) : (
          <div className="space-y-4">
            {hypothesisResult.warnings.length > 0 && (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {hypothesisResult.warnings.map((w, i) => (
                    <p key={i}>{w}</p>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <p className="text-xs font-mono text-slate-500">
                  {hypothesisResult.recommendNonParametric ? 'Standard Check (Reference)' : 'Standard Group Check'}
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {hypothesisResult.parametricName}
                </p>
                <p className="text-base font-mono font-bold tabular-nums text-slate-900">
                  {hypothesisResult.parametricStatistic}{' '}
                  {hypothesisResult.parametricPValue !== null
                    ? `· p = ${hypothesisResult.parametricPValue.toFixed(4)}`
                    : ''}
                </p>
              </div>

              {hypothesisResult.nonParametricName && (
                <div
                  className={`p-4 border rounded-xl space-y-1 ${
                    hypothesisResult.recommendNonParametric
                      ? 'bg-blue-50/70 border-blue-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <p className="text-xs font-mono text-blue-800">
                    {hypothesisResult.recommendNonParametric
                      ? 'Recommended Small-Group Check'
                      : 'Small-Group Backup Check'}
                  </p>
                  <p className="text-sm font-semibold text-slate-900">
                    {hypothesisResult.nonParametricName}
                  </p>
                  <p className="text-base font-mono font-bold tabular-nums text-blue-900">
                    {hypothesisResult.nonParametricStatistic}{' '}
                    {hypothesisResult.nonParametricPValue !== null &&
                    hypothesisResult.nonParametricPValue !== undefined
                      ? `· p = ${hypothesisResult.nonParametricPValue.toFixed(4)}`
                      : ''}
                  </p>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-800 font-medium">{hypothesisResult.conclusion}</p>

            {hypothesisResult.groups.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Group</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Replies (n)</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Average</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Middle</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Spread</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hypothesisResult.groups.map((g) => (
                      <tr key={g.group}>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{g.group}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{g.n}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{g.mean.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{g.median.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{g.sd.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {hypothesisResult.contingencyRows && hypothesisResult.contingencyCols && (
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Group</th>
                      {hypothesisResult.contingencyCols.map((col) => (
                        <th key={col} className="py-2.5 px-4 font-semibold text-right">
                          {col}
                        </th>
                      ))}
                      <th className="py-2.5 px-4 font-semibold text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {hypothesisResult.contingencyRows.map((r) => (
                      <tr key={r.group}>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{r.group}</td>
                        {hypothesisResult.contingencyCols!.map((col) => (
                          <td key={col} className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {r.counts[col] ?? 0}
                          </td>
                        ))}
                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                          {r.total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                Tip: Treat small-group differences as early clues unless you set out to test that comparison from the start.
              </span>
              {onOpenGlossary && (
                <button
                  type="button"
                  onClick={() => onOpenGlossary('p-value')}
                  className="text-blue-700 hover:underline font-medium text-left cursor-pointer shrink-0"
                >
                  What do p-values &amp; small-group checks mean? →
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

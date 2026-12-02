import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  Download,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { computeQuantSummary, suppressSmallSubgroups } from '../../utils/quantStats';
import { exportAnalysisMarkdown, exportSubmissionsToCsv } from '../../utils/csvImport';
import { exportExecutivePdf } from '../../utils/pdfExport';
import type {
  AnalysisReport,
  CaseArtifact,
  ResearcherJournalEntry,
  SentimentLabel,
  Study,
  Submission,
  ThematicGroup,
} from '../../types/research';
import { DataSummaryCharts } from './DataSummaryCharts';
import { JointDisplayPanel } from './JointDisplayPanel';
import { PdfReportModal, type ExecutiveReportPayload } from './PdfReportModal';
import { QualitativeRigorWorkspace } from './QualitativeRigorWorkspace';

interface SentimentResultItem {
  submissionId: string;
  participantToken: string;
  sentimentLabel: SentimentLabel;
  sentimentScore: number;
  sentimentSummary: string;
}

interface AnalysisWorkbenchProps {
  study: Study;
  submissions: Submission[];
  importedQualText: string;
  latestReport: AnalysisReport | null;
  logoSrc?: string;
  savingQual?: boolean;
  onSaveReport: (report: Omit<AnalysisReport, 'id' | 'createdAt'>) => Promise<void>;
  onSaveSentimentResults: (results: SentimentResultItem[]) => Promise<void>;
  onUpdateQualitativeRigor?: (patch: {
    thematicGroups?: ThematicGroup[];
    researcherJournal?: ResearcherJournalEntry[];
    caseArtifacts?: CaseArtifact[];
  }) => Promise<void>;
  onAuditAction: (action: 'data_exported' | 'pdf_report_generated', summary: string) => Promise<void>;
  onOpenGlossary?: (search?: string) => void;
}

export function AnalysisWorkbench({
  study,
  submissions,
  importedQualText,
  latestReport,
  logoSrc = '/assets/aistudio/KENDAKE_1_277c2ee7.png',
  savingQual = false,
  onSaveReport,
  onSaveSentimentResults,
  onUpdateQualitativeRigor,
  onAuditAction,
  onOpenGlossary,
}: AnalysisWorkbenchProps) {
  const [subView, setSubView] = useState<'overview' | 'joint' | 'qual_rigor'>('overview');
  const pilotCount = useMemo(() => submissions.filter((s) => Boolean(s.isPilot)).length, [submissions]);
  const hasLiveSubmissions = useMemo(() => submissions.some((s) => !s.isPilot), [submissions]);
  const [includePilot, setIncludePilot] = useState(false);

  const activeSubmissions = useMemo(() => {
    if (includePilot || !hasLiveSubmissions) return submissions;
    return submissions.filter((s) => !s.isPilot);
  }, [submissions, includePilot, hasLiveSubmissions]);

  const [analyzing, setAnalyzing] = useState(false);
  const [sentimentLoading, setSentimentLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [executiveReport, setExecutiveReport] = useState<ExecutiveReportPayload | null>(null);
  const [selectedInsightIdx, setSelectedInsightIdx] = useState<number | null>(null);
  const [sentimentOverview, setSentimentOverview] = useState<{
    positiveCount: number;
    neutralCount: number;
    negativeCount: number;
    averageScore: number;
    keyDrivers: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const quant = useMemo(
    () => computeQuantSummary(study.surveyQuestions, activeSubmissions),
    [study.surveyQuestions, activeSubmissions]
  );

  const exportQuant = useMemo(
    () => (study.privacyConfig.anonymizeResponses ? suppressSmallSubgroups(quant, 5) : quant),
    [study.privacyConfig.anonymizeResponses, quant]
  );

  const aiOptOutIds = useMemo(
    () =>
      new Set(
        activeSubmissions
          .filter((s) => s.screenedIn && s.aiProcessingConsent === false)
          .map((s) => s.id)
      ),
    [activeSubmissions]
  );

  // Combine qualitative interview Q&A, open-text survey questions, and audio transcripts
  const qualRecords = useMemo(() => {
    const openTextQuestionIds = study.surveyQuestions
      .filter((q) => q.type === 'open_text')
      .map((q) => ({ id: q.id, prompt: q.prompt }));

    const fromSubs = activeSubmissions
      .filter((s) => s.screenedIn)
      .map((s) => {
        const openTexts = openTextQuestionIds
          .map((oq) => {
            const ans = s.quantAnswers?.[oq.id];
            return ans && String(ans).trim()
              ? { prompt: oq.prompt, answer: String(ans).trim() }
              : null;
          })
          .filter((x): x is { prompt: string; answer: string } => x !== null);

        const transcripts = (s.audioTranscripts || []).map((t) => ({
          prompt: `Audio Transcript (${t.fileName})`,
          answer: t.transcript,
        }));

        const responses = [
          ...s.qualResponses.map((qr) => ({
            prompt: qr.promptText,
            answer: qr.answer,
            followUpQuestion: qr.followUpQuestion,
            followUpAnswer: qr.followUpAnswer,
          })),
          ...openTexts,
          ...transcripts,
        ].filter((r) => r.answer && r.answer.trim().length > 0);

        return {
          submissionId: s.id,
          participantToken: s.participantToken,
          role: s.respondentMeta?.role || 'Unspecified',
          companySize: s.respondentMeta?.companySize || 'Unspecified',
          manualCodes: s.assignedCodes,
          responses,
        };
      })
      .filter((rec) => rec.responses.length > 0);

    if (importedQualText.trim()) {
      fromSubs.push({
        submissionId: 'imported_notes',
        participantToken: 'IMPORTED-TRANSCRIPT',
        role: 'External Transcript',
        companySize: 'Unspecified',
        manualCodes: [],
        responses: [
          {
            prompt: 'Imported Interview / Field Notes',
            answer: importedQualText.trim().slice(0, 6000),
          },
        ],
      });
    }
    return fromSubs;
  }, [activeSubmissions, study.surveyQuestions, importedQualText]);

  const aiEligibleQualRecords = useMemo(
    () => qualRecords.filter((rec) => !aiOptOutIds.has(rec.submissionId)),
    [qualRecords, aiOptOutIds]
  );

  const computedSentimentCounts = useMemo(() => {
    const scored = activeSubmissions.filter((s) => s.sentimentLabel);
    if (scored.length === 0) return sentimentOverview;
    const positiveCount = scored.filter((s) => s.sentimentLabel === 'positive').length;
    const neutralCount = scored.filter((s) => s.sentimentLabel === 'neutral').length;
    const negativeCount = scored.filter((s) => s.sentimentLabel === 'negative').length;
    const avg =
      scored.reduce((acc, s) => acc + (typeof s.sentimentScore === 'number' ? s.sentimentScore : 0), 0) /
      scored.length;
    return {
      positiveCount,
      neutralCount,
      negativeCount,
      averageScore: Math.round(avg * 100) / 100,
      keyDrivers: sentimentOverview?.keyDrivers || 'Computed from persisted submission sentiment scores.',
    };
  }, [activeSubmissions, sentimentOverview]);

  async function runSentimentAnalysis() {
    setError(null);
    const submissionRecords = aiEligibleQualRecords.filter(
      (r) => r.submissionId !== 'imported_notes'
    );
    if (submissionRecords.length === 0) {
      setError(
        aiOptOutIds.size > 0
          ? 'All qualitative respondents opted out of automated AI processing, or no open-ended records were found.'
          : 'No open-ended survey answers, Q&A transcripts, or audio transcripts found on submissions.'
      );
      return;
    }

    setSentimentLoading(true);
    try {
      const BATCH_SIZE = 50;
      const allResults: SentimentResultItem[] = [];
      let totalPos = 0;
      let totalNeu = 0;
      let totalNeg = 0;
      let weightedScoreSum = 0;
      let driverNote = '';

      for (let i = 0; i < submissionRecords.length; i += BATCH_SIZE) {
        const chunk = submissionRecords.slice(i, i + BATCH_SIZE);
        const res = await fetch('/api/gemini/sentiment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studyTitle: study.title,
            records: chunk,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Sentiment analysis failed.');
        }

        if (Array.isArray(data.results)) {
          allResults.push(...data.results);
        }
        if (data.overallSummary) {
          const chunkCount = chunk.length;
          totalPos += Number(data.overallSummary.positiveCount || 0);
          totalNeu += Number(data.overallSummary.neutralCount || 0);
          totalNeg += Number(data.overallSummary.negativeCount || 0);
          weightedScoreSum += Number(data.overallSummary.averageScore || 0) * chunkCount;
          if (!driverNote && data.overallSummary.keyDrivers) {
            driverNote = String(data.overallSummary.keyDrivers);
          }
        }
      }

      setSentimentOverview({
        positiveCount: totalPos,
        neutralCount: totalNeu,
        negativeCount: totalNeg,
        averageScore:
          submissionRecords.length > 0
            ? Math.round((weightedScoreSum / submissionRecords.length) * 100) / 100
            : 0,
        keyDrivers:
          driverNote || `Scored ${allResults.length} AI-consented qualitative submission(s).`,
      });

      if (allResults.length > 0) {
        await onSaveSentimentResults(allResults);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run sentiment analysis.');
    } finally {
      setSentimentLoading(false);
    }
  }

  async function runMixedMethodsSynthesis() {
    setError(null);
    if (quant.screenedInCount === 0 && aiEligibleQualRecords.length === 0) {
      setError('No real submissions or imported qualitative records exist yet.');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          study,
          quantSummary: exportQuant,
          qualRecords: aiEligibleQualRecords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Analysis synthesis failed.');
      }

      setSelectedInsightIdx(null);
      await onSaveReport({
        studyId: study.id,
        ownerId: study.ownerId,
        submissionCount: quant.screenedInCount,
        codebook: data.codebook || [],
        themes: data.themes || [],
        insights: data.insights || [],
        assumptions: data.assumptions || [],
        missingDataNotes: data.missingDataNotes || [],
        limitations: data.limitations || [],
        nextSteps: data.nextSteps || [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate analysis.');
    } finally {
      setAnalyzing(false);
    }
  }

  function buildDeterministicExecutiveFallback(): ExecutiveReportPayload {
    const scoredN = computedSentimentCounts
      ? computedSentimentCounts.positiveCount +
        computedSentimentCounts.neutralCount +
        computedSentimentCounts.negativeCount
      : 0;
    const keyFindings: string[] = [];
    if (latestReport && latestReport.insights.length > 0) {
      latestReport.insights.slice(0, 4).forEach((row) => {
        keyFindings.push(`${row.insight} — ${row.evidence}`);
      });
    } else {
      quant.questionStats.slice(0, 3).forEach((qs) => {
        if (qs.mean !== undefined) {
          keyFindings.push(
            `${qs.prompt}: Mean ${qs.mean.toFixed(2)}, Median ${qs.median ?? '—'}, SD ${qs.stdDev?.toFixed(2) ?? '—'} (n = ${qs.answeredCount}).`
          );
        } else if (qs.distribution.length > 0) {
          const top = qs.distribution[0];
          keyFindings.push(
            `${qs.prompt}: Top selection "${top.label}" at ${top.pct}% (n = ${qs.answeredCount}).`
          );
        }
      });
    }
    if (keyFindings.length === 0) {
      keyFindings.push(
        `Collected ${quant.screenedInCount} qualified responses across ${quant.roleBreakdown.length} job role groups.`
      );
    }

    const strategicRecommendations =
      latestReport && latestReport.insights.length > 0
        ? latestReport.insights.slice(0, 4).map((r) => r.recommendedAction)
        : [
            `Continue inviting contacts toward the goal of ${study.samplingPlan.quantTargetN} survey replies.`,
            'Review open-ended comments and tag key topics before sharing the final client readout.',
          ];

    return {
      executiveHeadline: `${study.title} — Executive Summary (n = ${quant.screenedInCount})`,
      executiveSummary:
        `This study for ${study.clientName} looks at: ${study.goal} ` +
        `So far, ${quant.screenedInCount} qualified respondents (plus ${quant.screenedOutCount} who did not qualify) have completed the study` +
        (scoredN > 0 && computedSentimentCounts
          ? `, with ${computedSentimentCounts.positiveCount} positive, ${computedSentimentCounts.neutralCount} neutral, and ${computedSentimentCounts.negativeCount} negative open-ended comments (average tone score ${computedSentimentCounts.averageScore.toFixed(2)}).`
          : '.'),
      keyFindings,
      strategicRecommendations,
      methodologyAndComplianceNote: `${study.mixedMethodsDesign} Managed under ${study.privacyConfig.regime} privacy rules (${study.privacyConfig.consentVersion}, kept for up to ${study.privacyConfig.retentionDays} days).`,
      limitationsNote:
        latestReport && latestReport.limitations.length > 0
          ? latestReport.limitations.join(' ')
          : quant.smallSampleWarning
            ? `Small group caution: with ${quant.screenedInCount} replies (under 30), treat group patterns as early signals rather than final proof.`
            : study.samplingPlan.caveats,
    };
  }

  async function handleGeneratePdfReport() {
    setError(null);
    setPdfNotice(null);
    if (quant.screenedInCount === 0 && qualRecords.length === 0) {
      setError('Collect responses before exporting a PDF report.');
      return;
    }

    setPdfLoading(true);
    let payload: ExecutiveReportPayload = buildDeterministicExecutiveFallback();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch('/api/gemini/executive-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          study,
          quantSummary: exportQuant,
          sentimentSummary: computedSentimentCounts,
          latestReport,
          qualSample: aiEligibleQualRecords,
        }),
      });
      clearTimeout(timeout);
      const data = await res.json();
      if (res.ok && data && data.executiveHeadline) {
        payload = data as ExecutiveReportPayload;
      }
    } catch {
      // Fall back cleanly to deterministic summary
    }

    try {
      setExecutiveReport(payload);
      const fileName = await exportExecutivePdf({
        study,
        quant: exportQuant,
        latestReport,
        executiveReport: payload,
        reportElementId: 'analysis-charts-capture',
        logoSrc,
      });
      setPdfNotice(`Downloaded ${fileName}`);
      setTimeout(() => setPdfNotice(null), 4000);
      await onAuditAction(
        'pdf_report_generated',
        `Downloaded PDF report for "${study.title}" (n=${quant.screenedInCount})`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download PDF report.');
    } finally {
      setPdfLoading(false);
    }
  }

  async function handleDownloadCsv() {
    const csv = exportSubmissionsToCsv(study, activeSubmissions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${study.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-raw-data.csv`;
    a.click();
    URL.revokeObjectURL(url);
    await onAuditAction(
      'data_exported',
      `Exported raw anonymized CSV (${activeSubmissions.length} records) from Analysis view`
    );
  }

  function handleDownloadMarkdown() {
    if (!latestReport) return;
    const md = exportAnalysisMarkdown(study, latestReport);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${study.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-readout.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-slate-900">Results & Reports</h2>
          {pdfNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              {pdfNotice}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={
              sentimentLoading ||
              aiEligibleQualRecords.filter((r) => r.submissionId !== 'imported_notes').length === 0
            }
            onClick={runSentimentAnalysis}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {sentimentLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Activity className="w-3.5 h-3.5 text-blue-700" />
            )}
            {sentimentLoading ? 'Scoring...' : 'Run Sentiment'}
          </button>

          <button
            type="button"
            disabled={pdfLoading || (quant.screenedInCount === 0 && qualRecords.length === 0)}
            onClick={handleGeneratePdfReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {pdfLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            {pdfLoading ? 'Creating PDF...' : 'Download PDF Report'}
          </button>

          {latestReport && (
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export .md
            </button>
          )}

          <button
            type="button"
            disabled={analyzing || (quant.screenedInCount === 0 && qualRecords.length === 0)}
            onClick={runMixedMethodsSynthesis}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {analyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-blue-700" />
            )}
            {analyzing ? 'Analyzing...' : 'Analyze Results'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      {/* Analysis Sub-View Switcher + Pilot Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit">
          {(
            [
              { id: 'overview', label: 'Summary & Charts' },
              { id: 'joint', label: 'Numbers + Feedback & Group Checks' },
              { id: 'qual_rigor', label: 'Themes, Notes & Evidence' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                subView === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary('')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Index of Terms
            </button>
          )}
          {pilotCount > 0 && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={includePilot || !hasLiveSubmissions}
                disabled={!hasLiveSubmissions}
                onChange={(e) => setIncludePilot(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>
                Include test-run (pilot) replies ({pilotCount})
                {!hasLiveSubmissions ? ' · Test-run data only' : ''}
              </span>
            </label>
          )}
        </div>
      </div>

      {aiOptOutIds.size > 0 && (
        <div className="flex items-start gap-2.5 px-4 py-3 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-700">
          <ShieldCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
          <span>
            <strong>AI Opt-Out Respected:</strong> {aiOptOutIds.size} respondent(s) asked to keep their text out of AI analysis. Their comments stay in your manual review and overall counts, and are skipped when AI runs.
          </span>
        </div>
      )}

      {subView === 'joint' ? (
        <JointDisplayPanel
          study={study}
          submissions={activeSubmissions}
          quant={quant}
          latestReport={latestReport}
          onOpenGlossary={onOpenGlossary}
        />
      ) : subView === 'qual_rigor' ? (
        <QualitativeRigorWorkspace
          study={study}
          submissions={activeSubmissions}
          saving={savingQual}
          onOpenGlossary={onOpenGlossary}
          onUpdateQualitativeRigor={
            onUpdateQualitativeRigor || (async () => {})
          }
        />
      ) : (
        <>

      {/* Sample & Sentiment Overview Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Qualified Replies (n)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {quant.screenedInCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Reply Goal</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {study.samplingPlan.quantTargetN}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Written &amp; Audio Replies</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {qualRecords.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Average Tone (-1 to +1)</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {computedSentimentCounts ? computedSentimentCounts.averageScore.toFixed(2) : '—'}
          </p>
        </div>
      </div>

      {computedSentimentCounts && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-900">
              Sentiment Summary ({computedSentimentCounts.positiveCount} Positive ·{' '}
              {computedSentimentCounts.neutralCount} Neutral ·{' '}
              {computedSentimentCounts.negativeCount} Negative)
            </p>
            <p className="text-xs text-slate-600">{computedSentimentCounts.keyDrivers}</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
            <span className="text-emerald-700 font-semibold">
              +{computedSentimentCounts.positiveCount}
            </span>
            <span className="text-slate-500">{computedSentimentCounts.neutralCount}</span>
            <span className="text-red-700 font-semibold">
              -{computedSentimentCounts.negativeCount}
            </span>
          </div>
        </div>
      )}

      {/* Recharts Summary Visualization */}
      <div id="analysis-charts-capture">
        <DataSummaryCharts
          study={study}
          submissions={activeSubmissions}
          quant={quant}
          onExportCsv={handleDownloadCsv}
        />
      </div>

      {quant.smallSampleWarning && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold">Small Sample Caution (n = {quant.screenedInCount}): </span>
            <span>
              With fewer than 30 replies, these numbers are helpful early clues—avoid treating small differences as proven facts until 30+ people in each group respond.
            </span>
          </div>
        </div>
      )}

      {/* Quantitative Descriptive Statistics */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900">
            01. Survey Numbers &amp; Skipped Answers
          </h3>
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary('Average')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              What do Average, Middle &amp; Spread mean?
            </button>
          )}
        </div>

        {quant.screenedInCount === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            <strong>NO REPLIES YET:</strong> No qualified survey answers have been recorded yet. Share your survey link or upload a CSV to see numbers here.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Survey Item</th>
                    <th className="py-3 px-4 font-semibold text-right">Answered (n)</th>
                    <th className="py-3 px-4 font-semibold text-right">Missing</th>
                    <th className="py-3 px-4 font-semibold text-right">Average (Mean)</th>
                    <th className="py-3 px-4 font-semibold text-right">Middle (Median)</th>
                    <th className="py-3 px-4 font-semibold text-right">Spread (SD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quant.questionStats.map((qs) => (
                    <tr key={qs.questionId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-900 max-w-md">{qs.prompt}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{qs.answeredCount}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {qs.missingCount} ({qs.missingRatePct}%)
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {qs.mean !== undefined ? qs.mean.toFixed(2) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {qs.median !== undefined ? qs.median : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {qs.stdDev !== undefined ? qs.stdDev.toFixed(2) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {quant.questionStats
                .filter((qs) => qs.distribution.length > 0)
                .slice(0, 4)
                .map((qs) => (
                  <div key={qs.questionId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">{qs.prompt}</p>
                      {qs.npsScore !== undefined && (
                        <span className="font-mono text-xs font-semibold text-blue-700 whitespace-nowrap tabular-nums">
                          NPS {qs.npsScore}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {qs.distribution.map((bar) => (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex justify-between text-xs text-slate-600">
                            <span className="truncate pr-2">{bar.label}</span>
                            <span className="font-mono tabular-nums shrink-0">
                              {bar.count} ({bar.pct}%)
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-700 rounded-full transition-all"
                              style={{ width: `${Math.min(100, bar.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </section>

      {/* Grounded Qualitative & Insight Synthesis Report */}
      {latestReport && (
        <div className="space-y-8 pt-4 border-t border-slate-200">
          <section className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              02. Key Topics &amp; Real Quotes (Codebook)
            </h3>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Topic Tag</th>
                    <th className="py-3 px-4 font-semibold">What It Means</th>
                    <th className="py-3 px-4 font-semibold text-right">Mentions</th>
                    <th className="py-3 px-4 font-semibold">Word-for-Word Quotes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestReport.codebook.map((entry) => (
                    <tr key={entry.code} className="align-top">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {entry.code}
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs">{entry.definition}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{entry.frequency}</td>
                      <td className="py-3 px-4 space-y-1.5 text-slate-700">
                        {entry.exampleQuotes.map((q, i) => (
                          <p key={i}>
                            “{q.quote}”{' '}
                            <span className="font-mono text-slate-500">({q.participantToken})</span>
                          </p>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">03. Main Themes &amp; Different Opinions</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {latestReport.themes.map((t) => (
                <div key={t.theme} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                  <h4 className="text-sm font-semibold text-slate-900">{t.theme}</h4>
                  <p className="text-xs text-slate-700 leading-relaxed">{t.summary}</p>
                  <p className="text-xs text-slate-500">
                    Supporting tags: <span className="font-mono">{t.supportingCodes.join(', ')}</span>
                  </p>
                  <p className="text-xs text-amber-800 bg-amber-50/70 p-2.5 rounded-lg">
                    Different opinions / exceptions: {t.negativeCases}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">04. Key Takeaways &amp; Recommended Actions</h3>
              <span className="text-xs text-slate-500">
                Click any ID code or question tag to inspect the exact answers behind it
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Insight</th>
                    <th className="py-3 px-4 font-semibold">Evidence &amp; Traceability</th>
                    <th className="py-3 px-4 font-semibold">Confidence</th>
                    <th className="py-3 px-4 font-semibold">Implication</th>
                    <th className="py-3 px-4 font-semibold">Recommended Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestReport.insights.map((row, idx) => {
                    const tokens = row.sourceTokens || [];
                    const qIds = row.sourceQuestionIds || [];
                    const isSelected = selectedInsightIdx === idx;
                    return (
                      <tr
                        key={idx}
                        className={`align-top ${isSelected ? 'bg-blue-50/40' : ''}`}
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900 max-w-xs">
                          {row.insight}
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-sm space-y-2">
                          <p>{row.evidence}</p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {row.verified === true && (
                              <span className="font-mono text-[11px] font-semibold text-emerald-700">
                                Verified ·
                              </span>
                            )}
                            {row.verified === false && (
                              <span className="font-mono text-[11px] font-semibold text-amber-700">
                                Needs Source Review ·
                              </span>
                            )}
                            {tokens.map((tok) => (
                              <button
                                key={tok}
                                type="button"
                                onClick={() =>
                                  setSelectedInsightIdx(isSelected ? null : idx)
                                }
                                className="px-1.5 py-0.5 text-[11px] font-mono bg-slate-100 hover:bg-blue-100 text-blue-800 border border-slate-200 rounded cursor-pointer"
                              >
                                {tok}
                              </button>
                            ))}
                            {qIds.map((qid) => (
                              <button
                                key={qid}
                                type="button"
                                onClick={() =>
                                  setSelectedInsightIdx(isSelected ? null : idx)
                                }
                                className="px-1.5 py-0.5 text-[11px] font-mono bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 rounded cursor-pointer"
                              >
                                {qid}
                              </button>
                            ))}
                            {tokens.length === 0 && qIds.length === 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedInsightIdx(isSelected ? null : idx)
                                }
                                className="text-[11px] text-slate-500 underline cursor-pointer"
                              >
                                {isSelected ? 'Hide inspector' : 'Inspect dataset'}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono whitespace-nowrap">{row.confidence}</td>
                        <td className="py-3 px-4 text-slate-700 max-w-xs">{row.implication}</td>
                        <td className="py-3 px-4 text-slate-900 max-w-xs">{row.recommendedAction}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedInsightIdx !== null && latestReport.insights[selectedInsightIdx] && (() => {
              const chosen = latestReport.insights[selectedInsightIdx];
              const citedTokens = chosen.sourceTokens || [];
              const citedQIds = chosen.sourceQuestionIds || [];
              const matchingSubs = activeSubmissions.filter((s) =>
                citedTokens.includes(s.participantToken)
              );
              const matchingQStats = quant.questionStats.filter((qs) =>
                citedQIds.includes(qs.questionId)
              );
              return (
                <div className="bg-slate-50 border border-slate-300 rounded-xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
                    <div>
                      <p className="text-xs font-mono text-blue-700">Source Evidence Inspector</p>
                      <h4 className="text-sm font-semibold text-slate-900">{chosen.insight}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedInsightIdx(null)}
                      aria-label="Close source inspector"
                      className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {matchingQStats.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-800">
                        Cited Quantitative Survey Metrics
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {matchingQStats.map((qs) => (
                          <div
                            key={qs.questionId}
                            className="bg-white border border-slate-200 rounded-lg p-3 text-xs space-y-1"
                          >
                            <p className="font-mono text-[11px] text-sky-800">{qs.questionId}</p>
                            <p className="font-medium text-slate-900">{qs.prompt}</p>
                            <p className="font-mono text-slate-600 tabular-nums">
                              n = {qs.answeredCount}
                              {qs.mean !== undefined ? ` · Mean ${qs.mean.toFixed(2)}` : ''}
                              {qs.median !== undefined ? ` · Median ${qs.median}` : ''}
                              {qs.npsScore !== undefined ? ` · NPS ${qs.npsScore}` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-800">
                      Cited Respondent Verbatim Records ({matchingSubs.length})
                    </p>
                    {matchingSubs.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        No verbatim participant tokens were linked directly to this insight row.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {matchingSubs.map((sub) => (
                          <div
                            key={sub.id}
                            className="bg-white border border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5"
                          >
                            <p className="font-mono font-semibold text-slate-900">
                              {sub.participantToken} · {sub.respondentMeta?.role || 'Unspecified'}
                            </p>
                            {sub.qualResponses.map((qr) => (
                              <p key={qr.promptId} className="text-slate-700 leading-relaxed">
                                <span className="font-medium text-slate-900">{qr.promptText}:</span>{' '}
                                “{qr.answer}”
                              </p>
                            ))}
                            {(sub.audioTranscripts || []).map((at) => (
                              <p key={at.id} className="text-slate-700 leading-relaxed">
                                <span className="font-medium text-slate-900">
                                  Audio ({at.fileName}):
                                </span>{' '}
                                “{at.transcript}”
                              </p>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h4 className="text-sm font-semibold text-slate-900">Assumptions & Missing Data</h4>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {latestReport.assumptions.map((a, i) => (
                  <li key={`a-${i}`}>{a}</li>
                ))}
                {latestReport.missingDataNotes.map((m, i) => (
                  <li key={`m-${i}`}>{m}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h4 className="text-sm font-semibold text-slate-900">Limitations & Next Steps</h4>
              <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                {latestReport.limitations.map((l, i) => (
                  <li key={`l-${i}`}>Limitation: {l}</li>
                ))}
                {latestReport.nextSteps.map((n, i) => (
                  <li key={`n-${i}`}>Next Step: {n}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {executiveReport && (
        <PdfReportModal
          study={study}
          submissions={activeSubmissions}
          quant={exportQuant}
          latestReport={latestReport}
          executiveReport={executiveReport}
          logoSrc={logoSrc}
          onClose={() => setExecutiveReport(null)}
        />
      )}
    </div>
  );
}

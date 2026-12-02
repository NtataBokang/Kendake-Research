import { useState } from 'react';
import { Check, Download, Loader2, Printer, X } from 'lucide-react';
import { exportExecutivePdf } from '../../utils/pdfExport';
import type { QuantSummary } from '../../utils/quantStats';
import type { AnalysisReport, Study, Submission } from '../../types/research';
import { DataSummaryCharts } from './DataSummaryCharts';

export interface ExecutiveReportPayload {
  executiveHeadline: string;
  executiveSummary: string;
  keyFindings: string[];
  strategicRecommendations: string[];
  methodologyAndComplianceNote: string;
  limitationsNote: string;
}

interface PdfReportModalProps {
  study: Study;
  submissions: Submission[];
  quant: QuantSummary;
  latestReport: AnalysisReport | null;
  executiveReport: ExecutiveReportPayload;
  logoSrc?: string;
  onClose: () => void;
}

export function PdfReportModal({
  study,
  submissions,
  quant,
  latestReport,
  executiveReport,
  logoSrc = '/assets/aistudio/KENDAKE_1_277c2ee7.png',
  onClose,
}: PdfReportModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function handleDownloadPdf() {
    setDownloading(true);
    setDownloadError(null);
    try {
      await exportExecutivePdf({
        study,
        quant,
        latestReport,
        executiveReport,
        logoSrc,
      });
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 3000);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Unable to generate PDF file.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[92vh] overflow-y-auto">
        <div className="no-print sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Executive Report</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {downloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : downloaded ? (
                <Check className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {downloading ? 'Creating PDF...' : downloaded ? 'PDF Downloaded' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report preview"
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {downloadError && (
          <div className="mx-6 mt-4 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {downloadError}
          </div>
        )}

        <div id="printable-pdf-report" className="p-8 space-y-8 text-slate-900">
          {/* Top Logo Banner */}
          <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-slate-100 mb-[100px]">
            <img
              src={logoSrc}
              alt="K E N D A K E"
              referrerPolicy="no-referrer"
              className="h-11 w-auto object-contain"
            />
            <span className="text-xs font-mono text-blue-700 uppercase tracking-wider">
              Executive Readout
            </span>
          </div>

          {/* Report Heading */}
          <div className="border-b border-slate-200 pb-6 space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">{study.title}</h1>
            <p className="text-xs text-slate-600">
              Client: {study.clientName} · Privacy Rules: {study.privacyConfig.regime} · Qualified Replies: n ={' '}
              <span className="font-mono tabular-nums">{quant.screenedInCount}</span> · Generated{' '}
              {new Date().toLocaleDateString()}
            </p>
          </div>

          {/* Executive Summary */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              {executiveReport.executiveHeadline}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {executiveReport.executiveSummary}
            </p>
          </section>

          {/* Key Quantitative Metrics */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Qualified Replies (n)</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">
                {quant.screenedInCount}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Reply Goal</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">
                {study.samplingPlan.quantTargetN}
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Privacy Standard</p>
              <p className="text-xl font-bold font-mono mt-1">{study.privacyConfig.regime}</p>
            </div>
            <div className="border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500">Themes Found</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">
                {latestReport?.themes.length ?? 0}
              </p>
            </div>
          </section>

          {/* Visual Charts */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Who Replied &amp; Response Overview
            </h3>
            <DataSummaryCharts
              study={study}
              submissions={submissions}
              quant={quant}
              compact
            />
          </section>

          {/* Quantitative Survey Metrics Table */}
          {quant.questionStats.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Survey Numbers Summary
              </h3>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Survey Question</th>
                      <th className="py-2 px-3 font-semibold text-right">n</th>
                      <th className="py-2 px-3 font-semibold text-right">Average</th>
                      <th className="py-2 px-3 font-semibold text-right">Middle</th>
                      <th className="py-2 px-3 font-semibold text-right">Spread</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quant.questionStats.map((qs) => (
                      <tr key={qs.questionId}>
                        <td className="py-2 px-3 text-slate-800">{qs.prompt}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {qs.answeredCount}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {qs.mean !== undefined ? qs.mean.toFixed(2) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {qs.median !== undefined ? qs.median : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {qs.stdDev !== undefined ? qs.stdDev.toFixed(2) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Findings & Recommendations */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="border border-slate-200 rounded-lg p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">Key Findings</h3>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {executiveReport.keyFindings.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="border border-slate-200 rounded-lg p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900">Recommended Next Steps</h3>
              <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                {executiveReport.strategicRecommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Qualitative Themes */}
          {latestReport && latestReport.themes.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Main Themes &amp; Different Opinions</h3>
              <div className="space-y-2">
                {latestReport.themes.map((t) => (
                  <div key={t.theme} className="border border-slate-200 rounded-lg p-4 text-xs space-y-1">
                    <p className="font-semibold text-slate-900">{t.theme}</p>
                    <p className="text-slate-700">{t.summary}</p>
                    <p className="text-slate-500">Different opinions: {t.negativeCases}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Methodology & Limitations */}
          <section className="border-t border-slate-200 pt-4 text-xs text-slate-600 space-y-2">
            <p>
              <strong className="text-slate-900">How This Study Was Run &amp; Privacy:</strong>{' '}
              {executiveReport.methodologyAndComplianceNote}
            </p>
            <p>
              <strong className="text-slate-900">Important Things to Keep in Mind:</strong>{' '}
              {executiveReport.limitationsNote}
            </p>
          </section>

          <footer className="border-t border-slate-200 pt-4 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>
              © 2026 Kendake Research System. Made in South Africa.
            </span>
            <span className="font-mono text-slate-400">K E N D A K E</span>
          </footer>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, Check, Download, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { exportExecutivePdf } from '../utils/pdfExport';
import type { QuantSummary } from '../utils/quantStats';
import type {
  AccountRole,
  AnalysisReport,
  ClientPortalSnapshot,
  Study,
} from '../types/research';

interface ClientPortalProps {
  user: User | null;
  userRole: AccountRole | null;
  initialStudyId?: string | null;
  logoSrc: string;
  demoPortals?: ClientPortalSnapshot[];
  onSignIn: () => void;
  onSwitchToResearcher?: () => void;
  onOpenRespondentPortal?: () => void;
  onOpenGlossary?: (search?: string) => void;
}

const CHART_PALETTE = ['#1D4ED8', '#0F766E', '#475569', '#D97706', '#64748B'];

export function ClientPortal({
  user,
  userRole,
  initialStudyId,
  logoSrc,
  demoPortals = [],
  onSignIn,
  onSwitchToResearcher,
  onOpenRespondentPortal,
  onOpenGlossary,
}: ClientPortalProps) {
  const [portals, setPortals] = useState<ClientPortalSnapshot[]>([]);
  const [selectedStudyId, setSelectedStudyId] = useState<string>(initialStudyId || '');
  const [loading, setLoading] = useState(Boolean(user));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfDownloaded, setPdfDownloaded] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setPortals([]);
      setLoading(false);
      return;
    }

    const currentUser = user;
    let cancelled = false;
    async function fetchClientPortals() {
      setLoading(true);
      setLoadError(null);
      const collected = new Map<string, ClientPortalSnapshot>();

      try {
        if (initialStudyId) {
          try {
            const singleSnap = await getDoc(doc(db, 'clientPortals', initialStudyId));
            if (singleSnap.exists()) {
              collected.set(singleSnap.id, singleSnap.data() as ClientPortalSnapshot);
            }
          } catch {
            // Specific study may not be authorized for this user; continue listing authorized ones
          }
        }

        const normalizedEmail = (currentUser.email || '').trim().toLowerCase();
        if (normalizedEmail) {
          try {
            const sharedSnaps = await getDocs(
              query(
                collection(db, 'clientPortals'),
                where('sharedClientEmails', 'array-contains', normalizedEmail)
              )
            );
            sharedSnaps.docs.forEach((d) => {
              collected.set(d.id, d.data() as ClientPortalSnapshot);
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.LIST, 'clientPortals');
          }
        }

        if (userRole === 'admin' || userRole === 'researcher') {
          try {
            const ownedSnaps = await getDocs(
              query(collection(db, 'clientPortals'), where('ownerId', '==', currentUser.uid))
            );
            ownedSnaps.docs.forEach((d) => {
              collected.set(d.id, d.data() as ClientPortalSnapshot);
            });
          } catch {
            // Ignore secondary owned fetch error if user only has client access
          }
        }

        if (!cancelled) {
          const list = Array.from(collected.values());
          setPortals(list);
          setSelectedStudyId((prev) =>
            list.some((p) => p.studyId === prev) ? prev : list[0]?.studyId || ''
          );
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load client dashboards.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchClientPortals();
    return () => {
      cancelled = true;
    };
  }, [user, userRole, initialStudyId]);

  const effectivePortals = user ? portals : demoPortals;
  const activePortal = useMemo(
    () =>
      effectivePortals.find((p) => p.studyId === selectedStudyId) ||
      effectivePortals[0] ||
      null,
    [effectivePortals, selectedStudyId]
  );

  async function handleDownloadClientPdf() {
    if (!activePortal) return;
    setDownloadingPdf(true);
    setPdfError(null);

    try {
      const syntheticStudy: Study = {
        id: activePortal.studyId,
        workspaceId: activePortal.workspaceId,
        ownerId: activePortal.ownerId,
        title: activePortal.title,
        clientName: activePortal.clientName,
        status: activePortal.status,
        startDate: activePortal.startDate,
        endDate: activePortal.endDate,
        language: activePortal.language,
        researchTradition: activePortal.researchTradition,
        goal: activePortal.goal,
        decisionContext: '',
        mixedMethodsDesign: activePortal.mixedMethodsDesign,
        samplingPlan: {
          targetPopulation: activePortal.clientName,
          quantTargetN: activePortal.quantTargetN,
          qualTargetN: 12,
          strategy: 'Executive Client Readout',
          caveats: activePortal.limitationsNote || '',
        },
        researchQuestions: activePortal.researchQuestions,
        privacyConfig: {
          regime: activePortal.privacyRegime,
          jurisdictionLabel: activePortal.privacyRegime,
          dataControllerName: activePortal.clientName,
          contactEmail: '',
          consentVersion: 'v1.0',
          anonymizeResponses: true,
          collectRespondentRole: true,
          collectCompanySize: true,
          collectOptionalEmail: false,
          retentionDays: 365,
          crossBorderTransferNote: '',
          consentText: '',
          biasMitigationNote: '',
        },
        screeningQuestions: [],
        surveyQuestions: [],
        interviewGuide: [],
        collectionPlan: { sequence: '', timeline: '', pilotTest: '', qualityChecks: '' },
        analysisPlan: { qualitativeApproach: '', quantitativeApproach: '', biasChecks: '' },
      };

      const totalScreened = Math.max(1, activePortal.quantSummary.screenedInCount);
      const quantPayload: QuantSummary = {
        totalSubmissions: activePortal.quantSummary.totalSubmissions,
        screenedInCount: activePortal.quantSummary.screenedInCount,
        screenedOutCount: activePortal.quantSummary.screenedOutCount,
        roleBreakdown: (activePortal.quantSummary.roleBreakdown || []).map((r) => ({
          role: r.role,
          count: r.count,
          pct: Math.round((r.count / totalScreened) * 100),
        })),
        companySizeBreakdown: (activePortal.quantSummary.companySizeBreakdown || []).map((c) => ({
          size: c.size,
          count: c.count,
          pct: Math.round((c.count / totalScreened) * 100),
        })),
        questionStats: activePortal.quantSummary.questionStats || [],
        npsByCompanySize: [],
        smallSampleWarning: activePortal.quantSummary.screenedInCount < 30,
      };

      const syntheticReport: AnalysisReport | null =
        (activePortal.themesSummary && activePortal.themesSummary.length > 0) ||
        (activePortal.insightsSummary && activePortal.insightsSummary.length > 0)
          ? {
              id: `client_${activePortal.studyId}`,
              studyId: activePortal.studyId,
              ownerId: activePortal.ownerId,
              submissionCount: activePortal.quantSummary.screenedInCount,
              codebook: [],
              themes: (activePortal.themesSummary || []).map((t) => ({
                theme: t.theme,
                summary: t.summary,
                supportingCodes: t.supportingCodes,
                negativeCases: '',
              })),
              insights: activePortal.insightsSummary || [],
              assumptions: [],
              missingDataNotes: [],
              limitations: activePortal.limitationsNote ? [activePortal.limitationsNote] : [],
              nextSteps: [],
            }
          : null;

      await exportExecutivePdf({
        study: syntheticStudy,
        quant: quantPayload,
        latestReport: syntheticReport,
        reportElementId: 'client-portal-charts-capture',
        logoSrc,
        executiveReport: {
          executiveHeadline: `Client Readout: ${activePortal.title}`,
          executiveSummary: activePortal.goal,
          keyFindings: (activePortal.insightsSummary || []).map(
            (ins) => `${ins.insight} (${ins.evidence})`
          ),
          strategicRecommendations: (activePortal.insightsSummary || []).map(
            (ins) => ins.recommendedAction
          ),
          methodologyAndComplianceNote: `${activePortal.mixedMethodsDesign} · Managed under ${activePortal.privacyRegime} privacy rules with anonymous group summaries.`,
          limitationsNote:
            activePortal.limitationsNote ||
            (activePortal.quantSummary.screenedInCount < 30
              ? `Only ${activePortal.quantSummary.screenedInCount} qualified responses so far—treat group patterns as early signals until 30+ reply.`
              : 'All figures reflect qualified respondent answers.'),
        },
      });
      setPdfDownloaded(true);
      setTimeout(() => setPdfDownloaded(false), 3000);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Unable to generate PDF readout.');
    } finally {
      setDownloadingPdf(false);
    }
  }

  if (!user && demoPortals.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <img
              src={logoSrc}
              alt="K E N D A K E"
              referrerPolicy="no-referrer"
              className="h-9 w-auto object-contain"
            />
            <span className="text-xs font-mono text-blue-700">Client Stakeholder Portal</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Sign In to View Your Study Readout
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in with the Google account invited by your research lead to access aggregated
              charts, executive insights, and PDF downloads. Raw respondent identities remain
              protected and invisible.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Client Sign In with Google
            </button>
            {onOpenRespondentPortal && (
              <button
                type="button"
                onClick={onOpenRespondentPortal}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Respondent Portal
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-3 border-t border-slate-100">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            Read-only client isolation · Zero access to raw respondent contact PII
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center gap-3 text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
          <span className="text-sm">Loading client stakeholder dashboards...</span>
        </div>
      </div>
    );
  }

  if (effectivePortals.length === 0 || !activePortal) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">
            No Shared Client Dashboards Found
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            {loadError ||
              `No study readouts have been shared with ${user?.email || 'this account'} yet. Ask your research lead to add your email under Share → Client Portal Access and sync the readout.`}
          </p>
          {onSwitchToResearcher && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onSwitchToResearcher}
                className="px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
              >
                Open Researcher Studio Instead
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const targetN = Math.max(1, activePortal.quantTargetN || 50);
  const screenedCount = activePortal.quantSummary.screenedInCount || 0;
  const completionPct = Math.min(100, Math.round((screenedCount / targetN) * 100));
  const sentiment = activePortal.sentimentSummary;
  const hasSentiment = Boolean(sentiment && sentiment.scoredCount > 0);
  const sentimentChartData = sentiment
    ? [
        { name: 'Positive', value: sentiment.positive, color: '#16A34A' },
        { name: 'Neutral', value: sentiment.neutral, color: '#64748B' },
        { name: 'Negative', value: sentiment.negative, color: '#DC2626' },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-6">
      {/* Role Context Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
          <strong className="text-slate-900">
            {user ? 'Client Stakeholder View (Read-Only)' : 'Demo Client Stakeholder View (Read-Only)'}
          </strong>
          {user?.email && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{user.email}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>Group summaries only (personal details hidden)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary('')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Index of Terms
            </button>
          )}
          {effectivePortals.length > 1 && (
            <select
              value={activePortal.studyId}
              onChange={(e) => setSelectedStudyId(e.target.value)}
              aria-label="Select shared study"
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg"
            >
              {effectivePortals.map((p) => (
                <option key={p.studyId} value={p.studyId}>
                  {p.clientName} — {p.title}
                </option>
              ))}
            </select>
          )}
          {onSwitchToResearcher && (userRole === 'admin' || userRole === 'researcher') && (
            <button
              type="button"
              onClick={onSwitchToResearcher}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Back to Studio
            </button>
          )}
        </div>
      </div>

      {/* Study Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{activePortal.workspaceName}</span>
            <span aria-hidden="true">·</span>
            <span>{activePortal.clientName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{activePortal.privacyRegime}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono uppercase">{activePortal.status}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{activePortal.title}</h1>
          <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">{activePortal.goal}</p>
        </div>

        <button
          type="button"
          disabled={downloadingPdf}
          onClick={handleDownloadClientPdf}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-center"
        >
          {downloadingPdf ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : pdfDownloaded ? (
            <Check className="w-4 h-4" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          {downloadingPdf ? 'Creating PDF...' : pdfDownloaded ? 'PDF Downloaded' : 'Download Executive PDF'}
        </button>
      </div>

      {pdfError && (
        <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {pdfError}
        </div>
      )}

      {/* 4-Column Executive KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Qualified Respondents</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {screenedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Goal: {targetN} replies
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Response Progress</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {completionPct}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {activePortal.quantSummary.screenedOutCount} did not qualify
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Positive Sentiment</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {sentiment && sentiment.scoredCount > 0
              ? `${Math.round((sentiment.positive / sentiment.scoredCount) * 100)}%`
              : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {sentiment ? `${sentiment.scoredCount} open-ended scored` : 'Awaiting scoring'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Key Themes</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {activePortal.themesSummary?.length ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {activePortal.privacyRegime} anonymized readout
          </p>
        </div>
      </div>

      {/* Aggregated Visual Charts */}
      <div id="client-portal-charts-capture">
        {screenedCount === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            No screened-in respondent data yet. Aggregate charts will appear here as respondents complete the study.
          </div>
        ) : (
          <div className="space-y-3">
            {(activePortal.quantSummary.suppressedSubgroupCount ?? 0) > 0 && (
              <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  <strong>Small-Group Privacy On:</strong>{' '}
                  {activePortal.quantSummary.suppressedSubgroupCount} small group(s) with fewer than 5 answers are hidden so nobody can be identified.
                </span>
              </div>
            )}
            <div className={`grid grid-cols-1 ${hasSentiment ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-4`}>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">Respondent Role Breakdown</p>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  n = {screenedCount}
                </span>
              </div>
              {activePortal.quantSummary.roleBreakdown.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-center px-4 bg-slate-50 border border-slate-100 rounded-lg">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Role subgroup breakdown suppressed (all role categories have n &lt; 5) to protect respondent anonymity.
                  </p>
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={activePortal.quantSummary.roleBreakdown}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        type="category"
                        dataKey="role"
                        width={120}
                        tick={{ fontSize: 11, fill: '#0F172A' }}
                      />
                      <Tooltip
                        contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#E2E8F0' }}
                      />
                      <Bar dataKey="count" fill="#1D4ED8" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">Organization Size Distribution</p>
                <span className="text-xs font-mono text-blue-700 tabular-nums">
                  {completionPct}% of target
                </span>
              </div>
              {activePortal.quantSummary.companySizeBreakdown.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-center px-4 bg-slate-50 border border-slate-100 rounded-lg">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Organization size breakdown suppressed (all size bands have n &lt; 5) to protect respondent anonymity.
                  </p>
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={activePortal.quantSummary.companySizeBreakdown.map((d) => ({
                        label: d.size,
                        count: d.count,
                      }))}
                      margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#E2E8F0' }}
                      />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        {activePortal.quantSummary.companySizeBreakdown.map((_, idx) => (
                          <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {hasSentiment && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900">Sentiment Breakdown</p>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {sentiment?.scoredCount} scored
                  </span>
                </div>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sentimentChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={42}
                        outerRadius={72}
                        paddingAngle={2}
                      >
                        {sentimentChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#E2E8F0' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center justify-center gap-4 text-xs text-slate-600">
                  <span>
                    Positive:{' '}
                    <strong className="font-mono tabular-nums text-emerald-700">
                      {sentiment?.positive ?? 0}
                    </strong>
                  </span>
                  <span>
                    Neutral:{' '}
                    <strong className="font-mono tabular-nums text-slate-700">
                      {sentiment?.neutral ?? 0}
                    </strong>
                  </span>
                  <span>
                    Negative:{' '}
                    <strong className="font-mono tabular-nums text-red-700">
                      {sentiment?.negative ?? 0}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>
          </div>
        )}
      </div>

      {/* Quantitative Item Table */}
      {activePortal.quantSummary.questionStats.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">Survey Numbers Summary</h2>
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
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Survey Item</th>
                  <th className="py-3 px-4 font-semibold text-right">Answered (n)</th>
                  <th className="py-3 px-4 font-semibold text-right">Average (Mean)</th>
                  <th className="py-3 px-4 font-semibold text-right">Middle (Median)</th>
                  <th className="py-3 px-4 font-semibold text-right">Spread (SD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activePortal.quantSummary.questionStats.map((qs) => (
                  <tr key={qs.questionId}>
                    <td className="py-3 px-4 text-slate-900 max-w-md">{qs.prompt}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {qs.answeredCount}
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
        </section>
      )}

      {/* Themes & Executive Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Main Themes from Feedback</h2>
          {!activePortal.themesSummary || activePortal.themesSummary.length === 0 ? (
            <p className="text-xs text-slate-600">
              Main themes will appear here once the research team publishes a summary.
            </p>
          ) : (
            <div className="space-y-3">
              {activePortal.themesSummary.map((theme) => (
                <div key={theme.theme} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <p className="text-sm font-semibold text-slate-900">{theme.theme}</p>
                  <p className="text-xs text-slate-700 leading-relaxed">{theme.summary}</p>
                  {theme.supportingCodes.length > 0 && (
                    <p className="text-[11px] font-mono text-slate-500">
                      Topic tags: {theme.supportingCodes.join(' · ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Recommended Next Steps</h2>
          {!activePortal.insightsSummary || activePortal.insightsSummary.length === 0 ? (
            <p className="text-xs text-slate-600">
              Executive recommendations will appear here once synthesized from collected evidence.
            </p>
          ) : (
            <div className="space-y-3">
              {activePortal.insightsSummary.map((row, idx) => (
                <div key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{row.insight}</span>
                    <span className="font-mono text-blue-700 shrink-0">{row.confidence}</span>
                  </div>
                  <p className="text-xs text-slate-600">{row.evidence}</p>
                  {row.anonymizedQuotes && row.anonymizedQuotes.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {row.anonymizedQuotes.map((q, qi) => (
                        <div
                          key={qi}
                          className="px-3 py-2 bg-white border border-slate-200 rounded text-[11px] text-slate-700 leading-relaxed"
                        >
                          <span className="font-mono text-[10px] font-semibold text-slate-500 mr-1.5">
                            {q.label}:
                          </span>
                          “{q.quote}”
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-xs font-medium text-slate-800 pt-1 border-t border-slate-200">
                    Action: {row.recommendedAction}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {activePortal.limitationsNote && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <strong className="text-slate-900">How to Read These Results:</strong> {activePortal.limitationsNote}
          </div>
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => onOpenGlossary('')}
              className="text-xs font-semibold text-blue-700 hover:underline shrink-0 cursor-pointer self-start sm:self-center"
            >
              Look up a term →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

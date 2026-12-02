import { computeQuantSummary, suppressSmallSubgroups } from './quantStats';
import { scrubText } from './piiScrubber';
import type {
  AnalysisReport,
  ClientPortalSnapshot,
  InsightRow,
  Study,
  Submission,
} from '../types/research';

export function buildClientPortalPayload(params: {
  study: Study;
  workspaceName: string;
  submissions: Submission[];
  latestReport: AnalysisReport | null;
  sharedEmailsOverride?: string[];
}): Omit<ClientPortalSnapshot, 'updatedAt'> {
  const { study, workspaceName, submissions, latestReport, sharedEmailsOverride } = params;
  const activeSubs = submissions.filter((s) => !s.isPilot);
  const rawQuant = computeQuantSummary(study.surveyQuestions, activeSubs);
  const quant = suppressSmallSubgroups(rawQuant, 5);

  const sentimentCounts = activeSubs.reduce(
    (acc, s) => {
      if (s.sentimentLabel === 'positive') acc.positive += 1;
      else if (s.sentimentLabel === 'negative') acc.negative += 1;
      else if (s.sentimentLabel === 'neutral') acc.neutral += 1;
      return acc;
    },
    { positive: 0, neutral: 0, negative: 0 }
  );
  const scoredCount =
    sentimentCounts.positive + sentimentCounts.neutral + sentimentCounts.negative;

  const cleanEmails = (sharedEmailsOverride ?? study.sharedClientEmails ?? [])
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 3)
    .slice(0, 10);

  const rawTitle = (study.title || 'Corporate Research Study').trim().slice(0, 160);
  const safeTitle = rawTitle.length >= 3 ? rawTitle : `${rawTitle} Study`;

  const themesSummary = (
    latestReport?.themes.map((t) => ({
      theme: t.theme,
      summary: t.summary,
      supportingCodes: t.supportingCodes.slice(0, 10),
    })) ||
    (study.thematicGroups || []).map((tg) => ({
      theme: tg.name,
      summary: tg.definition,
      supportingCodes: tg.codes.slice(0, 10),
    }))
  ).slice(0, 40);

  // Build anonymized supporting quote snippets for each insight without exposing participantTokens
  const subByToken = new Map(activeSubs.map((s) => [s.participantToken, s]));
  const insightsSummary: InsightRow[] = (latestReport?.insights || [])
    .slice(0, 40)
    .map((row) => {
      const anonymizedQuotes: { label: string; quote: string }[] = [];
      (row.sourceTokens || []).slice(0, 2).forEach((tok, idx) => {
        const sub = subByToken.get(tok);
        if (!sub) return;
        const firstQual = sub.qualResponses.find((q) => q.answer?.trim());
        const snippet = firstQual
          ? scrubText(firstQual.answer.trim()).slice(0, 220)
          : '';
        if (snippet) {
          anonymizedQuotes.push({
            label: `Anonymized Respondent ${String.fromCharCode(65 + idx)}`,
            quote: snippet,
          });
        }
      });
      return {
        insight: row.insight,
        evidence: row.evidence,
        confidence: row.confidence,
        implication: row.implication,
        recommendedAction: row.recommendedAction,
        ...(row.sourceQuestionIds?.length ? { sourceQuestionIds: row.sourceQuestionIds } : {}),
        ...(anonymizedQuotes.length > 0 ? { anonymizedQuotes } : {}),
        ...(row.verified !== undefined ? { verified: row.verified } : {}),
      };
    });

  const limitationsNote = (
    latestReport?.limitations?.join(' ') ||
    study.samplingPlan?.caveats ||
    ''
  ).slice(0, 1500);

  // Strip undefined fields from questionStats so Firestore rules map checks stay clean
  const cleanQuestionStats = quant.questionStats.map((qs) => ({
    questionId: qs.questionId,
    prompt: qs.prompt,
    type: qs.type,
    answeredCount: qs.answeredCount,
    missingCount: qs.missingCount,
    missingRatePct: qs.missingRatePct,
    ...(qs.mean !== undefined ? { mean: qs.mean } : {}),
    ...(qs.median !== undefined ? { median: qs.median } : {}),
    ...(qs.stdDev !== undefined ? { stdDev: qs.stdDev } : {}),
    ...(qs.npsScore !== undefined ? { npsScore: qs.npsScore } : {}),
    distribution: qs.distribution,
  }));

  return {
    studyId: study.id,
    workspaceId: study.workspaceId,
    ownerId: study.ownerId,
    workspaceName: (workspaceName || 'Workspace').trim().slice(0, 120) || 'Workspace',
    clientName: (study.clientName || workspaceName || 'Client').trim().slice(0, 120) || 'Client',
    title: safeTitle,
    status: study.status,
    startDate: (study.startDate || '').slice(0, 32),
    endDate: (study.endDate || '').slice(0, 32),
    goal: (study.goal || '').slice(0, 1000),
    researchQuestions: (study.researchQuestions || []).slice(0, 10),
    ...(study.researchTradition ? { researchTradition: study.researchTradition } : {}),
    mixedMethodsDesign: (study.mixedMethodsDesign || 'Mixed-Methods Design').slice(0, 1200),
    language: study.language || 'en',
    privacyRegime: study.privacyConfig.regime,
    quantTargetN: Math.max(1, Number(study.samplingPlan?.quantTargetN) || 60),
    sharedClientEmails: cleanEmails,
    quantSummary: {
      totalSubmissions: quant.totalSubmissions,
      screenedInCount: quant.screenedInCount,
      screenedOutCount: quant.screenedOutCount,
      suppressedSubgroupCount: quant.suppressedSubgroupCount ?? 0,
      roleBreakdown: quant.roleBreakdown,
      companySizeBreakdown: quant.companySizeBreakdown,
      questionStats: cleanQuestionStats,
    },
    sentimentSummary: {
      positive: sentimentCounts.positive,
      neutral: sentimentCounts.neutral,
      negative: sentimentCounts.negative,
      scoredCount,
    },
    themesSummary,
    insightsSummary,
    limitationsNote,
  };
}

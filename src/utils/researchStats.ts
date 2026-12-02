import type { ResearchTradition, Submission, SurveyQuestion } from '../types/research';

export interface TraditionMeta {
  id: ResearchTradition;
  family: 'Mixed Methods' | 'Qualitative' | 'Quantitative';
  label: string;
  shortDesc: string;
  bestPracticeRule: string;
  defaultDesignStatement: string;
  defaultCollectionSequence: string;
  defaultAnalysisApproach: string;
}

export const RESEARCH_TRADITIONS: TraditionMeta[] = [
  {
    id: 'mixed_convergent',
    family: 'Mixed Methods',
    label: 'Numbers + Stories Together (Convergent)',
    shortDesc:
      'Collect rating scores and written interview answers at the same time, then compare them side-by-side to see where they agree or disagree.',
    bestPracticeRule:
      'Compare both numbers and written feedback side-by-side without letting overall averages hide minority viewpoints.',
    defaultDesignStatement:
      'Numbers + Stories Together: Collect structured survey scores and open-ended feedback in one session, then compare both side-by-side.',
    defaultCollectionSequence:
      'Single-session survey and open-ended Q&A prompts, tested with a quick pilot first.',
    defaultAnalysisApproach:
      'Review rating averages alongside grouped feedback themes and compare them side-by-side.',
  },
  {
    id: 'mixed_explanatory',
    family: 'Mixed Methods',
    label: 'Survey First, Follow-Up Interviews Second (Explanatory)',
    shortDesc:
      'Look at rating scores first, then follow up with people who gave very low or very high scores to understand why.',
    bestPracticeRule:
      'Use survey scores to pick who needs a closer follow-up rather than treating numbers and interviews separately.',
    defaultDesignStatement:
      'Survey First, Follow-Up Interviews Second: Measure rating scores first, then dig into written feedback from low-scoring groups to find root causes.',
    defaultCollectionSequence:
      'Step 1: Survey ratings -> Spot low vs. high scorers -> Step 2: Follow-up interview prompts.',
    defaultAnalysisApproach:
      'Compare group averages first, then explain score gaps using comments from those specific groups.',
  },
  {
    id: 'mixed_exploratory',
    family: 'Mixed Methods',
    label: 'Interviews First, Survey Second (Exploratory)',
    shortDesc:
      'Start with open-ended interviews to discover what matters most, then build a structured survey to see how widespread those views are.',
    bestPracticeRule:
      'Build your survey choices directly from what people actually raised in Step 1 interviews.',
    defaultDesignStatement:
      'Interviews First, Survey Second: Capture open-ended ideas first, then measure how common they are using survey ratings.',
    defaultCollectionSequence:
      'Step 1: Open interviews & notes -> Refine survey questions -> Step 2: Broader survey.',
    defaultAnalysisApproach:
      'Group interview topics into themes first, then check survey percentages and question consistency.',
  },
  {
    id: 'thematic_analysis',
    family: 'Qualitative',
    label: 'Theme Analysis (6-Step Guide)',
    shortDesc:
      'Spot, group, and explain recurring topics across open-ended survey answers and interview transcripts.',
    bestPracticeRule:
      'Follow the 6 steps: read all answers, tag key points, group tags into themes, double-check quotes, name each theme, and include differing opinions.',
    defaultDesignStatement:
      'Theme Analysis (6-Step Guide) with clear topic tags, theme summaries, and participant confirmation.',
    defaultCollectionSequence:
      'Open-ended Q&A and interview transcripts collected with clear privacy consent.',
    defaultAnalysisApproach:
      'Six-step theme review with bias notes, topic grouping, differing opinions, and participant confirmation.',
  },
  {
    id: 'grounded_theory',
    family: 'Qualitative',
    label: 'Build Ideas from Feedback (Grounded Theory)',
    shortDesc:
      'Let explanations grow straight from what respondents say by tagging, linking causes, and writing quick analysis notes as you go.',
    bestPracticeRule:
      'Keep comparing every new answer against earlier tags and jot down short notes whenever patterns shift.',
    defaultDesignStatement:
      'Build Ideas from Feedback (Grounded Theory) using step-by-step tagging and ongoing analysis notes.',
    defaultCollectionSequence:
      'Keep collecting interviews until new replies repeat the same ideas (saturation).',
    defaultAnalysisApproach:
      'Initial tags -> Link causes & conditions -> Pick the core takeaway supported by analysis notes.',
  },
  {
    id: 'ethnography_case',
    family: 'Qualitative',
    label: 'Case Study & Multi-Source Check (Triangulation)',
    shortDesc:
      'Study one client account or team in depth by comparing interviews, observation notes, and internal documents.',
    bestPracticeRule:
      'Back up findings by cross-checking at least two independent evidence types (such as interviews plus observation notes or decks).',
    defaultDesignStatement:
      'Case Study & Multi-Source Check comparing interviews, field notes, and organizational documents.',
    defaultCollectionSequence:
      'Gather multiple types of evidence within one clearly defined client or team setting.',
    defaultAnalysisApproach:
      'Cross-check findings across interview quotes, field observations, and internal documents.',
  },
  {
    id: 'phenomenology',
    family: 'Qualitative',
    label: 'Personal Experience Study (Phenomenology)',
    shortDesc:
      'Understand what a transition, product, or brand interaction truly feels like from the respondent’s own perspective.',
    bestPracticeRule:
      'Write down your own assumptions upfront so you set them aside and stay faithful to how people describe their own experience.',
    defaultDesignStatement:
      'Personal Experience Study focused on real stakeholder stories while setting researcher assumptions aside.',
    defaultCollectionSequence:
      'Open-ended experience questions and natural follow-up prompts.',
    defaultAnalysisApproach:
      'Set assumptions aside, group shared experiences, and verify summaries with participants.',
  },
  {
    id: 'quantitative_survey',
    family: 'Quantitative',
    label: 'Structured Survey & Group Comparisons',
    shortDesc:
      'Measure how common opinions are, compare customer groups fairly, and check that rating questions work well together.',
    bestPracticeRule:
      'Decide what you want to compare before looking at data, check question consistency (α ≥ 0.70), and use small-sample checks when groups are under 15.',
    defaultDesignStatement:
      'Structured Survey using clear rating scales, average/middle scores, consistency checks, and fair group comparisons.',
    defaultCollectionSequence:
      'Test run (3–5 people) -> Balanced group invitations -> Number checks and comparisons.',
    defaultAnalysisApproach:
      'Average, middle, and spread scores, question consistency check, and group comparisons.',
  },
];

function parseNumeric(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const match = val.match(/^(\d+(?:\.\d+)?)/);
    if (match) return Number(match[1]);
  }
  return null;
}

// Normal CDF approximation (Abramowitz & Stegun)
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804 * Math.exp((-z * z) / 2);
  const prob =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - prob : prob;
}

// Log-Gamma via Lanczos approximation
function logGamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) {
    x += p[i] / (z + i);
  }
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

// Regularized incomplete beta I_x(a, b) using continued fraction
function betacf(a: number, b: number, x: number): number {
  const maxIter = 120;
  const eps = 3e-7;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

function regularizedBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

// Regularized upper incomplete gamma Q(a, x) for Chi-square p-value
function upperGammaPValue(df: number, chiSq: number): number {
  if (chiSq <= 0 || df <= 0) return 1;
  const a = df / 2;
  const x = chiSq / 2;
  if (x < a + 1) {
    // Series for P(a, x), return 1 - P
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 120; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 3e-7) break;
    }
    const p = sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
    return Math.max(0, Math.min(1, 1 - p));
  }
  // Continued fraction for Q(a, x)
  let b = x + 1 - a;
  let c = 1 / 1e-30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 120; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 3e-7) break;
  }
  const q = Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
  return Math.max(0, Math.min(1, q));
}

function twoTailedTTestP(tAbs: number, df: number): number {
  if (df <= 0 || Number.isNaN(tAbs)) return 1;
  const x = df / (df + tAbs * tAbs);
  return Math.max(0, Math.min(1, regularizedBeta(df / 2, 0.5, x)));
}

function fTestPValue(fStat: number, df1: number, df2: number): number {
  if (fStat <= 0 || df1 <= 0 || df2 <= 0) return 1;
  const x = df2 / (df2 + df1 * fStat);
  return Math.max(0, Math.min(1, regularizedBeta(df2 / 2, df1 / 2, x)));
}

export interface CronbachItemDiagnostic {
  questionId: string;
  prompt: string;
  mean: number;
  variance: number;
  itemTotalCorrelation: number | null;
  alphaIfDeleted: number | null;
}

export interface CronbachResult {
  applicable: boolean;
  reason?: string;
  kItems: number;
  completeCases: number;
  alpha: number | null;
  rating: 'acceptable' | 'questionable' | 'poor' | 'insufficient';
  interpretation: string;
  items: CronbachItemDiagnostic[];
}

export function computeCronbachAlpha(
  questions: SurveyQuestion[],
  submissions: Submission[],
  selectedIds?: string[]
): CronbachResult {
  const numericQuestions = questions.filter(
    (q) =>
      (q.type === 'likert_5' || q.type === 'nps_10') &&
      (!selectedIds || selectedIds.length === 0 || selectedIds.includes(q.id))
  );

  if (numericQuestions.length < 2) {
    return {
      applicable: false,
      reason: 'Need at least 2 rating questions (1–5 or 0–10) to run a consistency check.',
      kItems: numericQuestions.length,
      completeCases: 0,
      alpha: null,
      rating: 'insufficient',
      interpretation: 'Add at least two rating questions about the same topic to check consistency.',
      items: [],
    };
  }

  const screened = submissions.filter((s) => s.screenedIn);
  const completeRows = screened
    .map((s) => numericQuestions.map((q) => parseNumeric(s.quantAnswers?.[q.id])))
    .filter((row): row is number[] => row.every((v) => v !== null));

  const n = completeRows.length;
  const k = numericQuestions.length;

  if (n < 3) {
    return {
      applicable: false,
      reason: `Need at least 3 complete responses across the ${k} selected questions (currently ${n}).`,
      kItems: k,
      completeCases: n,
      alpha: null,
      rating: 'insufficient',
      interpretation: 'Collect a few more complete answers before checking question consistency.',
      items: [],
    };
  }

  function calcAlpha(matrix: number[][]): number | null {
    const cols = matrix[0]?.length ?? 0;
    if (cols < 2 || matrix.length < 2) return null;
    const itemVars: number[] = [];
    for (let c = 0; c < cols; c++) {
      const vals = matrix.map((r) => r[c]);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const variance = vals.reduce((a, v) => a + (v - mean) ** 2, 0) / (vals.length - 1);
      itemVars.push(variance);
    }
    const totals = matrix.map((r) => r.reduce((a, b) => a + b, 0));
    const totalMean = totals.reduce((a, b) => a + b, 0) / totals.length;
    const totalVar = totals.reduce((a, v) => a + (v - totalMean) ** 2, 0) / (totals.length - 1);
    if (totalVar <= 0) return null;
    const sumItemVar = itemVars.reduce((a, b) => a + b, 0);
    const alphaVal = (cols / (cols - 1)) * (1 - sumItemVar / totalVar);
    return Math.round(alphaVal * 1000) / 1000;
  }

  const alpha = calcAlpha(completeRows);
  const totals = completeRows.map((r) => r.reduce((a, b) => a + b, 0));

  const items: CronbachItemDiagnostic[] = numericQuestions.map((q, colIdx) => {
    const vals = completeRows.map((r) => r[colIdx]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, v) => a + (v - mean) ** 2, 0) / (vals.length - 1);

    // Corrected item-total correlation (correlate item with sum of OTHER items)
    const restTotals = completeRows.map((r, rIdx) => totals[rIdx] - r[colIdx]);
    const restMean = restTotals.reduce((a, b) => a + b, 0) / restTotals.length;
    let num = 0;
    let denA = 0;
    let denB = 0;
    for (let i = 0; i < vals.length; i++) {
      const da = vals[i] - mean;
      const db = restTotals[i] - restMean;
      num += da * db;
      denA += da * da;
      denB += db * db;
    }
    const corr =
      denA > 0 && denB > 0 ? Math.round((num / Math.sqrt(denA * denB)) * 1000) / 1000 : null;

    let alphaIfDeleted: number | null = null;
    if (k >= 3) {
      const subMatrix = completeRows.map((r) => r.filter((_, ci) => ci !== colIdx));
      alphaIfDeleted = calcAlpha(subMatrix);
    }

    return {
      questionId: q.id,
      prompt: q.prompt,
      mean: Math.round(mean * 100) / 100,
      variance: Math.round(variance * 100) / 100,
      itemTotalCorrelation: corr,
      alphaIfDeleted,
    };
  });

  if (alpha === null) {
    return {
      applicable: false,
      reason: 'Every respondent gave identical total scores, so consistency cannot be measured yet.',
      kItems: k,
      completeCases: n,
      alpha: null,
      rating: 'insufficient',
      interpretation: 'Collect a wider mix of responses before checking question consistency.',
      items,
    };
  }

  const rating: CronbachResult['rating'] =
    alpha >= 0.7 ? 'acceptable' : alpha >= 0.6 ? 'questionable' : 'poor';

  const interpretation =
    alpha >= 0.7
      ? `Strong consistency (α = ${alpha.toFixed(2)}, above the 0.70 goal): these questions reliably measure the same topic.`
      : alpha >= 0.6
        ? `Borderline consistency (α = ${alpha.toFixed(2)}; aim for 0.70 or higher by adjusting questions with low item-match scores).`
        : `Low consistency (α = ${alpha.toFixed(2)}, below 0.60): respondents answered these questions differently—they may be measuring different topics or worded unevenly.`;

  return {
    applicable: true,
    kItems: k,
    completeCases: n,
    alpha,
    rating,
    interpretation,
    items,
  };
}

export interface GroupSummary {
  group: string;
  n: number;
  mean: number;
  median: number;
  sd: number;
}

export interface HypothesisTestResult {
  testKind: 'welch_t' | 'anova' | 'chi_square' | 'insufficient';
  parametricName: string;
  parametricStatistic: string;
  parametricPValue: number | null;
  nonParametricName?: string;
  nonParametricStatistic?: string;
  nonParametricPValue?: number | null;
  smallSampleFlag: boolean;
  recommendNonParametric: boolean;
  warnings: string[];
  conclusion: string;
  groups: GroupSummary[];
  contingencyRows?: { group: string; counts: Record<string, number>; total: number }[];
  contingencyCols?: string[];
}

function computeMedian(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function mannWhitneyU(a: number[], b: number[]): { u: number; p: number } {
  const combined = [
    ...a.map((v) => ({ v, grp: 0 })),
    ...b.map((v) => ({ v, grp: 1 })),
  ].sort((x, y) => x.v - y.v);

  const n = combined.length;
  const ranks = new Array<number>(n);
  let i = 0;
  let tieCorrectionSum = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && combined[j + 1].v === combined[i].v) j++;
    const avgRank = (i + 1 + (j + 1)) / 2;
    for (let k = i; k <= j; k++) ranks[k] = avgRank;
    const t = j - i + 1;
    if (t > 1) tieCorrectionSum += t ** 3 - t;
    i = j + 1;
  }

  let r1 = 0;
  for (let idx = 0; idx < n; idx++) {
    if (combined[idx].grp === 0) r1 += ranks[idx];
  }
  const n1 = a.length;
  const n2 = b.length;
  const u1 = r1 - (n1 * (n1 + 1)) / 2;
  const u2 = n1 * n2 - u1;
  const u = Math.min(u1, u2);
  const mu = (n1 * n2) / 2;
  const sigma = Math.sqrt(
    ((n1 * n2) / 12) * (n + 1 - tieCorrectionSum / Math.max(1, n * (n - 1)))
  );
  if (sigma <= 0) return { u, p: 1 };
  const z = (u - mu) / sigma;
  const p = 2 * normalCdf(-Math.abs(z));
  return { u: Math.round(u * 100) / 100, p: Math.max(0, Math.min(1, p)) };
}

function kruskalWallisH(groupsVals: number[][]): { h: number; df: number; p: number } {
  const combined = groupsVals
    .flatMap((vals, gIdx) => vals.map((v) => ({ v, gIdx })))
    .sort((x, y) => x.v - y.v);
  const n = combined.length;
  const ranks = new Array<number>(n);
  let i = 0;
  let tieCorrection = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && combined[j + 1].v === combined[i].v) j++;
    const avgRank = (i + 1 + (j + 1)) / 2;
    for (let k = i; k <= j; k++) ranks[k] = avgRank;
    const t = j - i + 1;
    if (t > 1) tieCorrection += t ** 3 - t;
    i = j + 1;
  }
  const rankSums = new Array<number>(groupsVals.length).fill(0);
  combined.forEach((item, idx) => {
    rankSums[item.gIdx] += ranks[idx];
  });

  let sumSq = 0;
  groupsVals.forEach((vals, gIdx) => {
    if (vals.length > 0) {
      sumSq += (rankSums[gIdx] ** 2) / vals.length;
    }
  });
  let h = (12 / (n * (n + 1))) * sumSq - 3 * (n + 1);
  const denom = 1 - tieCorrection / Math.max(1, n ** 3 - n);
  if (denom > 0) h = h / denom;
  const df = groupsVals.length - 1;
  const p = upperGammaPValue(df, Math.max(0, h));
  return { h: Math.round(h * 1000) / 1000, df, p };
}

export function runHypothesisTest(
  questions: SurveyQuestion[],
  submissions: Submission[],
  outcomeQuestionId: string,
  groupByKey: string
): HypothesisTestResult {
  const screened = submissions.filter((s) => s.screenedIn);
  const outcomeQ = questions.find((q) => q.id === outcomeQuestionId);

  function extractGroupLabel(s: Submission): string {
    if (groupByKey === '__role__') return s.respondentMeta?.role?.trim() || 'Unspecified';
    if (groupByKey === '__companySize__') return s.respondentMeta?.companySize?.trim() || 'Unspecified';
    const raw = s.quantAnswers?.[groupByKey];
    if (Array.isArray(raw)) return raw[0] ? String(raw[0]) : 'Unspecified';
    return raw !== undefined && raw !== null && String(raw).trim() !== ''
      ? String(raw).trim()
      : 'Unspecified';
  }

  if (!outcomeQ) {
    return {
      testKind: 'insufficient',
      parametricName: 'Select a question to compare',
      parametricStatistic: '—',
      parametricPValue: null,
      smallSampleFlag: true,
      recommendNonParametric: true,
      warnings: ['Choose a survey question and a group (such as Company Size or Role) to compare.'],
      conclusion: 'No question selected yet.',
      groups: [],
    };
  }

  if (outcomeQ.type === 'single_choice') {
    const rowMap = new Map<string, Record<string, number>>();
    const colSet = new Set<string>();
    screened.forEach((s) => {
      const grp = extractGroupLabel(s);
      const ans = String(s.quantAnswers?.[outcomeQ.id] ?? '').trim();
      if (!ans || grp === 'Unspecified') return;
      colSet.add(ans);
      const counts = rowMap.get(grp) ?? {};
      counts[ans] = (counts[ans] ?? 0) + 1;
      rowMap.set(grp, counts);
    });

    const groupsArr = Array.from(rowMap.keys());
    const colsArr = Array.from(colSet);
    if (groupsArr.length < 2 || colsArr.length < 2) {
      return {
        testKind: 'insufficient',
        parametricName: 'Group Choice Check (Chi-Square)',
        parametricStatistic: '—',
        parametricPValue: null,
        smallSampleFlag: true,
        recommendNonParametric: true,
        warnings: ['Need at least 2 groups and 2 different answers chosen before comparing groups.'],
        conclusion: 'Not enough variety across groups yet.',
        groups: [],
      };
    }

    const rowTotals = groupsArr.map((g) =>
      colsArr.reduce((acc, c) => acc + (rowMap.get(g)?.[c] ?? 0), 0)
    );
    const colTotals = colsArr.map((c) =>
      groupsArr.reduce((acc, g) => acc + (rowMap.get(g)?.[c] ?? 0), 0)
    );
    const grandTotal = rowTotals.reduce((a, b) => a + b, 0);

    let chiSq = 0;
    let smallExpectedCells = 0;
    groupsArr.forEach((g, rIdx) => {
      colsArr.forEach((c, cIdx) => {
        const obs = rowMap.get(g)?.[c] ?? 0;
        const exp = (rowTotals[rIdx] * colTotals[cIdx]) / Math.max(1, grandTotal);
        if (exp < 5) smallExpectedCells++;
        if (exp > 0) chiSq += ((obs - exp) ** 2) / exp;
      });
    });

    const df = (groupsArr.length - 1) * (colsArr.length - 1);
    const p = upperGammaPValue(df, chiSq);
    const warnings: string[] = [];
    if (grandTotal < 30) warnings.push(`Total answers (n = ${grandTotal}) are under 30, so treat this as an early clue.`);
    if (smallExpectedCells > 0) {
      warnings.push(
        `${smallExpectedCells} table cell(s) have fewer than 5 expected answers; read this check cautiously until more responses arrive.`
      );
    }

    return {
      testKind: 'chi_square',
      parametricName: 'Group Choice Check (Chi-Square χ²)',
      parametricStatistic: `χ²(${df}) = ${chiSq.toFixed(3)}`,
      parametricPValue: p,
      smallSampleFlag: grandTotal < 30 || smallExpectedCells > 0,
      recommendNonParametric: false,
      warnings,
      conclusion:
        p < 0.05
          ? `Real difference found between ${groupByKey.replace(/__/g, '')} and "${outcomeQ.prompt.slice(0, 48)}..." (p = ${p.toFixed(4)}, unlikely to be random luck).`
          : `No clear difference found across groups yet (p = ${p.toFixed(4)} — could be random variation).`,
      groups: [],
      contingencyRows: groupsArr.map((g, idx) => ({
        group: g,
        counts: rowMap.get(g) ?? {},
        total: rowTotals[idx],
      })),
      contingencyCols: colsArr,
    };
  }

  // Numeric outcome (likert_5 or nps_10)
  const grouped = new Map<string, number[]>();
  screened.forEach((s) => {
    const grp = extractGroupLabel(s);
    const val = parseNumeric(s.quantAnswers?.[outcomeQ.id]);
    if (val === null || grp === 'Unspecified') return;
    const arr = grouped.get(grp) ?? [];
    arr.push(val);
    grouped.set(grp, arr);
  });

  const validEntries = Array.from(grouped.entries()).filter(([, vals]) => vals.length >= 2);
  if (validEntries.length < 2) {
    return {
      testKind: 'insufficient',
      parametricName: 'Group Comparison',
      parametricStatistic: '—',
      parametricPValue: null,
      smallSampleFlag: true,
      recommendNonParametric: true,
      warnings: [
        'Need at least 2 groups with 2 or more ratings each to compare them.',
      ],
      conclusion: 'Collect more responses across groups or pick another grouping option.',
      groups: [],
    };
  }

  const groupSummaries: GroupSummary[] = validEntries.map(([group, vals]) => {
    const sorted = [...vals].sort((a, b) => a - b);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd =
      vals.length > 1
        ? Math.sqrt(vals.reduce((a, v) => a + (v - mean) ** 2, 0) / (vals.length - 1))
        : 0;
    return {
      group,
      n: vals.length,
      mean: Math.round(mean * 100) / 100,
      median: Math.round(computeMedian(sorted) * 100) / 100,
      sd: Math.round(sd * 100) / 100,
    };
  });

  const minGroupN = Math.min(...validEntries.map(([, v]) => v.length));
  const totalN = validEntries.reduce((acc, [, v]) => acc + v.length, 0);
  const smallSampleFlag = totalN < 30 || minGroupN < 15;
  const warnings: string[] = [];
  if (minGroupN < 15) {
    warnings.push(
      `Smallest group has only ${minGroupN} replies (under 15). Use the Small-Sample Check on the right instead of standard averages.`
    );
  }
  if (totalN < 30) {
    warnings.push(`Total answers (n = ${totalN}) are under 30; treat these group checks as early signals only.`);
  }

  if (validEntries.length === 2) {
    const a = validEntries[0][1];
    const b = validEntries[1][1];
    const mA = a.reduce((x, y) => x + y, 0) / a.length;
    const mB = b.reduce((x, y) => x + y, 0) / b.length;
    const vA = a.reduce((acc, x) => acc + (x - mA) ** 2, 0) / Math.max(1, a.length - 1);
    const vB = b.reduce((acc, x) => acc + (x - mB) ** 2, 0) / Math.max(1, b.length - 1);
    const se = Math.sqrt(vA / a.length + vB / b.length);
    const tStat = se > 0 ? (mA - mB) / se : 0;
    const dfNum = (vA / a.length + vB / b.length) ** 2;
    const dfDen =
      ((vA / a.length) ** 2) / Math.max(1, a.length - 1) +
      ((vB / b.length) ** 2) / Math.max(1, b.length - 1);
    const df = dfDen > 0 ? dfNum / dfDen : a.length + b.length - 2;
    const pParam = se > 0 ? twoTailedTTestP(Math.abs(tStat), df) : 1;

    const mw = mannWhitneyU(a, b);
    const activeP = smallSampleFlag ? mw.p : pParam;

    return {
      testKind: 'welch_t',
      parametricName: 'Standard Two-Group Check (Welch’s t-test)',
      parametricStatistic: `t(${df.toFixed(1)}) = ${tStat.toFixed(3)}`,
      parametricPValue: pParam,
      nonParametricName: 'Small-Sample Check (Mann–Whitney U)',
      nonParametricStatistic: `U = ${mw.u}`,
      nonParametricPValue: mw.p,
      smallSampleFlag,
      recommendNonParametric: smallSampleFlag,
      warnings,
      conclusion:
        activeP < 0.05
          ? `Real gap between "${validEntries[0][0]}" and "${validEntries[1][0]}" (p = ${activeP.toFixed(4)}, unlikely to be random luck).`
          : `No clear gap between groups yet (${smallSampleFlag ? 'Small-Sample Check' : 'Standard Check'} p = ${activeP.toFixed(4)}).`,
      groups: groupSummaries,
    };
  }

  // >= 3 groups: One-Way ANOVA + Kruskal-Wallis H
  const allVals = validEntries.flatMap(([, v]) => v);
  const grandMean = allVals.reduce((x, y) => x + y, 0) / allVals.length;
  let ssBetween = 0;
  let ssWithin = 0;
  validEntries.forEach(([, vals]) => {
    const gMean = vals.reduce((x, y) => x + y, 0) / vals.length;
    ssBetween += vals.length * (gMean - grandMean) ** 2;
    ssWithin += vals.reduce((acc, v) => acc + (v - gMean) ** 2, 0);
  });
  const df1 = validEntries.length - 1;
  const df2 = allVals.length - validEntries.length;
  const msBetween = ssBetween / Math.max(1, df1);
  const msWithin = ssWithin / Math.max(1, df2);
  const fStat = msWithin > 0 ? msBetween / msWithin : 0;
  const pAnova = msWithin > 0 ? fTestPValue(fStat, df1, df2) : 1;

  const kw = kruskalWallisH(validEntries.map(([, v]) => v));
  const activeP = smallSampleFlag ? kw.p : pAnova;

  return {
    testKind: 'anova',
    parametricName: 'Standard Multi-Group Check (One-Way ANOVA)',
    parametricStatistic: `F(${df1}, ${df2}) = ${fStat.toFixed(3)}`,
    parametricPValue: pAnova,
    nonParametricName: 'Small-Sample Multi-Group Check (Kruskal–Wallis H)',
    nonParametricStatistic: `H(${kw.df}) = ${kw.h}`,
    nonParametricPValue: kw.p,
    smallSampleFlag,
    recommendNonParametric: smallSampleFlag,
    warnings,
    conclusion:
      activeP < 0.05
        ? `At least one of the ${validEntries.length} groups scored clearly differently (p = ${activeP.toFixed(4)}, unlikely to be random luck).`
        : `No clear difference across the ${validEntries.length} groups yet (${smallSampleFlag ? 'Small-Sample Check' : 'ANOVA'} p = ${activeP.toFixed(4)}).`,
    groups: groupSummaries,
  };
}

export function calculateRecommendedSampleSize(
  populationSize: number,
  confidenceLevel: 90 | 95 | 99,
  marginOfErrorPct: number
): { requiredN: number; strategyHint: string } {
  const zMap: Record<90 | 95 | 99, number> = {
    90: 1.645,
    95: 1.96,
    99: 2.576,
  };
  const z = zMap[confidenceLevel];
  const e = Math.max(0.01, marginOfErrorPct / 100);
  const p = 0.5; // Maximum conservative variance
  const n0 = (z * z * p * (1 - p)) / (e * e);

  const finiteN =
    populationSize > 0
      ? Math.ceil(n0 / (1 + (n0 - 1) / populationSize))
      : Math.ceil(n0);

  const strategyHint =
    populationSize > 0 && populationSize <= 120
      ? 'Small total group: invite everyone if you can, or make sure every key account is included.'
      : finiteN >= 200
        ? 'Invite a balanced mix across company sizes and decision-maker roles so results reflect the whole group.'
        : 'Invite key buyer roles across your priority segments, and note that results reflect the contacts reached rather than the entire market.';

  return { requiredN: Math.max(10, finiteN), strategyHint };
}

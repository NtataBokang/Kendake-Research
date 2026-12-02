import type { Submission, SurveyQuestion } from '../types/research';

export interface QuestionStat {
  questionId: string;
  prompt: string;
  type: SurveyQuestion['type'];
  answeredCount: number;
  missingCount: number;
  missingRatePct: number;
  mean?: number;
  median?: number;
  stdDev?: number;
  min?: number;
  max?: number;
  npsScore?: number;
  distribution: { label: string; count: number; pct: number }[];
}

export interface CrossTabRow {
  segment: string;
  count: number;
  avgValue: number | null;
}

export interface QuantSummary {
  totalSubmissions: number;
  screenedInCount: number;
  screenedOutCount: number;
  suppressedSubgroupCount?: number;
  smallSampleWarning: boolean;
  questionStats: QuestionStat[];
  roleBreakdown: { role: string; count: number; pct: number }[];
  companySizeBreakdown: { size: string; count: number; pct: number }[];
  npsByCompanySize: CrossTabRow[];
}

function parseNumericValue(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const match = val.match(/^(\d+(?:\.\d+)?)/);
    if (match) return Number(match[1]);
  }
  return null;
}

export function computeQuantSummary(
  questions: SurveyQuestion[],
  submissions: Submission[]
): QuantSummary {
  const screenedIn = submissions.filter((s) => s.screenedIn);
  const totalSubmissions = submissions.length;
  const screenedInCount = screenedIn.length;
  const screenedOutCount = totalSubmissions - screenedInCount;

  const questionStats: QuestionStat[] = questions.map((q) => {
    const rawAnswers = screenedIn.map((s) => s.quantAnswers?.[q.id]);
    const validAnswers = rawAnswers.filter((a) => {
      if (a === undefined || a === null || a === '') return false;
      if (Array.isArray(a) && a.length === 0) return false;
      return true;
    });
    const answeredCount = validAnswers.length;
    const missingCount = screenedInCount - answeredCount;
    const missingRatePct =
      screenedInCount > 0 ? Math.round((missingCount / screenedInCount) * 1000) / 10 : 0;

    if (q.type === 'open_text') {
      return {
        questionId: q.id,
        prompt: q.prompt,
        type: q.type,
        answeredCount,
        missingCount,
        missingRatePct,
        distribution: [],
      };
    }

    if (q.type === 'likert_5' || q.type === 'nps_10') {
      const nums = validAnswers
        .map(parseNumericValue)
        .filter((n): n is number => n !== null);
      const sorted = [...nums].sort((a, b) => a - b);
      const mean =
        nums.length > 0
          ? Math.round((nums.reduce((acc, v) => acc + v, 0) / nums.length) * 100) / 100
          : undefined;
      const median =
        sorted.length > 0
          ? sorted.length % 2 === 1
            ? sorted[Math.floor(sorted.length / 2)]
            : Math.round(((sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) * 100) / 100
          : undefined;
      const stdDev =
        nums.length > 1 && mean !== undefined
          ? Math.round(
              Math.sqrt(
                nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (nums.length - 1)
              ) * 100
            ) / 100
          : undefined;

      let npsScore: number | undefined;
      if (q.type === 'nps_10' && nums.length > 0) {
        const promoters = nums.filter((n) => n >= 9).length;
        const detractors = nums.filter((n) => n <= 6).length;
        npsScore = Math.round(((promoters - detractors) / nums.length) * 100);
      }

      const counts = new Map<string, number>();
      q.options.forEach((opt) => counts.set(opt, 0));
      validAnswers.forEach((ans) => {
        const key = String(ans);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      });

      const distribution = Array.from(counts.entries()).map(([label, count]) => ({
        label,
        count,
        pct: answeredCount > 0 ? Math.round((count / answeredCount) * 1000) / 10 : 0,
      }));

      return {
        questionId: q.id,
        prompt: q.prompt,
        type: q.type,
        answeredCount,
        missingCount,
        missingRatePct,
        mean,
        median,
        stdDev,
        min: sorted.length > 0 ? sorted[0] : undefined,
        max: sorted.length > 0 ? sorted[sorted.length - 1] : undefined,
        npsScore,
        distribution,
      };
    }

    const counts = new Map<string, number>();
    q.options.forEach((opt) => counts.set(opt, 0));
    validAnswers.forEach((ans) => {
      if (Array.isArray(ans)) {
        ans.forEach((item) => {
          const k = String(item);
          counts.set(k, (counts.get(k) ?? 0) + 1);
        });
      } else {
        const k = String(ans);
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
    });

    const distribution = Array.from(counts.entries()).map(([label, count]) => ({
      label,
      count,
      pct: answeredCount > 0 ? Math.round((count / answeredCount) * 1000) / 10 : 0,
    }));

    return {
      questionId: q.id,
      prompt: q.prompt,
      type: q.type,
      answeredCount,
      missingCount,
      missingRatePct,
      distribution,
    };
  });

  const roleCounts = new Map<string, number>();
  const sizeCounts = new Map<string, number>();
  screenedIn.forEach((s) => {
    const role = s.respondentMeta?.role?.trim() || 'Unspecified';
    const size = s.respondentMeta?.companySize?.trim() || 'Unspecified';
    roleCounts.set(role, (roleCounts.get(role) ?? 0) + 1);
    sizeCounts.set(size, (sizeCounts.get(size) ?? 0) + 1);
  });

  const roleBreakdown = Array.from(roleCounts.entries()).map(([role, count]) => ({
    role,
    count,
    pct: screenedInCount > 0 ? Math.round((count / screenedInCount) * 1000) / 10 : 0,
  }));

  const companySizeBreakdown = Array.from(sizeCounts.entries()).map(([size, count]) => ({
    size,
    count,
    pct: screenedInCount > 0 ? Math.round((count / screenedInCount) * 1000) / 10 : 0,
  }));

  const primaryNumericQ =
    questions.find((q) => q.type === 'nps_10') ??
    questions.find((q) => q.type === 'likert_5');

  const npsByCompanySize: CrossTabRow[] = [];
  if (primaryNumericQ) {
    const grouped = new Map<string, number[]>();
    screenedIn.forEach((s) => {
      const seg = s.respondentMeta?.companySize?.trim() || 'Unspecified';
      const val = parseNumericValue(s.quantAnswers?.[primaryNumericQ.id]);
      const arr = grouped.get(seg) ?? [];
      if (val !== null) arr.push(val);
      grouped.set(seg, arr);
    });
    grouped.forEach((vals, segment) => {
      const totalInSeg = screenedIn.filter(
        (s) => (s.respondentMeta?.companySize?.trim() || 'Unspecified') === segment
      ).length;
      npsByCompanySize.push({
        segment,
        count: totalInSeg,
        avgValue:
          vals.length > 0
            ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100
            : null,
      });
    });
  }

  return {
    totalSubmissions,
    screenedInCount,
    screenedOutCount,
    suppressedSubgroupCount: 0,
    smallSampleWarning: screenedInCount < 30,
    questionStats,
    roleBreakdown,
    companySizeBreakdown,
    npsByCompanySize,
  };
}

export function suppressSmallSubgroups(
  summary: QuantSummary,
  minCellSize = 5
): QuantSummary {
  if (summary.screenedInCount < minCellSize) {
    const suppressedCount =
      summary.roleBreakdown.length + summary.companySizeBreakdown.length;
    return {
      ...summary,
      suppressedSubgroupCount: suppressedCount,
      roleBreakdown: [],
      companySizeBreakdown: [],
      npsByCompanySize: [],
    };
  }

  let suppressedTotal = 0;

  const safeRoles = summary.roleBreakdown.filter((r) => {
    if (r.count < minCellSize) {
      suppressedTotal += 1;
      return false;
    }
    return true;
  });

  // Prevent residual single-group inference: if only 1 cell was suppressed, also suppress the next smallest cell if its count < minCellSize * 2
  const hiddenRoleCount = summary.roleBreakdown.length - safeRoles.length;
  if (hiddenRoleCount === 1 && safeRoles.length > 0) {
    const smallest = [...safeRoles].sort((a, b) => a.count - b.count)[0];
    if (smallest.count < minCellSize * 2) {
      const idx = safeRoles.findIndex((r) => r.role === smallest.role);
      if (idx >= 0) {
        safeRoles.splice(idx, 1);
        suppressedTotal += 1;
      }
    }
  }

  const safeSizes = summary.companySizeBreakdown.filter((c) => {
    if (c.count < minCellSize) {
      suppressedTotal += 1;
      return false;
    }
    return true;
  });

  const hiddenSizeCount = summary.companySizeBreakdown.length - safeSizes.length;
  if (hiddenSizeCount === 1 && safeSizes.length > 0) {
    const smallest = [...safeSizes].sort((a, b) => a.count - b.count)[0];
    if (smallest.count < minCellSize * 2) {
      const idx = safeSizes.findIndex((c) => c.size === smallest.size);
      if (idx >= 0) {
        safeSizes.splice(idx, 1);
        suppressedTotal += 1;
      }
    }
  }

  const safeCrossTabs = summary.npsByCompanySize.filter(
    (row) => row.count >= minCellSize
  );

  return {
    ...summary,
    suppressedSubgroupCount: suppressedTotal,
    roleBreakdown: safeRoles,
    companySizeBreakdown: safeSizes,
    npsByCompanySize: safeCrossTabs,
  };
}


import type { Study, SurveyQuestion } from '../types/research';

export interface LinterFinding {
  id: string;
  targetType: 'question' | 'scale' | 'ethics';
  questionId?: string;
  questionNumber?: number;
  severity: 'error' | 'warning' | 'info';
  rule: string;
  message: string;
  suggestion: string;
}

export interface InstrumentAuditSummary {
  findings: LinterFinding[];
  wordingIssuesCount: number;
  ethicsComplete: boolean;
  ethicsScoreLabel: string;
}

export interface ValidatedQuestionTemplate {
  id: string;
  construct: string;
  sourceNote: string;
  question: Omit<SurveyQuestion, 'id'>;
}

export const VALIDATED_QUESTION_BANK: ValidatedQuestionTemplate[] = [
  {
    id: 'bank_ces',
    construct: 'Ease of Use (Customer Effort)',
    sourceNote: 'Standard 1–5 ease rating',
    question: {
      prompt: 'How easy was it for you to complete your interaction with our organization?',
      type: 'likert_5',
      options: [
        '1 - Very difficult',
        '2 - Difficult',
        '3 - Neutral',
        '4 - Easy',
        '5 - Very easy',
      ],
      required: true,
      routingNote: 'Standard 1–5 ease rating with neutral middle option.',
      analysisNote: 'Track Average, Middle score, and % picking 4 or 5.',
    },
  },
  {
    id: 'bank_nps',
    construct: 'Recommendation Score (NPS)',
    sourceNote: 'Standard 0–10 loyalty rating',
    question: {
      prompt:
        'How likely are you to recommend our organization to a colleague or peer? (0 = Not at all likely, 10 = Extremely likely)',
      type: 'nps_10',
      options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      required: true,
      routingNote: 'Standard 0–10 recommendation rating.',
      analysisNote: '% Fans (9–10) minus % Unhappy (0–6).',
    },
  },
  {
    id: 'bank_brand_trust',
    construct: 'Brand Trust Rating',
    sourceNote: 'Standard brand trust statement',
    question: {
      prompt: 'I trust this brand to deliver consistently on its commitments.',
      type: 'likert_5',
      options: [
        '1 - Strongly disagree',
        '2 - Disagree',
        '3 - Neutral',
        '4 - Agree',
        '5 - Strongly agree',
      ],
      required: true,
      routingNote: 'Pair with another trust question to check consistency.',
      analysisNote: 'Check question consistency (α ≥ 0.70) if using multiple trust items.',
    },
  },
  {
    id: 'bank_brand_clarity',
    construct: 'Brand Clarity (Standing Out)',
    sourceNote: 'Simple positioning clarity item',
    question: {
      prompt: 'This brand’s positioning clearly explains how it differs from alternatives.',
      type: 'likert_5',
      options: [
        '1 - Strongly disagree',
        '2 - Disagree',
        '3 - Neutral',
        '4 - Agree',
        '5 - Strongly agree',
      ],
      required: true,
      routingNote: 'Single-topic clarity rating.',
      analysisNote: 'Track % choosing 4 or 5 and compare across buyer groups.',
    },
  },
  {
    id: 'bank_sus_ease',
    construct: 'System Ease of Use',
    sourceNote: 'Standard usability rating',
    question: {
      prompt: 'I thought the system or experience was easy to use.',
      type: 'likert_5',
      options: [
        '1 - Strongly disagree',
        '2 - Disagree',
        '3 - Neutral',
        '4 - Agree',
        '5 - Strongly agree',
      ],
      required: true,
      routingNote: 'Core ease-of-use rating.',
      analysisNote: 'Track % choosing 4 or 5 and average rating.',
    },
  },
  {
    id: 'bank_enps',
    construct: 'Employee Recommendation (eNPS)',
    sourceNote: 'Standard 0–10 anonymous staff loyalty rating',
    question: {
      prompt:
        'How likely are you to recommend this organization as a place to work? (0 = Not at all likely, 10 = Extremely likely)',
      type: 'nps_10',
      options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      required: true,
      routingNote: 'Best used with Anonymous ID codes turned on.',
      analysisNote: 'Only show subgroup scores when 5 or more people answered.',
    },
  },
];

const LEADING_WORDS = [
  'amazing',
  'awesome',
  'terrible',
  'horrible',
  'obviously',
  'clearly better',
  "don't you agree",
  'wouldn’t you agree',
  'superior',
  'inferior',
  'always',
  'never',
];

const VAGUE_QUANTIFIERS = ['frequently', 'regularly', 'often', 'recently', 'occasionally'];

export function lintSingleQuestion(q: SurveyQuestion, qNumber: number): LinterFinding[] {
  const findings: LinterFinding[] = [];
  const lower = q.prompt.toLowerCase();

  // 1. Double-barreled detection (" and " or " or " joining distinct concepts)
  if (
    /\b(and|or)\b/.test(lower) &&
    !/select all that apply/i.test(q.prompt) &&
    !/0\s*=\s*not at all/i.test(q.prompt) &&
    (q.type === 'likert_5' || q.type === 'nps_10')
  ) {
    // Check for classic dual-attribute pairs like "clear and trustworthy" or "fast and reliable"
    const dualMatch = lower.match(
      /\b(clear|easy|fast|useful|trustworthy|accurate|affordable|transparent|credible|relevant|engaging|intuitive|reliable)\s+(and|or)\s+(clear|easy|fast|useful|trustworthy|accurate|affordable|transparent|credible|relevant|engaging|intuitive|reliable|differentiated|compelling|consistent)/i
    );
    if (dualMatch) {
      findings.push({
        id: `lint_db_${q.id}`,
        targetType: 'question',
        questionId: q.id,
        questionNumber: qNumber,
        severity: 'warning',
        rule: 'Two Questions Combined Into One',
        message: `Q${qNumber} asks about two different things at once ("${dualMatch[0]}").`,
        suggestion:
          'Split into two separate questions so respondents are not forced to rate two different ideas with one number.',
      });
    }
  }

  // 2. Leading or loaded language
  const hitLeading = LEADING_WORDS.find((w) => lower.includes(w));
  if (hitLeading) {
    findings.push({
      id: `lint_lead_${q.id}`,
      targetType: 'question',
      questionId: q.id,
      questionNumber: qNumber,
      severity: 'warning',
      rule: 'Nudging / Leading Phrasing',
      message: `Q${qNumber} uses strong or leading wording ("${hitLeading}").`,
      suggestion: 'Use neutral wording (for example, "How would you rate..." or "How much do you agree...").',
    });
  }

  // 3. Vague quantifiers without a concrete timeframe
  const hitVague = VAGUE_QUANTIFIERS.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(lower));
  if (hitVague && !/\b(day|week|month|quarter|year|\d+\s*(days|weeks|months))\b/i.test(lower)) {
    findings.push({
      id: `lint_vague_${q.id}`,
      targetType: 'question',
      questionId: q.id,
      questionNumber: qNumber,
      severity: 'info',
      rule: 'Unclear Timeframe',
      message: `Q${qNumber} uses "${hitVague}" without saying which time period you mean.`,
      suggestion: 'Add a clear timeframe (for example, "in the past 30 days" or "during your last 3 projects").',
    });
  }

  // 4. Scale midpoint & mutually exclusive option checks
  if (q.type === 'likert_5') {
    if (q.options.length % 2 === 0 || q.options.length < 5) {
      findings.push({
        id: `lint_scale_${q.id}`,
        targetType: 'scale',
        questionId: q.id,
        questionNumber: qNumber,
        severity: 'warning',
        rule: 'Uneven Rating Scale / Missing Neutral Option',
        message: `Q${qNumber} has ${q.options.length} choices. Use an odd-numbered scale (5 or 7 choices) with a neutral middle option.`,
        suggestion: 'Use a 5-point scale (1–5) with a clear neutral middle ("3 - Neutral").',
      });
    }
  }

  if (q.type === 'single_choice' || q.type === 'multi_select') {
    const normalized = q.options.map((o) => o.trim().toLowerCase()).filter(Boolean);
    const unique = new Set(normalized);
    if (unique.size !== normalized.length) {
      findings.push({
        id: `lint_dup_${q.id}`,
        targetType: 'scale',
        questionId: q.id,
        questionNumber: qNumber,
        severity: 'error',
        rule: 'Duplicate Answer Choices',
        message: `Q${qNumber} repeats the same answer choice.`,
        suggestion: 'Make sure every option is distinct and does not overlap.',
      });
    }
    if (normalized.length < 2) {
      findings.push({
        id: `lint_few_${q.id}`,
        targetType: 'scale',
        questionId: q.id,
        questionNumber: qNumber,
        severity: 'error',
        rule: 'Too Few Answer Choices',
        message: `Q${qNumber} needs at least 2 answer choices.`,
        suggestion: 'Add distinct choices or include a "None / Not applicable" option.',
      });
    }
  }

  return findings;
}

export function auditSurveyInstrument(study: Study): InstrumentAuditSummary {
  const findings: LinterFinding[] = [];

  study.surveyQuestions.forEach((q, idx) => {
    findings.push(...lintSingleQuestion(q, idx + 1));
  });

  // POPIA & Research Ethics Completeness Checks
  let ethicsChecksPassed = 0;
  const totalEthicsChecks = 4;

  // 1. Consent text & version
  if (study.privacyConfig.consentText.trim().length >= 40 && study.privacyConfig.consentVersion.trim()) {
    ethicsChecksPassed++;
  } else {
    findings.push({
      id: 'ethics_consent',
      targetType: 'ethics',
      severity: 'error',
      rule: 'Privacy Consent Details',
      message: 'Consent notice is too short or missing a version label.',
      suggestion: 'Clearly explain why you are collecting answers, how they are used, how long you keep them, and how people can delete them.',
    });
  }

  // 2. Contact / Information Officer email
  if (study.privacyConfig.contactEmail && study.privacyConfig.contactEmail.includes('@')) {
    ethicsChecksPassed++;
  } else {
    findings.push({
      id: 'ethics_contact',
      targetType: 'ethics',
      severity: 'warning',
      rule: 'Privacy Contact Email',
      message: 'No valid privacy contact email is listed.',
      suggestion: 'Add a working contact email so respondents can ask to see, fix, or delete their answers.',
    });
  }

  // 3. Data minimization check
  if (!study.privacyConfig.anonymizeResponses && study.privacyConfig.collectOptionalEmail) {
    findings.push({
      id: 'ethics_minimization',
      targetType: 'ethics',
      severity: 'warning',
      rule: 'Only Collect What You Need',
      message: 'This study collects optional emails while Anonymous ID codes are turned off.',
      suggestion:
        'Turn on "Anonymous ID codes" and turn off email collection unless follow-up contact is truly needed.',
    });
  } else {
    ethicsChecksPassed++;
  }

  // 4. Retention limit & collection window
  if (study.privacyConfig.retentionDays >= 30 && study.privacyConfig.retentionDays <= 1095 && Boolean(study.endDate)) {
    ethicsChecksPassed++;
  } else {
    findings.push({
      id: 'ethics_retention',
      targetType: 'ethics',
      severity: 'info',
      rule: 'Data Keep Limit & End Date',
      message: !study.endDate
        ? 'Study has no closing End Date set.'
        : 'Data retention limit is set longer than 3 years (1,095 days).',
      suggestion: 'Set a clear End Date and keep data only as long as needed under POPIA/GDPR.',
    });
  }

  const wordingIssuesCount = findings.filter(
    (f) => f.targetType === 'question' || f.targetType === 'scale'
  ).length;

  return {
    findings,
    wordingIssuesCount,
    ethicsComplete: ethicsChecksPassed === totalEthicsChecks,
    ethicsScoreLabel: `${ethicsChecksPassed} / ${totalEthicsChecks} checks passed`,
  };
}

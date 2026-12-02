import { buildPrivacyConfig } from './privacyRegimes';
import type { PrivacyRegime, Study } from '../types/research';

export function createStarterBrandStudy(
  workspaceId: string,
  workspaceName: string,
  ownerId: string,
  regime: PrivacyRegime,
  controllerName: string,
  contactEmail: string
): Omit<Study, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    workspaceId,
    ownerId,
    title: 'Enterprise Brand Positioning & Creative Resonance Study',
    clientName: workspaceName,
    status: 'active',
    goal: 'Evaluate how B2B corporate decision-makers perceive our current brand positioning, visual identity, and creative messaging, and quantify which value propositions drive shortlist consideration.',
    decisionContext: 'Inform Q1 brand refresh, creative campaign hierarchy, and enterprise pitch deck messaging.',
    mixedMethodsDesign:
      'Convergent Parallel Mixed-Methods Design (QUAN + QUAL): Collect structured quantitative brand perception metrics alongside guided qualitative Q&A narratives in a single participant session, then triangulate drivers and friction points.',
    samplingPlan: {
      targetPopulation: 'B2B corporate marketing, brand, procurement, and executive decision-makers (companies with 50+ employees).',
      quantTargetN: 60,
      qualTargetN: 20,
      strategy: 'Purposive corporate outreach stratified by company size (Mid-Market vs. Enterprise) and decision role.',
      caveats:
        'Non-probability corporate convenience sample; findings indicate directional patterns among engaged stakeholders rather than universal market prevalence.',
    },
    researchQuestions: [
      'RQ1: How clearly do corporate buyers understand our core brand differentiation compared with category peers?',
      'RQ2: Which creative messaging angles and proof points correlate most strongly with shortlist likelihood (NPS / Consideration)?',
      'RQ3: What perceived credibility gaps or friction points emerge when corporate buyers evaluate our visual and verbal identity?',
    ],
    privacyConfig: buildPrivacyConfig(regime, controllerName, contactEmail, true),
    screeningQuestions: [
      {
        id: 'scr_1',
        prompt: 'Are you involved in evaluating, approving, or procuring creative, brand, or B2B vendor partners in your organization?',
        options: ['Yes — Primary or shared decision-maker', 'Yes — Influencer / advisor', 'No — Not involved'],
        passOptions: ['Yes — Primary or shared decision-maker', 'Yes — Influencer / advisor'],
      },
    ],
    surveyQuestions: [
      {
        id: 'q_clarity',
        prompt: 'Our brand positioning clearly communicates what sets our company apart from competitors.',
        type: 'likert_5',
        options: [
          '1 - Strongly disagree',
          '2 - Disagree',
          '3 - Neutral',
          '4 - Agree',
          '5 - Strongly agree',
        ],
        required: true,
        routingNote: 'Core Likert metric across all screened respondents.',
        analysisNote: 'Compute mean, SD, and Top-2-Box % (4 or 5); cross-tab by company size.',
      },
      {
        id: 'q_trust',
        prompt: 'Our creative identity and visual presentation signal enterprise-grade reliability and trustworthiness.',
        type: 'likert_5',
        options: [
          '1 - Strongly disagree',
          '2 - Disagree',
          '3 - Neutral',
          '4 - Agree',
          '5 - Strongly agree',
        ],
        required: true,
        routingNote: 'Core brand trust indicator.',
        analysisNote: 'Compare against clarity score to identify visual vs. messaging gaps.',
      },
      {
        id: 'q_nps',
        prompt: 'How likely are you to recommend or shortlist our brand for an upcoming strategic initiative? (0 = Not at all likely, 10 = Extremely likely)',
        type: 'nps_10',
        options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
        required: true,
        routingNote: 'Primary consideration/NPS outcome variable.',
        analysisNote: 'Report mean, median, and Promoter/Passive/Detractor split.',
      },
      {
        id: 'q_drivers',
        prompt: 'Which proof points matter most when shortlisting a brand or creative partner? (Select all that apply)',
        type: 'multi_select',
        options: [
          'Quantified business ROI case studies',
          'Industry-specific domain expertise',
          'Distinctive creative craft & originality',
          'Transparent governance & data compliance',
          'Senior team continuity',
        ],
        required: true,
        routingNote: 'Multi-select driver prioritization.',
        analysisNote: 'Rank selection frequencies and cross-tab by corporate role.',
      },
      {
        id: 'q_barrier',
        prompt: 'What is the single biggest hesitation your team has when evaluating a new creative/brand partner?',
        type: 'single_choice',
        options: [
          'Unclear ROI / business impact',
          'Generic creative output that lacks differentiation',
          'Slow turnaround or complex onboarding',
          'Compliance / procurement risk',
          'No major hesitation',
        ],
        required: true,
        routingNote: 'If "No major hesitation" is selected, skip the follow-up barrier detail if configured.',
        analysisNote: 'Identify dominant friction mode and triangulate with qualitative Q&A.',
      },
    ],
    interviewGuide: [
      {
        id: 'int_1',
        prompt: 'In your own words, what first impression does our brand and creative direction leave on your leadership team?',
        probe: 'Which specific visual or messaging element shaped that impression?',
        enableDynamicProbe: true,
      },
      {
        id: 'int_2',
        prompt: 'Think back to the last time your company evaluated a creative or brand agency. What made the winning pitch stand out—or caused others to lose credibility?',
        probe: 'What evidence or deliverable would have increased your confidence?',
        enableDynamicProbe: true,
      },
      {
        id: 'int_3',
        prompt: 'If you could change one thing about how we communicate our value to corporate buyers, what would it be and why?',
        probe: 'How would that change affect internal buy-in with stakeholders or procurement?',
        enableDynamicProbe: false,
      },
    ],
    collectionPlan: {
      sequence: 'Concurrent collection: corporate invitees complete screening, consent, 5-item survey, and 3-prompt guided Q&A in one ~7 minute session.',
      timeline: 'Week 1: Pilot test (n=3 internal/friendly clients) -> Weeks 2–3: Active corporate distribution -> Week 4: Coding, triangulation & executive readout.',
      pilotTest: 'Verify routing logic, POPIA/GDPR consent clarity, and average completion duration before broad launch.',
      qualityChecks: 'Check for straight-lining on Likert items, incomplete open-ended fields, and small-sample subgroup bias.',
    },
    analysisPlan: {
      qualitativeApproach: 'Inductive-deductive thematic coding with explicit code definitions, verbatim participant quotes, frequency counts, and negative-case inspection.',
      quantitativeApproach: 'Sample profile, missing-data audit per item, descriptive statistics (mean, median, SD), and cross-tabs by role and company size.',
      biasChecks: 'Flag n < 30 limits, non-response bias, and corporate survivorship bias; keep facts separated from assumptions and interpretations.',
    },
  };
}

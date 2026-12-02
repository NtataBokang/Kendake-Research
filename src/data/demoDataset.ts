import { buildStudyFromTemplate } from './studyTemplates';
import type {
  AnalysisReport,
  AuditLog,
  PublicStudy,
  Study,
  Submission,
  Workspace,
} from '../types/research';

export interface DemoBundle {
  workspaces: Workspace[];
  studies: Study[];
  submissions: Submission[];
  analyses: AnalysisReport[];
  auditLogs: AuditLog[];
}

function makeDemoTimestamp(hoursAgo: number) {
  const date = new Date(Date.now() - hoursAgo * 3600 * 1000);
  const seconds = Math.floor(date.getTime() / 1000);
  return {
    seconds,
    nanoseconds: 0,
    toDate: () => date,
  };
}

export function createInitialDemoBundle(ownerId = 'demo_workspace_owner'): DemoBundle {
  const wsApexId = 'ws_demo_apex';
  const wsNordicId = 'ws_demo_nordic';

  const workspaces: Workspace[] = [
    {
      id: wsApexId,
      name: 'Apex Financial Group (Demo)',
      industry: 'Corporate Financial Services',
      defaultPrivacyRegime: 'POPIA',
      dataControllerName: 'Apex Financial Group (Pty) Ltd',
      ownerId,
      createdAt: makeDemoTimestamp(168),
      updatedAt: makeDemoTimestamp(4),
    },
    {
      id: wsNordicId,
      name: 'Nordic Cloud Systems (Demo)',
      industry: 'Enterprise B2B SaaS',
      defaultPrivacyRegime: 'GDPR',
      dataControllerName: 'Nordic Cloud Systems AB',
      ownerId,
      createdAt: makeDemoTimestamp(120),
      updatedAt: makeDemoTimestamp(12),
    },
  ];

  const brandTemplate = buildStudyFromTemplate(
    'brand_awareness',
    wsApexId,
    'Apex Financial Group',
    ownerId,
    'POPIA',
    'Apex Financial Group (Pty) Ltd',
    'privacy@apexfinancial.example',
    {
      customTitle: 'Enterprise Brand Positioning & Creative Resonance Study',
      customClient: 'Apex Financial Group',
      language: 'en',
    }
  );

  const onboardingTemplate = buildStudyFromTemplate(
    'onboarding_ux',
    wsNordicId,
    'Nordic Cloud Systems',
    ownerId,
    'GDPR',
    'Nordic Cloud Systems AB',
    'dpo@nordiccloud.example',
    {
      customTitle: 'Enterprise Client Onboarding UX & Friction Study',
      customClient: 'Nordic Cloud Systems',
      language: 'en',
    }
  );

  const cultureTemplate = buildStudyFromTemplate(
    'employee_sentiment',
    wsApexId,
    'Apex Financial Group',
    ownerId,
    'POPIA',
    'Apex Financial Group (Pty) Ltd',
    'privacy@apexfinancial.example',
    {
      customTitle: 'Internal Brand Alignment & Culture Pulse (Q4 Draft)',
      customClient: 'Apex Financial Group',
      language: 'en',
    }
  );

  const studyBrandId = 'study_demo_brand';
  const studyOnboardingId = 'study_demo_onboarding';
  const studyCultureId = 'study_demo_culture';

  const studies: Study[] = [
    {
      ...brandTemplate,
      id: studyBrandId,
      status: 'active',
      createdAt: makeDemoTimestamp(144),
      updatedAt: makeDemoTimestamp(3),
    },
    {
      ...onboardingTemplate,
      id: studyOnboardingId,
      status: 'active',
      createdAt: makeDemoTimestamp(96),
      updatedAt: makeDemoTimestamp(8),
    },
    {
      ...cultureTemplate,
      id: studyCultureId,
      status: 'draft',
      createdAt: makeDemoTimestamp(48),
      updatedAt: makeDemoTimestamp(24),
    },
  ];

  const brandSubmissions: Submission[] = [
    {
      id: 'sub_demo_b01',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-01',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'C-Suite / Executive',
        companySize: '1000+ employees',
        industry: 'Banking & Insurance',
      },
      quantAnswers: {
        q_clarity: '4 - Agree',
        q_trust: '5 - Strongly agree',
        q_nps: 9,
        q_drivers: [
          'Quantified business ROI case studies',
          'Transparent governance & data compliance',
        ],
        q_barrier: 'Unclear ROI / business impact',
        q_barrier_open:
          'Board procurement pushes for clearer 90-day attribution metrics before signing off on creative retainers.',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'The visual system feels composed and credible for institutional buyers, though the hero headline takes a second read to understand your exact specialization.',
          followUpQuestion: 'Which specific visual or messaging element shaped that impression?',
          followUpAnswer:
            'The muted slate palette and structured typography signal maturity, while the opening tagline feels slightly broad.',
        },
        {
          promptId: 'int_2',
          promptText: brandTemplate.interviewGuide[1].prompt,
          answer:
            'Winning pitches lead with measurable conversion lift in regulated markets rather than mood boards.',
        },
        {
          promptId: 'int_3',
          promptText: brandTemplate.interviewGuide[2].prompt,
          answer:
            'Put concrete commercial outcomes above the fold so finance and risk stakeholders immediately see why creative craft matters.',
        },
      ],
      assignedCodes: ['ROI Proof Needed', 'Institutional Trust', 'Headline Clarity'],
      sentimentLabel: 'positive',
      sentimentScore: 0.58,
      sentimentSummary:
        'Strong confidence in visual authority and trust, tempered by requests for sharper commercial ROI proof.',
      redacted: false,
      createdAt: makeDemoTimestamp(72),
    },
    {
      id: 'sub_demo_b02',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-02',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Brand / Marketing Lead',
        companySize: '250-999 employees',
        industry: 'Retail Banking',
      },
      quantAnswers: {
        q_clarity: '3 - Neutral',
        q_trust: '4 - Agree',
        q_nps: 7,
        q_drivers: [
          'Distinctive creative craft & originality',
          'Industry-specific domain expertise',
        ],
        q_barrier: 'Generic creative output that lacks differentiation',
        q_barrier_open:
          'Several B2B agencies use identical minimalist templates; we need sharper sector storytelling.',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'Clean and modern, but our CMO asked how your positioning differs from global consultancy studios.',
          followUpQuestion: 'Which specific visual or messaging element shaped that impression?',
          followUpAnswer:
            'Case study cards looked strong, yet the positioning copy could emphasize regional market nuance more.',
        },
        {
          promptId: 'int_3',
          promptText: brandTemplate.interviewGuide[2].prompt,
          answer:
            'Show before-and-after brand architecture transformations with real stakeholder quotes.',
        },
      ],
      assignedCodes: ['Differentiation Gap', 'Case Study Depth'],
      sentimentLabel: 'neutral',
      sentimentScore: 0.12,
      sentimentSummary:
        'Positive on cleanliness and reliability, neutral on brand differentiation versus peer consultancies.',
      redacted: false,
      createdAt: makeDemoTimestamp(64),
    },
    {
      id: 'sub_demo_b03',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-03',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Procurement / Operations',
        companySize: '1000+ employees',
        industry: 'Telecommunications',
      },
      quantAnswers: {
        q_clarity: '2 - Disagree',
        q_trust: '4 - Agree',
        q_nps: 5,
        q_drivers: [
          'Transparent governance & data compliance',
          'Quantified business ROI case studies',
        ],
        q_barrier: 'Compliance / procurement risk',
        q_barrier_open:
          'POPIA data-handling assurances and vendor SLA timelines are buried too deep in the pitch deck.',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'Visually reassuring, but procurement still struggles to map your deliverables to fixed governance milestones.',
        },
        {
          promptId: 'int_2',
          promptText: brandTemplate.interviewGuide[1].prompt,
          answer:
            'Agencies lose credibility when they gloss over data privacy and multi-market legal sign-off.',
        },
      ],
      assignedCodes: ['Compliance Visibility', 'ROI Proof Needed'],
      sentimentLabel: 'negative',
      sentimentScore: -0.34,
      sentimentSummary:
        'Procurement friction around missing upfront POPIA/SLA clarity despite trustworthy visual aesthetic.',
      redacted: false,
      createdAt: makeDemoTimestamp(56),
    },
    {
      id: 'sub_demo_b04',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-04',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Creative / Design Lead',
        companySize: '50-249 employees',
        industry: 'Fintech',
      },
      quantAnswers: {
        q_clarity: '5 - Strongly agree',
        q_trust: '5 - Strongly agree',
        q_nps: 10,
        q_drivers: [
          'Distinctive creative craft & originality',
          'Senior team continuity',
        ],
        q_barrier: 'No major hesitation',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'The restraint in typography and editorial spacing immediately sets it apart from noisy agency portfolios.',
        },
        {
          promptId: 'int_3',
          promptText: brandTemplate.interviewGuide[2].prompt,
          answer:
            'Keep senior creative directors visible from pitch through delivery—that continuity won us over.',
        },
      ],
      assignedCodes: ['Editorial Craft', 'Senior Continuity'],
      sentimentLabel: 'positive',
      sentimentScore: 0.86,
      sentimentSummary:
        'High advocacy driven by restrained editorial craft and confidence in senior team continuity.',
      audioTranscripts: [
        {
          id: 'aud_demo_1',
          fileName: 'fintech-creative-director-interview.m4a',
          transcript:
            'Interviewer: What stood out most in our brand presentation? Participant: Honestly, the discipline. Most creative decks throw buzzwords at us. Your team connected visual hierarchy directly to buyer trust and kept the senior leads in the room during onboarding.',
          uploadedAt: new Date(Date.now() - 40 * 3600 * 1000).toISOString(),
        },
      ],
      redacted: false,
      createdAt: makeDemoTimestamp(48),
    },
    {
      id: 'sub_demo_b05',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-05',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Brand / Marketing Lead',
        companySize: '250-999 employees',
        industry: 'Healthcare',
      },
      quantAnswers: {
        q_clarity: '4 - Agree',
        q_trust: '4 - Agree',
        q_nps: 8,
        q_drivers: [
          'Industry-specific domain expertise',
          'Transparent governance & data compliance',
        ],
        q_barrier: 'Slow turnaround or complex onboarding',
        q_barrier_open:
          'Worried that bespoke research + creative alignment could add 4–6 weeks to our Q1 launch window.',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'Thoughtful and research-led, which our leadership respects, provided timelines stay realistic.',
        },
        {
          promptId: 'int_2',
          promptText: brandTemplate.interviewGuide[1].prompt,
          answer:
            'Show a clear 3-week sprint cadence in the proposal so we know how quickly insight turns into creative.',
        },
      ],
      assignedCodes: ['Speed & Cadence', 'Institutional Trust'],
      sentimentLabel: 'positive',
      sentimentScore: 0.44,
      sentimentSummary:
        'Appreciates research-led positioning while requesting clearer sprint timelines.',
      redacted: false,
      createdAt: makeDemoTimestamp(38),
    },
    {
      id: 'sub_demo_b06',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-06',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Product / Strategy',
        companySize: '50-249 employees',
        industry: 'B2B Logistics',
      },
      quantAnswers: {
        q_clarity: '4 - Agree',
        q_trust: '5 - Strongly agree',
        q_nps: 9,
        q_drivers: [
          'Quantified business ROI case studies',
          'Distinctive creative craft & originality',
        ],
        q_barrier: 'Unclear ROI / business impact',
        q_barrier_open:
          'We need one-page executive summaries showing how brand positioning shortened sales cycles.',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'High signal-to-noise ratio. Feels like a strategic partner rather than a production vendor.',
        },
      ],
      assignedCodes: ['Strategic Partner', 'ROI Proof Needed'],
      sentimentLabel: 'positive',
      sentimentScore: 0.72,
      sentimentSummary:
        'Views brand as strategic partner; asks for concise sales-cycle impact proof.',
      redacted: false,
      createdAt: makeDemoTimestamp(30),
    },
    {
      id: 'sub_demo_b07',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-07',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'C-Suite / Executive',
        companySize: '250-999 employees',
        industry: 'Energy & Infrastructure',
      },
      quantAnswers: {
        q_clarity: '3 - Neutral',
        q_trust: '4 - Agree',
        q_nps: 6,
        q_drivers: [
          'Senior team continuity',
          'Transparent governance & data compliance',
        ],
        q_barrier: 'Generic creative output that lacks differentiation',
        q_barrier_open:
          'Strong corporate hygiene, though I want to see bolder point-of-view pieces on industrial transformation.',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'Reliable and safe, maybe slightly too understated when pitching ambitious transformation mandates.',
        },
      ],
      assignedCodes: ['Differentiation Gap', 'Headline Clarity'],
      sentimentLabel: 'neutral',
      sentimentScore: -0.05,
      sentimentSummary:
        'Trusts governance and reliability, but perceives positioning as overly understated.',
      redacted: false,
      createdAt: makeDemoTimestamp(22),
    },
    {
      id: 'sub_demo_b08',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-08',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Brand / Marketing Lead',
        companySize: '1-49 employees',
        industry: 'Wealth Advisory',
      },
      quantAnswers: {
        q_clarity: '5 - Strongly agree',
        q_trust: '5 - Strongly agree',
        q_nps: 10,
        q_drivers: [
          'Distinctive creative craft & originality',
          'Senior team continuity',
        ],
        q_barrier: 'No major hesitation',
      },
      qualResponses: [
        {
          promptId: 'int_1',
          promptText: brandTemplate.interviewGuide[0].prompt,
          answer:
            'Sharp, intentional, and refreshingly free of marketing fluff. Our partners aligned immediately.',
        },
      ],
      assignedCodes: ['Editorial Craft', 'Strategic Partner'],
      // Intentionally unscored so user can test "Run Automated Sentiment Analysis" live!
      redacted: false,
      createdAt: makeDemoTimestamp(14),
    },
    {
      id: 'sub_demo_b09',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-09',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Procurement / Operations',
        companySize: '1000+ employees',
        industry: 'Insurance',
      },
      quantAnswers: {
        q_clarity: '3 - Neutral',
        q_trust: '3 - Neutral',
        q_nps: 4,
        q_drivers: [
          'Transparent governance & data compliance',
          'Quantified business ROI case studies',
        ],
        q_barrier: 'Slow turnaround or complex onboarding',
        q_barrier_open:
          'Vendor onboarding questionnaires took longer than expected when cross-border teams were involved.',
      },
      qualResponses: [
        {
          promptId: 'int_2',
          promptText: brandTemplate.interviewGuide[1].prompt,
          answer:
            'Pre-packaged compliance documentation and clear kickoff checklists would prevent multi-week procurement stalls.',
        },
      ],
      assignedCodes: ['Compliance Visibility', 'Speed & Cadence'],
      // Intentionally unscored so user can test "Run Automated Sentiment Analysis" live!
      redacted: false,
      createdAt: makeDemoTimestamp(6),
    },
    {
      id: 'sub_demo_b10',
      studyId: studyBrandId,
      ownerId,
      participantToken: 'KR-DEMO-10',
      consentAccepted: true,
      privacyRegime: 'POPIA',
      consentVersion: 'POPIA-v1.0',
      screenedIn: false,
      respondentMeta: {
        role: 'Product / Strategy',
        companySize: '50-249 employees',
        industry: 'Consumer Media',
      },
      quantAnswers: {},
      qualResponses: [],
      assignedCodes: [],
      redacted: false,
      createdAt: makeDemoTimestamp(4),
    },
  ];

  const onboardingSubmissions: Submission[] = [
    {
      id: 'sub_demo_o01',
      studyId: studyOnboardingId,
      ownerId,
      participantToken: 'KR-ONB-01',
      consentAccepted: true,
      privacyRegime: 'GDPR',
      consentVersion: 'GDPR-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Product / Strategy',
        companySize: '250-999 employees',
        industry: 'SaaS Infrastructure',
      },
      quantAnswers: {
        q_effort: '2 - Difficult',
        q_bottleneck: 'Contract & compliance sign-off',
        q_bottleneck_detail:
          'DPA addendum formatting differed between legal and account teams, causing 9 days of back-and-forth.',
        q_nps: 6,
      },
      qualResponses: [
        {
          promptId: 'int_onb_1',
          promptText: onboardingTemplate.interviewGuide[0].prompt,
          answer:
            'Once legal signed off, the technical kickoff was super smooth, but waiting on GDPR annexures stalled everyone.',
        },
      ],
      assignedCodes: ['Legal & DPA Bottleneck', 'Strong Post-Kickoff'],
      sentimentLabel: 'neutral',
      sentimentScore: -0.1,
      sentimentSummary: 'Frustrated by DPA paperwork delay, satisfied once technical setup began.',
      redacted: false,
      createdAt: makeDemoTimestamp(52),
    },
    {
      id: 'sub_demo_o02',
      studyId: studyOnboardingId,
      ownerId,
      participantToken: 'KR-ONB-02',
      consentAccepted: true,
      privacyRegime: 'GDPR',
      consentVersion: 'GDPR-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'C-Suite / Executive',
        companySize: '50-249 employees',
        industry: 'CleanTech',
      },
      quantAnswers: {
        q_effort: '5 - Very easy',
        q_bottleneck: 'No friction experienced',
        q_nps: 10,
      },
      qualResponses: [
        {
          promptId: 'int_onb_1',
          promptText: onboardingTemplate.interviewGuide[0].prompt,
          answer:
            'The interactive milestone checklist gave our operations team total clarity within 24 hours.',
        },
      ],
      assignedCodes: ['Milestone Clarity'],
      sentimentLabel: 'positive',
      sentimentScore: 0.88,
      sentimentSummary: 'Highly positive about rapid clarity and zero onboarding friction.',
      redacted: false,
      createdAt: makeDemoTimestamp(40),
    },
    {
      id: 'sub_demo_o03',
      studyId: studyOnboardingId,
      ownerId,
      participantToken: 'KR-ONB-03',
      consentAccepted: true,
      privacyRegime: 'GDPR',
      consentVersion: 'GDPR-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Brand / Marketing Lead',
        companySize: '1000+ employees',
        industry: 'Manufacturing',
      },
      quantAnswers: {
        q_effort: '3 - Neutral',
        q_bottleneck: 'Stakeholder alignment',
        q_bottleneck_detail:
          'Regional brand managers were invited two weeks after IT, so briefing assets had to be re-explained.',
        q_nps: 7,
      },
      qualResponses: [
        {
          promptId: 'int_onb_2',
          promptText: onboardingTemplate.interviewGuide[1].prompt,
          answer:
            'A stakeholder invite template upfront would keep marketing and IT aligned from Day 1.',
        },
      ],
      assignedCodes: ['Stakeholder Sequencing'],
      sentimentLabel: 'neutral',
      sentimentScore: 0.08,
      sentimentSummary: 'Constructive feedback on inviting business stakeholders alongside IT earlier.',
      redacted: false,
      createdAt: makeDemoTimestamp(28),
    },
    {
      id: 'sub_demo_o04',
      studyId: studyOnboardingId,
      ownerId,
      participantToken: 'KR-ONB-04',
      consentAccepted: true,
      privacyRegime: 'GDPR',
      consentVersion: 'GDPR-v1.0',
      screenedIn: true,
      respondentMeta: {
        role: 'Procurement / Operations',
        companySize: '250-999 employees',
        industry: 'Logistics',
      },
      quantAnswers: {
        q_effort: '4 - Easy',
        q_bottleneck: 'Portal / tool setup',
        q_bottleneck_detail: 'SSO metadata upload instructions worked after one quick clarification.',
        q_nps: 8,
      },
      qualResponses: [],
      assignedCodes: ['SSO Guidance'],
      sentimentLabel: 'positive',
      sentimentScore: 0.52,
      sentimentSummary: 'Generally smooth setup with minor SSO documentation clarification needed.',
      redacted: false,
      createdAt: makeDemoTimestamp(16),
    },
  ];

  const analyses: AnalysisReport[] = [
    {
      id: 'ana_demo_brand_1',
      studyId: studyBrandId,
      ownerId,
      submissionCount: 9,
      codebook: [
        {
          code: 'ROI Proof Needed',
          definition:
            'Requests from executive or procurement buyers for quantified commercial lift, attribution, or shortened sales cycles.',
          frequency: 3,
          exampleQuotes: [
            {
              participantToken: 'KR-DEMO-01',
              quote:
                'Board procurement pushes for clearer 90-day attribution metrics before signing off on creative retainers.',
            },
            {
              participantToken: 'KR-DEMO-06',
              quote:
                'We need one-page executive summaries showing how brand positioning shortened sales cycles.',
            },
          ],
        },
        {
          code: 'Editorial Craft & Trust',
          definition:
            'Positive recognition of restrained typography, visual maturity, and signal-to-noise discipline.',
          frequency: 4,
          exampleQuotes: [
            {
              participantToken: 'KR-DEMO-04',
              quote:
                'The restraint in typography and editorial spacing immediately sets it apart from noisy agency portfolios.',
            },
            {
              participantToken: 'KR-DEMO-08',
              quote:
                'Sharp, intentional, and refreshingly free of marketing fluff. Our partners aligned immediately.',
            },
          ],
        },
        {
          code: 'Compliance Visibility',
          definition:
            'Friction when POPIA/governance documentation and SLA timelines are not immediately accessible to procurement.',
          frequency: 2,
          exampleQuotes: [
            {
              participantToken: 'KR-DEMO-03',
              quote:
                'POPIA data-handling assurances and vendor SLA timelines are buried too deep in the pitch deck.',
            },
            {
              participantToken: 'KR-DEMO-09',
              quote:
                'Pre-packaged compliance documentation and clear kickoff checklists would prevent multi-week procurement stalls.',
            },
          ],
        },
        {
          code: 'Differentiation Gap',
          definition:
            'Neutral reactions citing similarity to broad consultancies or understated positioning language.',
          frequency: 2,
          exampleQuotes: [
            {
              participantToken: 'KR-DEMO-02',
              quote:
                'Several B2B agencies use identical minimalist templates; we need sharper sector storytelling.',
            },
            {
              participantToken: 'KR-DEMO-07',
              quote:
                'Reliable and safe, maybe slightly too understated when pitching ambitious transformation mandates.',
            },
          ],
        },
      ],
      themes: [
        {
          theme: 'High Visual Authority Paired With Commercial Proof Gap',
          summary:
            'Corporate buyers consistently rate visual trustworthiness highly, yet C-Suite and Product stakeholders look for faster above-the-fold proof of commercial ROI.',
          supportingCodes: ['Editorial Craft & Trust', 'ROI Proof Needed'],
          negativeCases:
            'Design and Wealth Advisory leads (KR-DEMO-04, KR-DEMO-08) required zero extra ROI framing and awarded 10/10 shortlist NPS based on craft and senior continuity alone.',
        },
        {
          theme: 'Enterprise Procurement Readiness Determines Shortlist Velocity',
          summary:
            'In 1000+ employee firms, lower NPS scores (4–5) clustered in Procurement/Operations roles where POPIA documentation and onboarding timelines were perceived as buried.',
          supportingCodes: ['Compliance Visibility'],
          negativeCases:
            'Mid-market accounts (50–249 employees) reported minimal procurement friction.',
        },
      ],
      insights: [
        {
          insight: 'Visual credibility is strong, while positioning clarity trails among large-enterprise buyers',
          evidence:
            'Across n=9 screened-in responses, Trust ratings consistently score 4–5/5 while Clarity drops to 2–3/5 among 1000+ employee Procurement and Energy respondents (KR-DEMO-03, KR-DEMO-07).',
          confidence: 'Medium (Directional, n = 9)',
          implication:
            'Refining the opening positioning headline to highlight measurable sector outcomes can lift shortlist conversion without changing the core visual system.',
          recommendedAction:
            'Pair the Q1 pitch deck cover and landing hero with 2 concrete regulated-sector ROI case cards.',
        },
        {
          insight: 'Procurement friction is the primary driver of Detractor NPS scores (0–6)',
          evidence:
            'Both lowest NPS scores (4 and 5) came from 1000+ employee Procurement leads citing hidden POPIA assurances and slow vendor onboarding (KR-DEMO-03, KR-DEMO-09).',
          confidence: 'Medium (Consistent across enterprise subgroup)',
          implication:
            'Creative excellence alone will stall at procurement review unless compliance readiness is surfaced upfront.',
          recommendedAction:
            'Publish a downloadable 1-page POPIA/GDPR & SLA Governance Brief linked directly in proposals.',
        },
      ],
      assumptions: [
        'ASSUMPTION: Demo sample mimics early corporate outreach stratified across C-Suite, Marketing, Design, Product, and Procurement.',
        'ASSUMPTION: Two newly collected submissions (KR-DEMO-08, KR-DEMO-09) have not yet been run through automated sentiment scoring.',
      ],
      missingDataNotes: [
        'MISSING DATA: Sample size (n = 9 screened-in) is below the quant target of n = 60; treat cross-role comparisons as directional.',
        'MISSING DATA: Automated sentiment has not yet been scored on KR-DEMO-08 and KR-DEMO-09 (click "Run Automated Sentiment Analysis" above to score them live).',
      ],
      limitations: [
        'Small subgroup counts (n = 2–3 per corporate role) preclude inferential significance testing.',
        'Self-selected B2B stakeholders may over-represent engaged contacts.',
      ],
      nextSteps: [
        'Run Automated Sentiment Analysis on the remaining unscored submissions (KR-DEMO-08, KR-DEMO-09).',
        'Test an updated hero headline + POPIA Governance Brief in a Creative Campaign Pre-Test before Q1 launch.',
        'Continue fieldwork until n >= 30 screened-in corporate buyers is reached.',
      ],
      createdAt: makeDemoTimestamp(10),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'log_demo_1',
      workspaceId: wsApexId,
      ownerId,
      actorEmail: 'research.lead@kendake.example',
      action: 'workspace_created',
      summary: 'Initialized client workspace "Apex Financial Group" (POPIA)',
      createdAt: makeDemoTimestamp(168),
    },
    {
      id: 'log_demo_2',
      workspaceId: wsApexId,
      studyId: studyBrandId,
      studyTitle: studies[0].title,
      ownerId,
      actorEmail: 'research.lead@kendake.example',
      action: 'study_created',
      summary: 'Created study from "brand_awareness" template (POPIA, lang=en)',
      createdAt: makeDemoTimestamp(144),
    },
    {
      id: 'log_demo_3',
      workspaceId: wsApexId,
      studyId: studyBrandId,
      studyTitle: studies[0].title,
      ownerId,
      actorEmail: 'research.lead@kendake.example',
      action: 'question_edited',
      summary: 'Configured conditional follow-up logic on q_barrier_open (showIf q_barrier != No major hesitation)',
      createdAt: makeDemoTimestamp(110),
    },
    {
      id: 'log_demo_4',
      workspaceId: wsApexId,
      studyId: studyBrandId,
      studyTitle: studies[0].title,
      ownerId,
      actorEmail: 'research.lead@kendake.example',
      action: 'audio_transcribed',
      summary: 'Transcribed audio "fintech-creative-director-interview.m4a" and linked to KR-DEMO-04',
      createdAt: makeDemoTimestamp(40),
    },
    {
      id: 'log_demo_5',
      workspaceId: wsApexId,
      studyId: studyBrandId,
      studyTitle: studies[0].title,
      ownerId,
      actorEmail: 'research.lead@kendake.example',
      action: 'sentiment_analyzed',
      summary: 'Ran automated sentiment analysis across 7 initial open-ended participant records',
      createdAt: makeDemoTimestamp(20),
    },
    {
      id: 'log_demo_6',
      workspaceId: wsNordicId,
      studyId: studyOnboardingId,
      studyTitle: studies[1].title,
      ownerId,
      actorEmail: 'research.lead@kendake.example',
      action: 'study_created',
      summary: 'Created study from "onboarding_ux" template (GDPR, lang=en)',
      createdAt: makeDemoTimestamp(96),
    },
  ];

  return {
    workspaces,
    studies,
    submissions: [...brandSubmissions, ...onboardingSubmissions],
    analyses,
    auditLogs,
  };
}

export function studyToPublicStudy(study: Study, workspaceName: string): PublicStudy {
  return {
    studyId: study.id,
    workspaceId: study.workspaceId,
    ownerId: study.ownerId,
    workspaceName,
    title: study.title,
    status: study.status,
    startDate: study.startDate || '',
    endDate: study.endDate || '',
    language: study.language || 'en',
    privacyConfig: study.privacyConfig,
    screeningQuestions: study.screeningQuestions,
    surveyQuestions: study.surveyQuestions,
    interviewGuide: study.interviewGuide,
  };
}

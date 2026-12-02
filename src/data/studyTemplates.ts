import { buildPrivacyConfig } from './privacyRegimes';
import type { PrivacyRegime, Study, StudyLanguage } from '../types/research';

export interface StudyTemplateMeta {
  id: 'brand_awareness' | 'onboarding_ux' | 'employee_sentiment' | 'creative_pretest';
  name: string;
  category: string;
  summary: string;
}

export const STUDY_TEMPLATE_LIBRARY: StudyTemplateMeta[] = [
  {
    id: 'brand_awareness',
    name: 'Brand Awareness & Positioning',
    category: 'Brand Strategy',
    summary: 'Measure how well buyers recognize your brand, how clearly your message stands out, and why people shortlist—or skip—you.',
  },
  {
    id: 'onboarding_ux',
    name: 'Client & Product Onboarding UX',
    category: 'Customer Experience',
    summary: 'Spot where new clients get stuck during onboarding, see how smooth the kickoff feels, and ask follow-up questions on low scores.',
  },
  {
    id: 'employee_sentiment',
    name: 'Employee Sentiment & Culture',
    category: 'Internal Brand',
    summary: 'Check how clearly staff understand company direction, measure trust in leadership, and gather anonymous ideas for improvement.',
  },
  {
    id: 'creative_pretest',
    name: 'Creative Campaign Pre-Test',
    category: 'Creative Evaluation',
    summary: 'Test whether your campaign message is clear, memorable, and believable to buyers before spending media budget.',
  },
];

export function buildStudyFromTemplate(
  templateId: StudyTemplateMeta['id'],
  workspaceId: string,
  workspaceName: string,
  ownerId: string,
  regime: PrivacyRegime,
  controllerName: string,
  contactEmail: string,
  options?: {
    customTitle?: string;
    customClient?: string;
    startDate?: string;
    endDate?: string;
    language?: StudyLanguage;
  }
): Omit<Study, 'id' | 'createdAt' | 'updatedAt'> {
  const privacyConfig = buildPrivacyConfig(regime, controllerName, contactEmail, true);
  const todayIso = new Date().toISOString().slice(0, 10);
  const thirtyDaysIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const startDate = options?.startDate ?? todayIso;
  const endDate = options?.endDate ?? thirtyDaysIso;
  const language = options?.language || 'en';
  const clientName = options?.customClient || workspaceName;

  if (templateId === 'onboarding_ux') {
    return {
      workspaceId,
      ownerId,
      title: options?.customTitle || 'Enterprise Client Onboarding UX & Friction Study',
      clientName,
      status: 'active',
      startDate,
      endDate,
      language,
      goal: 'Find where new business clients get stuck or drop off during onboarding, and see what helps them get up and running smoothly.',
      decisionContext: 'Prioritize Q2 onboarding improvements, welcome materials, and client handoff steps.',
      mixedMethodsDesign:
        'Survey + Follow-Up Questions: Measure how easy each onboarding step feels, then automatically ask open-ended follow-up questions whenever a client reports friction.',
      samplingPlan: {
        targetPopulation: 'Business clients and project leads onboarded within the past 90 days.',
        quantTargetN: 50,
        qualTargetN: 20,
        strategy: 'Invite all recently onboarded client contacts and group results by company size.',
        caveats: 'Clients who had a very good or very frustrating experience are most likely to reply; keep track of who did not respond.',
      },
      researchQuestions: [
        'RQ1: Which onboarding step feels slowest or hardest for clients?',
        'RQ2: How strongly do clear kickoff materials predict 30-day satisfaction?',
        'RQ3: What practical or communication gaps slow teams down during setup?',
      ],
      privacyConfig,
      screeningQuestions: [
        {
          id: 'scr_onb_1',
          prompt: 'Did you participate in onboarding or kickoff activities with our team in the last 6 months?',
          options: ['Yes — Directly involved', 'Yes — Oversaw from leadership', 'No'],
          passOptions: ['Yes — Directly involved', 'Yes — Oversaw from leadership'],
        },
      ],
      surveyQuestions: [
        {
          id: 'q_effort',
          prompt: 'Overall, how easy was it for your team to complete initial onboarding?',
          type: 'likert_5',
          options: [
            '1 - Very difficult',
            '2 - Difficult',
            '3 - Neutral',
            '4 - Easy',
            '5 - Very easy',
          ],
          required: true,
          routingNote: 'Main ease-of-use rating (1–5).',
          analysisNote: 'Look at the average score, middle score, and % of people picking 4 or 5.',
        },
        {
          id: 'q_bottleneck',
          prompt: 'Which onboarding stage caused the most friction?',
          type: 'single_choice',
          options: [
            'Contract & compliance sign-off',
            'Kickoff brief & asset handoff',
            'Portal / tool setup',
            'Stakeholder alignment',
            'No friction experienced',
          ],
          required: true,
          routingNote: 'Shows a follow-up comment box unless "No friction experienced" is chosen.',
          analysisNote: 'Count which bottleneck comes up most often by company size.',
        },
        {
          id: 'q_bottleneck_detail',
          prompt: 'Briefly describe what slowed your team down at that stage.',
          type: 'open_text',
          options: [],
          required: false,
          routingNote: 'Shown only if the person reported a bottleneck.',
          showIfQuestionId: 'q_bottleneck',
          showIfOperator: 'not_equals',
          showIfValue: 'No friction experienced',
          analysisNote: 'Group comments into process delays vs. unclear communication.',
        },
        {
          id: 'q_nps',
          prompt: 'How likely are you to recommend our onboarding experience to a peer organization? (0–10)',
          type: 'nps_10',
          options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
          required: true,
          routingNote: 'Main recommendation (NPS) score.',
          analysisNote: 'Compare recommendation scores against the ease rating.',
        },
      ],
      interviewGuide: [
        {
          id: 'int_onb_1',
          prompt: 'Walk us through the moment during onboarding when you felt most confident—or most uncertain—about next steps.',
          probe: 'What single change would have removed that uncertainty earlier?',
          enableDynamicProbe: true,
        },
        {
          id: 'int_onb_2',
          prompt: 'Were any deliverables, guides, or compliance forms unclear for your internal stakeholders?',
          probe: 'How did your team work around it?',
          enableDynamicProbe: true,
        },
      ],
      collectionPlan: {
        sequence: 'Send survey link automatically at Day 14 and Day 45 after onboarding starts.',
        timeline: 'Week 1 test run (5 testers) -> Weeks 2–4 live collection -> Summary report.',
        pilotTest: 'Check that the follow-up comment box stays hidden when "No friction experienced" is selected.',
        qualityChecks: 'Watch for skipped open-ended boxes and make sure both small and large clients are represented.',
      },
      analysisPlan: {
        qualitativeApproach: 'Tag delay causes, client workarounds, and helpful moments using real quotes.',
        quantitativeApproach: 'Track average ease score, recommendation score (NPS), and company-size breakdowns.',
        biasChecks: 'Remember that unhappy clients who already left may not answer this survey.',
      },
    };
  }

  if (templateId === 'employee_sentiment') {
    return {
      workspaceId,
      ownerId,
      title: options?.customTitle || 'Corporate Culture & Internal Brand Sentiment Pulse',
      clientName,
      status: 'active',
      startDate,
      endDate,
      language,
      goal: 'Measure how clearly staff understand company goals, how much they trust leadership, and how workplace morale feels—while keeping every reply anonymous.',
      decisionContext: 'Guide internal updates, employer brand messaging, and leadership Q&A priorities.',
      mixedMethodsDesign:
        'Survey + Anonymous Feedback Together: Collect rating scores and open-ended staff comments at the same time using random ID codes so nobody can be identified.',
      samplingPlan: {
        targetPopulation: 'Full-time and contract staff across departments.',
        quantTargetN: 80,
        qualTargetN: 30,
        strategy: 'Open company-wide pulse survey; hide any team or role breakdown with fewer than 5 replies.',
        caveats: 'Never share subgroup results with fewer than 5 responses so individual staff cannot be guessed.',
      },
      researchQuestions: [
        'RQ1: How clearly do employees understand the organization’s brand purpose and strategic direction?',
        'RQ2: Which workplace or communication practices most strongly build employee advocacy?',
        'RQ3: What hidden frustrations or different viewpoints sit beneath the overall averages?',
      ],
      privacyConfig: { ...privacyConfig, anonymizeResponses: true, collectOptionalEmail: false },
      screeningQuestions: [
        {
          id: 'scr_emp_1',
          prompt: 'Have you been with the organization for at least 30 days?',
          options: ['Yes — 30 days or more', 'No — Less than 30 days'],
          passOptions: ['Yes — 30 days or more'],
        },
      ],
      surveyQuestions: [
        {
          id: 'q_purpose',
          prompt: 'I have a clear understanding of our company’s brand direction and strategic priorities.',
          type: 'likert_5',
          options: ['1 - Strongly disagree', '2 - Disagree', '3 - Neutral', '4 - Agree', '5 - Strongly agree'],
          required: true,
          routingNote: 'Main alignment score (1–5).',
          analysisNote: 'Track average score and % choosing 4 or 5.',
        },
        {
          id: 'q_voice',
          prompt: 'Leadership communicates decisions transparently and listens to frontline feedback.',
          type: 'likert_5',
          options: ['1 - Strongly disagree', '2 - Disagree', '3 - Neutral', '4 - Agree', '5 - Strongly agree'],
          required: true,
          routingNote: 'Main leadership trust score (1–5).',
          analysisNote: 'Compare scores across company size or role groups (only when 5+ replies).',
        },
        {
          id: 'q_enps',
          prompt: 'How likely are you to recommend this company as a great place to work? (0–10)',
          type: 'nps_10',
          options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
          required: true,
          routingNote: 'Employee recommendation score (eNPS).',
          analysisNote: 'Calculate eNPS = % Fans (9–10) minus % Unhappy (0–6).',
        },
        {
          id: 'q_culture_open',
          prompt: 'What is one practice leadership should keep, and one thing we should change?',
          type: 'open_text',
          options: [],
          required: false,
          routingNote: 'Open-ended feedback box.',
          analysisNote: 'Check tone (positive/neutral/negative) and group common themes.',
        },
      ],
      interviewGuide: [
        {
          id: 'int_emp_1',
          prompt: 'When does our company’s external brand promise feel most authentic—or most disconnected—from daily internal reality?',
          probe: 'Can you share a recent project or communication moment that illustrates this?',
          enableDynamicProbe: true,
        },
      ],
      collectionPlan: {
        sequence: 'Share one anonymous survey link in the internal staff newsletter.',
        timeline: '2-week open window with 1 reminder on Day 7.',
        pilotTest: 'Confirm no name or email fields appear so staff anonymity is fully protected.',
        qualityChecks: 'Ensure groups with fewer than 5 responses stay hidden from reports.',
      },
      analysisPlan: {
        qualitativeApproach: 'Group comments into clear themes, check tone, and include minority viewpoints.',
        quantitativeApproach: 'Track employee recommendation score (eNPS), average ratings, and response rate.',
        biasChecks: 'Note that people with very strong positive or negative feelings reply more often; protect small teams.',
      },
    };
  }

  if (templateId === 'creative_pretest') {
    return {
      workspaceId,
      ownerId,
      title: options?.customTitle || 'Creative Campaign Concept & Messaging Pre-Test',
      clientName,
      status: 'active',
      startDate,
      endDate,
      language,
      goal: 'Check whether buyers quickly understand, trust, and remember new campaign concepts before spending ad budget.',
      decisionContext: 'Pick the strongest creative direction and sharpen headlines and proof points before launch.',
      mixedMethodsDesign:
        'Survey + Comprehension Check Together: Pair quick rating scores with open-ended questions asking buyers what they think the ad promises.',
      samplingPlan: {
        targetPopulation: 'Business buyers and decision-makers in target industries.',
        quantTargetN: 60,
        qualTargetN: 25,
        strategy: 'Invite key buyer roles that match our target customer profile.',
        caveats: 'Because people in a survey look closely at the ad on purpose, scores may be higher than in busy real-world feeds—compare concepts against each other.',
      },
      researchQuestions: [
        'RQ1: Which campaign message is easiest to understand right away without extra explanation?',
        'RQ2: Does the creative tone build or hurt trust in the company?',
        'RQ3: Which specific phrases or visuals feel confusing or hard to believe?',
      ],
      privacyConfig,
      screeningQuestions: [
        {
          id: 'scr_cre_1',
          prompt: 'Do you influence or approve marketing, vendor, or enterprise software/service decisions?',
          options: ['Yes', 'No'],
          passOptions: ['Yes'],
        },
      ],
      surveyQuestions: [
        {
          id: 'q_clarity',
          prompt: 'The main message of this campaign concept is immediately clear and relevant to my business.',
          type: 'likert_5',
          options: ['1 - Strongly disagree', '2 - Disagree', '3 - Neutral', '4 - Agree', '5 - Strongly agree'],
          required: true,
          routingNote: 'Main message clarity score.',
          analysisNote: 'Aim for an average score of 4.0 or higher.',
        },
        {
          id: 'q_action',
          prompt: 'Which creative element caught your attention first?',
          type: 'single_choice',
          options: ['Headline claim', 'Visual aesthetic & layout', 'Quantified proof point', 'Nothing stood out'],
          required: true,
          routingNote: 'Checks what grabs attention first.',
          analysisNote: 'Compare % picked for each element.',
        },
        {
          id: 'q_skepticism',
          prompt: 'Did any claim feel overstated or unclear? If yes, which phrase?',
          type: 'open_text',
          options: [],
          required: false,
          routingNote: 'Optional box to catch confusing or unbelievable claims.',
          showIfQuestionId: 'q_action',
          showIfOperator: 'not_equals',
          showIfValue: 'Nothing stood out',
          analysisNote: 'Pull out exact words or claims that caused doubt.',
        },
      ],
      interviewGuide: [
        {
          id: 'int_cre_1',
          prompt: 'In one sentence, what do you think this brand is promising your organization based on the creative you reviewed?',
          probe: 'What makes that promise believable—or hard to believe—in your industry?',
          enableDynamicProbe: true,
        },
      ],
      collectionPlan: {
        sequence: 'Quick rating survey followed immediately by open-ended comprehension questions.',
        timeline: '10-day sprint before final creative production.',
        pilotTest: 'Check text clarity and skip rules on both laptop and phone.',
        qualityChecks: 'Check for rushed or very short open-ended answers.',
      },
      analysisPlan: {
        qualitativeApproach: 'Check if people understood the intended message and spot phrases that trigger doubt.',
        quantitativeApproach: 'Compare average clarity scores and what caught attention first.',
        biasChecks: 'Encourage honest critique in the intro so respondents do not just try to be polite.',
      },
    };
  }

  // Default: brand_awareness
  return {
    workspaceId,
    ownerId,
    title: options?.customTitle || 'Enterprise Brand Positioning & Creative Resonance Study',
    clientName,
    status: 'active',
    startDate,
    endDate,
    language,
    goal: 'See how business decision-makers view our brand positioning, visual look, and messaging—and find out what convinces them to shortlist us.',
    decisionContext: 'Guide Q1 brand refresh, campaign messaging priorities, and enterprise sales decks.',
    mixedMethodsDesign:
      'Numbers + Stories Together: Collect structured rating scores alongside 3 open-ended follow-up questions in one short session, then compare both side by side.',
    samplingPlan: {
      targetPopulation: 'Marketing, brand, procurement, and executive decision-makers at companies with 50+ staff.',
      quantTargetN: 60,
      qualTargetN: 20,
      strategy: 'Invite a balanced mix of contacts across mid-sized and large enterprises and different decision-making roles.',
      caveats:
        'These responses come from a selected group of business contacts we invited, not the entire market. Treat the findings as helpful signals from the people we reached rather than a full market census.',
    },
    researchQuestions: [
      'RQ1: How clearly do business buyers understand what makes our brand different from competitors?',
      'RQ2: Which messages and proof points best predict whether buyers will recommend or shortlist us?',
      'RQ3: Where do buyers hesitate or feel uncertain when looking at our brand and visuals?',
    ],
    privacyConfig,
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
        routingNote: 'Main clarity rating (1–5) for all qualified respondents.',
        analysisNote: 'Look at average score, spread, and % choosing 4 or 5 across company sizes.',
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
        routingNote: 'Main brand trust rating (1–5).',
        analysisNote: 'Compare with clarity score to see whether messaging or visuals lag behind.',
      },
      {
        id: 'q_nps',
        prompt: 'How likely are you to recommend or shortlist our brand for an upcoming strategic initiative? (0 = Not at all likely, 10 = Extremely likely)',
        type: 'nps_10',
        options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
        required: true,
        routingNote: 'Main recommendation (NPS) rating.',
        analysisNote: 'Review average, middle score, and Fans (9–10) vs. Unhappy (0–6) split.',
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
        routingNote: 'Lets respondents pick multiple top reasons.',
        analysisNote: 'Rank the most-picked items and compare across job roles.',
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
        routingNote: 'Skips the follow-up box if "No major hesitation" is chosen.',
        analysisNote: 'Spot the #1 hesitation and check interview quotes to see why it happens.',
      },
      {
        id: 'q_barrier_open',
        prompt: 'Briefly explain how that hesitation shows up during your vendor evaluation process.',
        type: 'open_text',
        options: [],
        required: false,
        routingNote: 'Follow-up comment box shown when a hesitation is selected.',
        showIfQuestionId: 'q_barrier',
        showIfOperator: 'not_equals',
        showIfValue: 'No major hesitation',
        analysisNote: 'Check tone and tag recurring hesitation reasons.',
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
      sequence: 'One ~7-minute session: consent, eligibility check, rating questions, and 3 open-ended prompts.',
      timeline: 'Week 1: Test run (3 colleagues) -> Weeks 2–3: Live invitations -> Week 4: Summary & report.',
      pilotTest: 'Check skip rules, consent clarity, and completion time before sending broadly.',
      qualityChecks: 'Watch for people clicking the same rating down every row, blank comment boxes, and small groups (< 30).',
    },
    analysisPlan: {
      qualitativeApproach: 'Tag open-ended comments into clear themes with real quotes, counts, and differing viewpoints.',
      quantitativeApproach: 'Check response breakdown, skipped answers, average/middle scores, and comparisons by role or company size.',
      biasChecks: 'Note when sample sizes are under 30, remember non-responders may differ, and keep facts separate from assumptions.',
    },
  };
}

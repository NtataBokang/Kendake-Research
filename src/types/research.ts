export type PrivacyRegime = 'POPIA' | 'GDPR' | 'CCPA' | 'CUSTOM';

export type StudyStatus = 'draft' | 'active' | 'closed';

export type StudyLanguage = 'en' | 'fr' | 'es' | 'zu' | 'af' | 'de';

export type ResearchTradition =
  | 'mixed_convergent'
  | 'mixed_explanatory'
  | 'mixed_exploratory'
  | 'thematic_analysis'
  | 'grounded_theory'
  | 'ethnography_case'
  | 'phenomenology'
  | 'quantitative_survey';

export type SurveyQuestionType =
  | 'likert_5'
  | 'nps_10'
  | 'single_choice'
  | 'multi_select'
  | 'open_text';

export type SentimentLabel = 'positive' | 'neutral' | 'negative';

export type AuditAction =
  | 'workspace_created'
  | 'study_created'
  | 'study_status_changed'
  | 'study_settings_updated'
  | 'methodology_updated'
  | 'question_edited'
  | 'privacy_updated'
  | 'data_exported'
  | 'record_redacted'
  | 'record_erased'
  | 'audio_transcribed'
  | 'sentiment_analyzed'
  | 'pdf_report_generated';

export interface ResearcherJournalEntry {
  id: string;
  entryType: 'reflexivity' | 'memo_open' | 'memo_axial' | 'memo_selective' | 'bracketing' | 'constant_comparison';
  title: string;
  content: string;
  phaseOrCode?: string;
  createdAt: string;
}

export interface CaseArtifact {
  id: string;
  sourceType: 'interview' | 'observation' | 'document';
  title: string;
  summary: string;
  triangulationNote: string;
  createdAt: string;
}

export interface ThematicGroup {
  id: string;
  name: string;
  stage: 'familiarization' | 'initial_coding' | 'theme_generation' | 'theme_review' | 'defined' | 'reported';
  codingLevel?: 'open' | 'axial' | 'selective';
  codes: string[];
  definition: string;
  memberCheckValidated?: boolean;
}

export interface AuditLog {
  id: string;
  workspaceId: string;
  studyId?: string;
  studyTitle?: string;
  ownerId: string;
  actorEmail: string;
  action: AuditAction;
  summary: string;
  createdAt?: unknown;
}

export interface PrivacyConfig {
  regime: PrivacyRegime;
  jurisdictionLabel: string;
  dataControllerName: string;
  contactEmail: string;
  consentVersion: string;
  anonymizeResponses: boolean;
  collectRespondentRole: boolean;
  collectCompanySize: boolean;
  collectOptionalEmail: boolean;
  retentionDays: number;
  crossBorderTransferNote: string;
  consentText: string;
  biasMitigationNote: string;
}

export interface ScreeningQuestion {
  id: string;
  prompt: string;
  options: string[];
  passOptions: string[];
}

export interface SurveyQuestion {
  id: string;
  prompt: string;
  type: SurveyQuestionType;
  options: string[];
  required: boolean;
  routingNote: string;
  showIfQuestionId?: string;
  showIfOperator?: 'equals' | 'not_equals';
  showIfValue?: string;
  skipIfQuestionId?: string;
  skipIfValueEquals?: string;
  analysisNote: string;
}

export interface InterviewPrompt {
  id: string;
  prompt: string;
  probe: string;
  enableDynamicProbe: boolean;
}

export interface SamplingPlan {
  targetPopulation: string;
  quantTargetN: number;
  qualTargetN: number;
  strategy: string;
  caveats: string;
}

export interface CollectionPlan {
  sequence: string;
  timeline: string;
  pilotTest: string;
  qualityChecks: string;
}

export interface AnalysisPlan {
  qualitativeApproach: string;
  quantitativeApproach: string;
  biasChecks: string;
}

export interface Workspace {
  id: string;
  name: string;
  industry: string;
  defaultPrivacyRegime: PrivacyRegime;
  dataControllerName: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AccountRole = 'admin' | 'researcher' | 'client' | 'respondent';

export interface UserProfile {
  uid: string;
  accountType: 'researcher' | 'client';
  displayName: string;
  organization: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClientPortalSnapshot {
  studyId: string;
  workspaceId: string;
  ownerId: string;
  workspaceName: string;
  clientName: string;
  title: string;
  status: StudyStatus;
  startDate?: string;
  endDate?: string;
  goal: string;
  researchQuestions: string[];
  researchTradition?: ResearchTradition;
  mixedMethodsDesign: string;
  language: StudyLanguage;
  privacyRegime: PrivacyRegime;
  quantTargetN: number;
  sharedClientEmails: string[];
  quantSummary: {
    totalSubmissions: number;
    screenedInCount: number;
    screenedOutCount: number;
    suppressedSubgroupCount?: number;
    roleBreakdown: { role: string; count: number }[];
    companySizeBreakdown: { size: string; count: number }[];
    questionStats: {
      questionId: string;
      prompt: string;
      type: SurveyQuestionType;
      answeredCount: number;
      missingCount: number;
      missingRatePct: number;
      mean?: number;
      median?: number;
      stdDev?: number;
      npsScore?: number;
      distribution: { label: string; count: number; pct: number }[];
    }[];
  };
  sentimentSummary?: {
    positive: number;
    neutral: number;
    negative: number;
    scoredCount: number;
  };
  themesSummary?: {
    theme: string;
    summary: string;
    supportingCodes: string[];
  }[];
  insightsSummary?: InsightRow[];
  limitationsNote?: string;
  updatedAt?: unknown;
}

export interface Study {
  id: string;
  workspaceId: string;
  ownerId: string;
  title: string;
  clientName: string;
  status: StudyStatus;
  startDate?: string;
  endDate?: string;
  language?: StudyLanguage;
  researchTradition?: ResearchTradition;
  integrationPurpose?: string;
  pilotMode?: boolean;
  sharedClientEmails?: string[];
  goal: string;
  decisionContext: string;
  mixedMethodsDesign: string;
  samplingPlan: SamplingPlan;
  researchQuestions: string[];
  privacyConfig: PrivacyConfig;
  screeningQuestions: ScreeningQuestion[];
  surveyQuestions: SurveyQuestion[];
  interviewGuide: InterviewPrompt[];
  collectionPlan: CollectionPlan;
  analysisPlan: AnalysisPlan;
  researcherJournal?: ResearcherJournalEntry[];
  caseArtifacts?: CaseArtifact[];
  thematicGroups?: ThematicGroup[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicStudy {
  studyId: string;
  workspaceId: string;
  ownerId: string;
  workspaceName: string;
  title: string;
  status: StudyStatus;
  startDate?: string;
  endDate?: string;
  language?: StudyLanguage;
  pilotMode?: boolean;
  privacyConfig: PrivacyConfig;
  screeningQuestions: ScreeningQuestion[];
  surveyQuestions: SurveyQuestion[];
  interviewGuide: InterviewPrompt[];
  updatedAt?: unknown;
}

export interface QualResponseItem {
  promptId: string;
  promptText: string;
  answer: string;
  followUpQuestion?: string;
  followUpAnswer?: string;
}

export interface AudioTranscriptItem {
  id: string;
  fileName: string;
  transcript: string;
  uploadedAt: string;
}

export interface Submission {
  id: string;
  studyId: string;
  ownerId: string;
  participantToken: string;
  consentAccepted: boolean;
  aiProcessingConsent?: boolean;
  retentionDays?: number;
  privacyRegime: PrivacyRegime;
  consentVersion: string;
  screenedIn: boolean;
  isPilot?: boolean;
  respondentMeta: {
    role?: string;
    companySize?: string;
    industry?: string;
    contactEmail?: string;
  };
  quantAnswers: Record<string, string | number | string[]>;
  qualResponses: QualResponseItem[];
  assignedCodes: string[];
  sentimentLabel?: SentimentLabel;
  sentimentScore?: number;
  sentimentSummary?: string;
  audioTranscripts?: AudioTranscriptItem[];
  redacted: boolean;
  createdAt?: unknown;
}

export interface CodebookEntry {
  code: string;
  definition: string;
  frequency: number;
  exampleQuotes: {
    participantToken: string;
    quote: string;
  }[];
}

export interface ThemeEntry {
  theme: string;
  summary: string;
  supportingCodes: string[];
  negativeCases: string;
}

export interface InsightRow {
  insight: string;
  evidence: string;
  confidence: string;
  implication: string;
  recommendedAction: string;
  sourceTokens?: string[];
  sourceQuestionIds?: string[];
  anonymizedQuotes?: { label: string; quote: string }[];
  verified?: boolean;
}

export interface AnalysisReport {
  id: string;
  studyId: string;
  ownerId: string;
  submissionCount: number;
  codebook: CodebookEntry[];
  themes: ThemeEntry[];
  insights: InsightRow[];
  assumptions: string[];
  missingDataNotes: string[];
  limitations: string[];
  nextSteps: string[];
  createdAt?: unknown;
}

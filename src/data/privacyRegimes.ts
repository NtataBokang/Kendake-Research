import type { PrivacyConfig, PrivacyRegime } from '../types/research';

export interface TerritoryOption {
  regime: PrivacyRegime;
  territoryLabel: string;
  shortLabel: string;
}

export const TERRITORY_OPTIONS: TerritoryOption[] = [
  { regime: 'POPIA', territoryLabel: 'South Africa (POPIA)', shortLabel: 'South Africa · POPIA' },
  { regime: 'GDPR', territoryLabel: 'Europe & UK (GDPR)', shortLabel: 'Europe / UK · GDPR' },
  { regime: 'CCPA', territoryLabel: 'California, US (CCPA)', shortLabel: 'California · CCPA' },
  { regime: 'CUSTOM', territoryLabel: 'Global / Custom NDA', shortLabel: 'Custom NDA' },
];

export interface PrivacyRegimePreset {
  regime: PrivacyRegime;
  jurisdictionLabel: string;
  statutoryBasis: string;
  defaultRetentionDays: number;
  crossBorderTransferNote: string;
  consentTemplate: (controllerName: string, contactEmail: string, retentionDays: number, anonymized: boolean) => string;
  participantRights: string[];
  checklist: string[];
}

export const PRIVACY_REGIME_PRESETS: Record<PrivacyRegime, PrivacyRegimePreset> = {
  POPIA: {
    regime: 'POPIA',
    jurisdictionLabel: 'South Africa — Protection of Personal Information Act (POPIA)',
    statutoryBasis: 'POPIA Section 11 (Consent & Purpose Specification) & Section 18 (Notification)',
    defaultRetentionDays: 365,
    crossBorderTransferNote:
      'Section 72 notice: Data is processed in cloud infrastructure with equivalent data-protection safeguards.',
    consentTemplate: (controllerName, contactEmail, retentionDays, anonymized) =>
      `In accordance with the Protection of Personal Information Act (POPIA) of South Africa, ${controllerName} (the Responsible Party) invites you to participate in this corporate brand and creative research study. ` +
      `Your responses are collected strictly for brand positioning, creative evaluation, and strategic decision-making. ` +
      (anonymized
        ? 'Responses are pseudonymized at collection using a random participant token; no direct personal identifiers are required.'
        : 'Any optional contact or corporate role details you choose to provide are stored with restricted access.') +
      ` Data will be retained for up to ${retentionDays} days and then deleted or permanently de-identified. Participation is voluntary, and you may withdraw consent, request access, correction, or deletion of your record at any time by quoting your participant token to ${contactEmail || 'our Information Officer'}.`,
    participantRights: [
      'Right to be notified prior to collection (POPIA s18)',
      'Right to request access to and correction/deletion of records (POPIA s23–s24)',
      'Right to withdraw consent and object to processing (POPIA s11(3))',
      'Right to lodge a complaint with the Information Regulator (South Africa)',
    ],
    checklist: [
      'Specify Responsible Party & Information Officer contact',
      'Apply purpose limitation and data minimization (POPIA s10–s13)',
      'Log explicit opt-in consent timestamp & version',
    ],
  },
  GDPR: {
    regime: 'GDPR',
    jurisdictionLabel: 'European Union / EEA & UK — General Data Protection Regulation (GDPR)',
    statutoryBasis: 'GDPR Article 6(1)(a) Explicit Informed Consent & Article 13 Transparency',
    defaultRetentionDays: 180,
    crossBorderTransferNote:
      'Chapter V safeguard: Processing outside the EEA relies on Standard Contractual Clauses / adequacy safeguards.',
    consentTemplate: (controllerName, contactEmail, retentionDays, anonymized) =>
      `Under the EU/UK General Data Protection Regulation (GDPR Art. 6(1)(a) & Art. 13), ${controllerName} acts as Data Controller for this research study. ` +
      `Your survey answers and open-ended responses are processed solely to evaluate brand strategy and creative communications. ` +
      (anonymized
        ? 'This study uses data-minimized pseudonymization: your answers are stored under a non-identifying participant token.'
        : 'Where corporate role or optional email is provided, it is segregated from public outputs and never shared with third-party marketers.') +
      ` Records are retained for ${retentionDays} days. You hold the right to access, rectify, restrict processing, data portability, and erasure ("right to be forgotten" under Art. 17) by contacting ${contactEmail || 'our Data Protection Contact'} with your participant token.`,
    participantRights: [
      'Right of access & data portability (GDPR Art. 15 & 20)',
      'Right to rectification and erasure ("right to be forgotten", Art. 16–17)',
      'Right to withdraw consent at any time without detriment (Art. 7(3))',
      'Right to lodge a complaint with a supervisory authority',
    ],
    checklist: [
      'Enforce explicit unbundled opt-in consent (Art. 7)',
      'Document legal basis, retention window, and international transfer notice',
      'Provide one-click erasure & PII redaction in Admin Workbench',
    ],
  },
  CCPA: {
    regime: 'CCPA',
    jurisdictionLabel: 'United States (California) — CCPA / CPRA Corporate Research Notice',
    statutoryBasis: 'CCPA/CPRA Notice at Collection & Purpose Limitation',
    defaultRetentionDays: 365,
    crossBorderTransferNote:
      'Data is used strictly for internal research and client brand analysis; we do not sell or share personal information for cross-context behavioral advertising.',
    consentTemplate: (controllerName, contactEmail, retentionDays, anonymized) =>
      `Notice at Collection (CCPA/CPRA): ${controllerName} collects your responses solely for corporate brand and creative research. ` +
      `We do not sell or share your personal information for cross-context behavioral advertising. ` +
      (anonymized
        ? 'Responses are stored under an anonymous participant token without personal contact details.'
        : 'Optional professional metadata is used strictly for aggregate segmentation.') +
      ` Retention period: ${retentionDays} days. You may exercise your right to know, delete, or correct your submission by contacting ${contactEmail || 'our privacy team'} with your participant token.`,
    participantRights: [
      'Right to know categories & specific pieces of data collected',
      'Right to delete personal information upon verified request',
      'Right to non-discrimination for exercising privacy rights',
    ],
    checklist: [
      'State "Do Not Sell or Share" commitment clearly at collection',
      'Limit collection to research-essential fields',
      'Support participant token lookup & deletion',
    ],
  },
  CUSTOM: {
    regime: 'CUSTOM',
    jurisdictionLabel: 'Custom Corporate Confidentiality & NDA Research Consent',
    statutoryBasis: 'Corporate Confidentiality & Voluntary Informed Participation',
    defaultRetentionDays: 365,
    crossBorderTransferNote:
      'All corporate feedback is treated as confidential and reported only in aggregate or anonymized quote form.',
    consentTemplate: (controllerName, contactEmail, retentionDays, anonymized) =>
      `${controllerName} invites your organization's perspective in this confidential mixed-methods brand research study. ` +
      (anonymized
        ? 'Your answers are recorded under an anonymous participant token and will never be attributed to you personally.'
        : 'Any role or company segment metadata is reported in aggregate unless separate written permission is granted.') +
      ` Data is retained for ${retentionDays} days. Participation is completely voluntary; contact ${contactEmail || 'the lead researcher'} with your participant token to modify or remove your response.`,
    participantRights: [
      'Voluntary participation and right to skip any open-ended prompt',
      'Confidential attribution controls',
      'Right to request removal of submitted record',
    ],
    checklist: [
      'Confirm alignment with client MSA/NDA confidentiality terms',
      'Review respondent anonymity before sharing executive decks',
    ],
  },
};

export function buildPrivacyConfig(
  regime: PrivacyRegime,
  controllerName: string,
  contactEmail: string,
  anonymizeResponses = true
): PrivacyConfig {
  const preset = PRIVACY_REGIME_PRESETS[regime];
  return {
    regime,
    jurisdictionLabel: preset.jurisdictionLabel,
    dataControllerName: controllerName,
    contactEmail,
    consentVersion: `${regime}-2026.1`,
    anonymizeResponses,
    collectRespondentRole: true,
    collectCompanySize: true,
    collectOptionalEmail: !anonymizeResponses,
    retentionDays: preset.defaultRetentionDays,
    crossBorderTransferNote: preset.crossBorderTransferNote,
    consentText: preset.consentTemplate(
      controllerName,
      contactEmail,
      preset.defaultRetentionDays,
      anonymizeResponses
    ),
    biasMitigationNote:
      'Use neutral, non-leading question framing; report sample size (n) and missing responses transparently; never attribute individual quotes without verification.',
  };
}

import { useState } from 'react';
import { ArrowRight, ExternalLink, Mail, ShieldCheck } from 'lucide-react';
import { PRIVACY_REGIME_PRESETS } from '../data/privacyRegimes';
import { PORTAL_TRANSLATIONS } from '../data/translations';
import type { PrivacyConfig, StudyLanguage } from '../types/research';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';

interface ConsentCollectorProps {
  studyTitle: string;
  privacyConfig: PrivacyConfig;
  language?: StudyLanguage;
  initialAiConsent?: boolean;
  onAccept: (aiProcessingConsent: boolean) => void;
  onBack?: () => void;
  backLabel?: string;
  onOpenGlossary?: (search?: string) => void;
}

export function ConsentCollector({
  studyTitle,
  privacyConfig,
  language = 'en',
  initialAiConsent = true,
  onAccept,
  onBack,
  backLabel,
  onOpenGlossary,
}: ConsentCollectorProps) {
  const [checked, setChecked] = useState(false);
  const [optOutAi, setOptOutAi] = useState(!initialAiConsent);
  const [showFullPolicy, setShowFullPolicy] = useState(false);
  const t = PORTAL_TRANSLATIONS[language] ?? PORTAL_TRANSLATIONS.en;
  const preset = PRIVACY_REGIME_PRESETS[privacyConfig.regime];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono text-blue-700 mb-1">
            {t.stepConsent} · {privacyConfig.regime}
          </p>
          <h1 className="text-xl font-bold text-slate-900">{studyTitle}</h1>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap"
          >
            {backLabel || t.changeStudy}
          </button>
        )}
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{privacyConfig.jurisdictionLabel}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onOpenGlossary && (
              <button
                type="button"
                onClick={() => onOpenGlossary('POPIA')}
                className="text-xs font-medium text-slate-600 hover:text-blue-700 hover:underline cursor-pointer"
              >
                Index of Terms
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFullPolicy(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Read Full Privacy &amp; {privacyConfig.regime} Policy
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">{privacyConfig.consentText}</p>

        <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-600">
          <div>
            <span className="block font-medium text-slate-900">{t.dataController}</span>
            <span>{privacyConfig.dataControllerName}</span>
          </div>
          <div>
            <span className="block font-medium text-slate-900">Purpose</span>
            <span>Research &amp; insights for this study only</span>
          </div>
          <div>
            <span className="block font-medium text-slate-900">{t.anonymization}</span>
            <span>
              {privacyConfig.anonymizeResponses ? t.pseudonymized : t.identifiableOptional}
            </span>
          </div>
          <div>
            <span className="block font-medium text-slate-900">{t.retentionLimit}</span>
            <span className="tabular-nums">
              {privacyConfig.retentionDays} {t.days}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 space-y-2">
          <p className="text-xs font-medium text-slate-800">{preset.statutoryBasis}</p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 list-disc pl-4">
            {preset.participantRights.map((right) => (
              <li key={right}>{right}</li>
            ))}
          </ul>
          {privacyConfig.contactEmail && (
            <p className="text-xs text-slate-600 flex items-center gap-1.5 pt-1">
              <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>
                Information Officer / Rights Requests:{' '}
                <strong className="text-slate-900">{privacyConfig.contactEmail}</strong>
              </span>
            </p>
          )}
        </div>

        <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-900">
            External AI Processing &amp; Self-Service Deletion Notice
          </p>
          <p>
            Unless you opt out below, open-ended responses are scrubbed for emails, phone numbers, URLs, and ID numbers on our server and processed via Google Gemini solely for neutral interview probing and thematic synthesis. Upon submitting, you will also receive a personal Deletion Code to erase your response immediately at any time.
          </p>
        </div>

        <p className="text-xs text-slate-500">{privacyConfig.crossBorderTransferNote}</p>
      </div>

      <div className="space-y-2.5">
        <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
          />
          <span className="text-sm text-slate-800">
            {t.consentCheckbox} ({privacyConfig.consentVersion})
          </span>
        </label>

        <label className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
          <input
            type="checkbox"
            checked={optOutAi}
            onChange={(e) => setOptOutAi(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
          />
          <span className="text-xs text-slate-700 leading-relaxed">
            <strong>Optional:</strong> Opt out of automated AI probing and AI text synthesis (my responses will only be included in manual researcher review and aggregate quantitative statistics).
          </span>
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={!checked}
          onClick={() => onAccept(!optOutAi)}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-lg cursor-pointer"
        >
          {t.continueEligibility}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {showFullPolicy && (
        <PrivacyPolicyModal
          studyTitle={studyTitle}
          privacyConfig={privacyConfig}
          onClose={() => setShowFullPolicy(false)}
        />
      )}
    </div>
  );
}

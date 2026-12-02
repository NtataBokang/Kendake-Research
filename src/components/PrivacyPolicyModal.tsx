import { Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { PRIVACY_REGIME_PRESETS } from '../data/privacyRegimes';
import type { PrivacyConfig, PrivacyRegime } from '../types/research';

interface PrivacyPolicyModalProps {
  onClose: () => void;
  privacyConfig?: PrivacyConfig | null;
  studyTitle?: string;
}

export function PrivacyPolicyModal({
  onClose,
  privacyConfig,
  studyTitle,
}: PrivacyPolicyModalProps) {
  const regime: PrivacyRegime = privacyConfig?.regime || 'POPIA';
  const preset = PRIVACY_REGIME_PRESETS[regime];
  const controllerName =
    privacyConfig?.dataControllerName || 'Kendake Research System (Geko Media)';
  const contactEmail = privacyConfig?.contactEmail || 'privacy@kendakeresearch.co.za';
  const retentionDays = privacyConfig?.retentionDays ?? preset.defaultRetentionDays;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-heading"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-700">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{regime} Compliance &amp; Privacy Notice</span>
            </div>
            <h2 id="privacy-policy-heading" className="text-xl font-bold text-slate-900">
              Privacy Policy &amp; Data Subject Rights
            </h2>
            {studyTitle && (
              <p className="text-xs text-slate-500">Study: {studyTitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy notice"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              1. Responsible Party &amp; Statutory Basis
            </h3>
            <p className="text-xs text-slate-600">
              <strong className="text-slate-900">Responsible Party / Data Controller:</strong>{' '}
              {controllerName}
            </p>
            <p className="text-xs text-slate-600">
              <strong className="text-slate-900">Applicable Framework:</strong>{' '}
              {preset.jurisdictionLabel} ({preset.statutoryBasis})
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              2. Purpose Specification &amp; Consent
            </h3>
            <p className="text-xs text-slate-600">
              Information submitted through K E N D A K E is collected solely for corporate brand,
              UX, or strategic research analysis under explicit, voluntary opt-in consent.
              Responses are never sold, rented, or used for third-party advertising.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              3. Data Minimization &amp; Security Safeguards
            </h3>
            <div className="flex items-start gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
              <Lock className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
              <p>
                {privacyConfig?.anonymizeResponses !== false
                  ? 'Submissions are pseudonymized at collection using a random participant token (KR-XXXXXXXX). No third-party tracking cookies or advertising pixels are used.'
                  : 'Optional role or contact fields are segregated inside owner-restricted Firestore records with strict access controls.'}{' '}
                All records are encrypted in transit (HTTPS/TLS) and at rest in Google Cloud Firestore,
                with database security rules restricting submission reads strictly to the authorized
                study owner.
              </p>
            </div>
          </section>

          <section className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              4. Retention Period &amp; Cross-Border Transfers
            </h3>
            <p className="text-xs text-slate-600">
              <strong className="text-slate-900">Retention Window:</strong> Up to{' '}
              <span className="font-mono">{retentionDays} days</span> from collection, after which
              records are permanently deleted or de-identified.
            </p>
            <p className="text-xs text-slate-600">{preset.crossBorderTransferNote}</p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">
              5. Your Rights (Access, Correction &amp; Deletion)
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600">
              {preset.participantRights.map((right) => (
                <li key={right}>{right}</li>
              ))}
            </ul>
            <div className="flex items-center gap-2 pt-2 text-xs text-slate-700">
              <Mail className="w-3.5 h-3.5 text-blue-700 shrink-0" />
              <span>
                You can delete your response immediately using your personal Deletion Code on the Respondent Portal, or quote your participant token to{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="font-medium text-blue-700 hover:underline"
                >
                  {contactEmail}
                </a>
                .
              </span>
            </div>
          </section>

          <section className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              6. Automated AI Processing &amp; Safeguards
            </h3>
            <p className="text-xs text-slate-600">
              When permitted by the respondent on the consent screen, open-ended answers and authorized interview transcripts are scrubbed server-side for email addresses, phone numbers, URLs, and 13-digit ID numbers before being transmitted over TLS to Google Gemini solely for neutral follow-up probing, sentiment classification, and thematic synthesis. Data is never used for advertising, and respondents may opt out of AI processing prior to starting any questionnaire.
            </p>
          </section>
        </div>

        <div className="pt-4 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            Close Notice
          </button>
        </div>
      </div>
    </div>
  );
}

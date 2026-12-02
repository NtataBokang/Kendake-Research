import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MessageSquare,
  Plus,
  Share2,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { Study } from '../../types/research';

interface ShareStudyModalProps {
  study: Study;
  workspaceName: string;
  saving?: boolean;
  onActivateStudy: () => Promise<void>;
  onOpenStandalonePortal: () => void;
  onOpenClientPortal?: () => void;
  onUpdateClientAccess?: (emails: string[]) => Promise<void>;
  onClose: () => void;
}

export function ShareStudyModal({
  study,
  workspaceName,
  saving = false,
  onActivateStudy,
  onOpenStandalonePortal,
  onOpenClientPortal,
  onUpdateClientAccess,
  onClose,
}: ShareStudyModalProps) {
  const [activeAudience, setActiveAudience] = useState<'respondent' | 'client'>('respondent');
  const [copied, setCopied] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState<string | null>(null);
  const [newClientEmail, setNewClientEmail] = useState('');
  const [emailList, setEmailList] = useState<string[]>(study.sharedClientEmails || []);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [savingAccess, setSavingAccess] = useState(false);

  const respondentUrl = `${window.location.origin}/?study=${encodeURIComponent(study.id)}`;
  const clientPortalUrl = `${window.location.origin}/?clientStudy=${encodeURIComponent(study.id)}`;
  const activeUrl = activeAudience === 'respondent' ? respondentUrl : clientPortalUrl;

  const shareText =
    activeAudience === 'respondent'
      ? `You are invited to complete the "${study.title}" questionnaire (${study.privacyConfig.regime} compliant): ${respondentUrl}`
      : `View the read-only Executive Readout for "${study.title}" on Kendake Research: ${clientPortalUrl}`;

  const mailtoHref =
    activeAudience === 'respondent'
      ? `mailto:?subject=${encodeURIComponent(
          `${study.title} — Research Questionnaire`
        )}&body=${encodeURIComponent(
          `Hello,\n\nPlease complete the ${study.title} questionnaire for ${workspaceName} using the direct respondent link below:\n\n${respondentUrl}\n\nYour responses are protected under ${study.privacyConfig.regime}.\n`
        )}`
      : `mailto:?subject=${encodeURIComponent(
          `${study.title} — Client Executive Readout`
        )}&body=${encodeURIComponent(
          `Hello,\n\nYou have been granted read-only Client Stakeholder access to the aggregated readout for "${study.title}" (${workspaceName}):\n\n${clientPortalUrl}\n\nSign in with your invited Google email address to view live charts, themes, and download the Executive PDF.\n`
        )}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setSharedFeedback('Copy the link from the box above.');
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: study.title,
          text:
            activeAudience === 'respondent'
              ? `Complete the ${study.title} questionnaire`
              : `View the ${study.title} executive readout`,
          url: activeUrl,
        });
        setSharedFeedback('Share sheet opened.');
        return;
      } catch {
        // User cancelled or share unsupported — fall back to copy
      }
    }
    await handleCopy();
    setSharedFeedback('Direct link copied to clipboard.');
  }

  async function handleAddClientEmail(e: React.FormEvent) {
    e.preventDefault();
    setEmailError(null);
    const normalized = newClientEmail.trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setEmailError('Enter a valid Google email address.');
      return;
    }
    if (emailList.includes(normalized)) {
      setNewClientEmail('');
      return;
    }
    if (emailList.length >= 10) {
      setEmailError('Maximum 10 client stakeholder emails per study.');
      return;
    }

    const next = [...emailList, normalized];
    setEmailList(next);
    setNewClientEmail('');

    if (onUpdateClientAccess) {
      setSavingAccess(true);
      try {
        await onUpdateClientAccess(next);
        setSharedFeedback(`Granted Client Portal access to ${normalized}.`);
      } catch (err) {
        setEmailError(err instanceof Error ? err.message : 'Unable to save client access.');
      } finally {
        setSavingAccess(false);
      }
    }
  }

  async function handleRemoveClientEmail(email: string) {
    const next = emailList.filter((e) => e !== email);
    setEmailList(next);
    if (onUpdateClientAccess) {
      setSavingAccess(true);
      try {
        await onUpdateClientAccess(next);
        setSharedFeedback(`Removed Client Portal access for ${email}.`);
      } catch (err) {
        setEmailError(err instanceof Error ? err.message : 'Unable to update client access.');
      } finally {
        setSavingAccess(false);
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-questionnaire-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="space-y-1">
            <p className="text-xs font-mono text-blue-700">Role-Separated Access &amp; Links</p>
            <h2 id="share-questionnaire-title" className="text-lg font-bold text-slate-900">
              Share Study
            </h2>
            <p className="text-xs text-slate-500">
              {workspaceName} · {study.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Audience Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setActiveAudience('respondent');
              setCopied(false);
              setSharedFeedback(null);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeAudience === 'respondent'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Respondent Link
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveAudience('client');
              setCopied(false);
              setSharedFeedback(null);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeAudience === 'client'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Client Read-Only Portal
          </button>
        </div>

        {activeAudience === 'respondent' && study.status !== 'active' && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-amber-950">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                This questionnaire is currently <strong>{study.status}</strong>. Respondents opening
                the link will not be able to submit responses until it is set to <strong>Active</strong>.
              </span>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={onActivateStudy}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {saving ? 'Activating...' : 'Set Status to Active (Live)'}
            </button>
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            {activeAudience === 'respondent'
              ? 'Direct Respondent Questionnaire URL'
              : 'Direct Client Stakeholder Portal URL'}
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                readOnly
                value={activeUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-700"
              />
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            {activeAudience === 'respondent'
              ? 'Respondents land directly on consent and this study’s questions without seeing admin menus or client dashboards.'
              : 'Clients view aggregated charts, thematic insights, and PDF downloads only. Raw respondent submissions and emails stay hidden.'}
          </p>
        </div>

        {activeAudience === 'client' && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Users className="w-3.5 h-3.5 text-blue-700" />
              <span>Authorized Client Google Emails</span>
            </div>

            <form onSubmit={handleAddClientEmail} className="flex items-center gap-2">
              <input
                type="email"
                value={newClientEmail}
                onChange={(e) => setNewClientEmail(e.target.value)}
                placeholder="stakeholder@clientcompany.com"
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
              <button
                type="submit"
                disabled={savingAccess}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {savingAccess ? 'Saving...' : 'Invite'}
              </button>
            </form>

            {emailError && <p className="text-xs text-red-700">{emailError}</p>}

            {emailList.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                No external client emails added yet. Add a stakeholder email above to sync the read-only readout for their login.
              </p>
            ) : (
              <div className="space-y-1.5">
                {emailList.map((email) => (
                  <div
                    key={email}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  >
                    <span className="font-mono text-slate-800 truncate">{email}</span>
                    <button
                      type="button"
                      disabled={savingAccess}
                      onClick={() => handleRemoveClientEmail(email)}
                      aria-label={`Remove ${email}`}
                      className="text-slate-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          <a
            href={mailtoHref}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <Mail className="w-3.5 h-3.5" />
            Email
          </a>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            WhatsApp
          </a>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (activeAudience === 'client' && onOpenClientPortal) {
                onOpenClientPortal();
              } else {
                onOpenStandalonePortal();
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Page
          </button>
        </div>

        {sharedFeedback && (
          <p className="text-xs font-medium text-emerald-700">{sharedFeedback}</p>
        )}
      </div>
    </div>
  );
}

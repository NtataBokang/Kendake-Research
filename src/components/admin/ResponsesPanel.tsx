import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  EyeOff,
  Loader2,
  Mic,
  Search,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { exportSubmissionsToCsv, parseCsvRows } from '../../utils/csvImport';
import type { Study, Submission } from '../../types/research';

interface ResponsesPanelProps {
  study: Study;
  submissions: Submission[];
  importedQualText: string;
  onUpdateImportedQualText: (text: string) => void;
  onTagSubmission: (submission: Submission, codes: string[]) => Promise<void>;
  onRedactSubmission: (submission: Submission) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
  onPurgeExpiredSubmissions?: (expiredIds: string[]) => Promise<void>;
  onImportCsvSubmissions: (rows: Record<string, string>[]) => Promise<void>;
  onAttachAudioTranscript: (
    targetSubmissionId: string | 'new',
    fileName: string,
    transcript: string
  ) => Promise<void>;
  onAuditExportCsv: () => Promise<void>;
}

function getCreatedAtMs(createdAt: unknown): number | null {
  if (!createdAt) return null;
  if (typeof createdAt === 'number') return createdAt;
  if (typeof createdAt === 'string') {
    const t = Date.parse(createdAt);
    return Number.isNaN(t) ? null : t;
  }
  if (typeof createdAt === 'object') {
    const obj = createdAt as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      return obj.toDate().getTime();
    }
    if (typeof obj.seconds === 'number') {
      return obj.seconds * 1000;
    }
  }
  return null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(file);
  });
}

export function ResponsesPanel({
  study,
  submissions,
  importedQualText,
  onUpdateImportedQualText,
  onTagSubmission,
  onRedactSubmission,
  onDeleteSubmission,
  onPurgeExpiredSubmissions,
  onImportCsvSubmissions,
  onAttachAudioTranscript,
  onAuditExportCsv,
}: ResponsesPanelProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Retention expiry state
  const [confirmPurgeExpired, setConfirmPurgeExpired] = useState(false);
  const [purgingExpired, setPurgingExpired] = useState(false);

  // Audio transcription state
  const [audioTargetId, setAudioTargetId] = useState<string>('new');
  const [audioConsentConfirmed, setAudioConsentConfirmed] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const retentionDays = study.privacyConfig.retentionDays || 365;
  const expiredSubmissionIds = useMemo(() => {
    const cutoffMs = Date.now() - retentionDays * 86400 * 1000;
    return submissions
      .filter((s) => {
        const ms = getCreatedAtMs(s.createdAt);
        return ms !== null && ms < cutoffMs;
      })
      .map((s) => s.id);
  }, [submissions, retentionDays]);

  const filtered = submissions.filter((s) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const textBlob = [
      s.participantToken,
      s.respondentMeta?.role ?? '',
      s.respondentMeta?.companySize ?? '',
      s.assignedCodes.join(' '),
      s.sentimentLabel ?? '',
      ...s.qualResponses.map((r) => `${r.answer} ${r.followUpAnswer ?? ''}`),
      ...(s.audioTranscripts || []).map((t) => `${t.fileName} ${t.transcript}`),
    ]
      .join(' ')
      .toLowerCase();
    return textBlob.includes(q);
  });

  async function handleDownloadCsv() {
    const csv = exportSubmissionsToCsv(study, submissions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${study.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-submissions.csv`;
    a.click();
    URL.revokeObjectURL(url);
    await onAuditExportCsv();
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportNotice(null);
    const text = await file.text();
    if (file.name.toLowerCase().endsWith('.csv')) {
      const rows = parseCsvRows(text);
      if (rows.length === 0) {
        setImportNotice('Uploaded CSV contained no data rows.');
        return;
      }
      await onImportCsvSubmissions(rows);
      setImportNotice(`Imported ${rows.length} CSV records into this study.`);
    } else {
      onUpdateImportedQualText(
        importedQualText ? `${importedQualText}\n\n--- ${file.name} ---\n${text}` : text
      );
      setImportNotice(`Attached transcript "${file.name}" for qualitative coding.`);
    }
    e.target.value = '';
  }

  async function handleAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioError(null);
    setImportNotice(null);

    if (file.size > 14 * 1024 * 1024) {
      setAudioError('Please upload an interview audio file under 14 MB (or under 3.2 MB on Vercel serverless).');
      e.target.value = '';
      return;
    }

    setTranscribing(true);
    try {
      const base64Audio = await fileToBase64(file);
      const res = await fetch('/api/gemini/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: file.type || 'audio/mp3',
          base64Audio,
          fileName: file.name,
        }),
      });
      if (res.status === 413) {
        throw new Error(
          'Audio file exceeds Vercel’s 4.5 MB serverless limit. Please trim or compress the file under 3.2 MB.'
        );
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Audio transcription failed.');
      }

      await onAttachAudioTranscript(audioTargetId, file.name, data.transcript);
      setAudioConsentConfirmed(false);
      setImportNotice(`Transcribed "${file.name}" and linked verbatim text to participant record.`);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Unable to transcribe audio file.');
    } finally {
      setTranscribing(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Responses ({submissions.length})</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            Import CSV / Transcript
            <input
              type="file"
              accept=".csv,.txt,.md"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          <button
            type="button"
            disabled={submissions.length === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Raw CSV
          </button>
        </div>
      </div>

      {/* Retention Policy Enforcement */}
      {expiredSubmissionIds.length > 0 && onPurgeExpiredSubmissions && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">
                {expiredSubmissionIds.length} record(s) exceeded your {retentionDays}-day retention limit
              </p>
              <p className="text-amber-900 mt-0.5">
                Under {study.privacyConfig.regime} storage-limitation rules, expired personal research records should be permanently erased.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!confirmPurgeExpired ? (
              <button
                type="button"
                onClick={() => setConfirmPurgeExpired(true)}
                className="px-3 py-1.5 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Purge Expired ({expiredSubmissionIds.length})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={purgingExpired}
                  onClick={async () => {
                    setPurgingExpired(true);
                    try {
                      await onPurgeExpiredSubmissions(expiredSubmissionIds);
                      setImportNotice(
                        `Purged ${expiredSubmissionIds.length} expired record(s) exceeding ${retentionDays}-day retention.`
                      );
                      setConfirmPurgeExpired(false);
                    } finally {
                      setPurgingExpired(false);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {purgingExpired ? 'Purging...' : 'Confirm Purge'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmPurgeExpired(false)}
                  className="px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:underline cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Audio Interview Transcription Module */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Mic className="w-4 h-4 text-blue-700" />
            <span>Audio Transcription</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={audioTargetId}
              onChange={(e) => setAudioTargetId(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
              aria-label="Target participant record"
            >
              <option value="new">Create new interview record</option>
              {submissions.map((s) => (
                <option key={s.id} value={s.id}>
                  Link to {s.participantToken} ({s.respondentMeta?.role || 'Participant'})
                </option>
              ))}
            </select>

            <label
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white rounded-lg whitespace-nowrap ${
                transcribing || (audioTargetId === 'new' && !audioConsentConfirmed)
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-slate-900 hover:bg-slate-800 cursor-pointer'
              }`}
            >
              {transcribing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              {transcribing ? 'Transcribing Audio...' : 'Upload Audio File'}
              <input
                type="file"
                accept="audio/*,.mp3,.wav,.webm,.m4a,.ogg"
                disabled={transcribing || (audioTargetId === 'new' && !audioConsentConfirmed)}
                onChange={handleAudioUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {audioTargetId === 'new' && (
          <label className="flex items-start gap-2.5 pt-2 border-t border-slate-100 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={audioConsentConfirmed}
              onChange={(e) => setAudioConsentConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>
              I confirm the interviewee provided verifiable {study.privacyConfig.regime} consent for recording, external transcription, and {retentionDays}-day storage.
            </span>
          </label>
        )}
      </div>

      {audioError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {audioError}
        </div>
      )}

      {importNotice && (
        <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
          {importNotice}
        </div>
      )}

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by token, role, sentiment, code, or transcript..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />
        </div>
      </div>

      {/* Transcript / Notes Scratchpad */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
        <label className="block text-xs font-semibold text-slate-800">
          External Interview Transcripts / Qualitative Field Notes (Included in Analysis)
        </label>
        <textarea
          rows={3}
          value={importedQualText}
          onChange={(e) => onUpdateImportedQualText(e.target.value)}
          placeholder="Paste raw interview notes or upload a .txt/.md transcript above to include alongside Respondent Portal submissions..."
          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-blue-700"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            {submissions.length === 0
              ? 'No respondent submissions recorded yet'
              : 'No submissions match your search'}
          </p>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            {submissions.length === 0
              ? 'Share the Respondent Portal link, import a CSV dataset, or upload an interview audio file to start analyzing real corporate responses.'
              : 'Try clearing the search query to view all records.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sub) => (
            <div key={sub.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {sub.participantToken}
                  </span>
                  {sub.isPilot && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-amber-700">Pilot Response</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    {sub.privacyRegime} ({sub.consentVersion})
                  </span>
                  {sub.respondentMeta?.role && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{sub.respondentMeta.role}</span>
                    </>
                  )}
                  {sub.respondentMeta?.companySize && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{sub.respondentMeta.companySize}</span>
                    </>
                  )}
                  {sub.sentimentLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono font-semibold ${
                          sub.sentimentLabel === 'positive'
                            ? 'text-emerald-700'
                            : sub.sentimentLabel === 'negative'
                              ? 'text-red-700'
                              : 'text-slate-600'
                        }`}
                      >
                        Sentiment: {sub.sentimentLabel} (
                        {typeof sub.sentimentScore === 'number'
                          ? sub.sentimentScore.toFixed(2)
                          : '—'}
                        )
                      </span>
                    </>
                  )}
                  {sub.redacted && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 font-medium">PII Redacted</span>
                    </>
                  )}
                  {sub.aiProcessingConsent === false && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-700 font-semibold">AI Opt-Out</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!sub.redacted && (
                    <button
                      type="button"
                      onClick={() => onRedactSubmission(sub)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      Redact PII
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteSubmission(sub.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Erase Record
                  </button>
                </div>
              </div>

              {/* Quant & Open-Text Snapshot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                {study.surveyQuestions.map((q) => {
                  const val = sub.quantAnswers?.[q.id];
                  const display = Array.isArray(val) ? val.join(', ') : val ?? 'Missing';
                  return (
                    <div key={q.id} className="p-2.5 bg-slate-50 rounded-lg">
                      <span className="block text-slate-500 truncate">{q.prompt}</span>
                      <span className="block font-medium text-slate-900 mt-0.5 tabular-nums">
                        {String(display)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Qual Verbatim Answers */}
              {sub.qualResponses.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  {sub.qualResponses.map((qr) => (
                    <div key={qr.promptId} className="text-xs space-y-1">
                      <p className="font-medium text-slate-700">{qr.promptText}</p>
                      <p className="text-slate-900 leading-relaxed">
                        {qr.answer || <span className="italic text-slate-400">No response</span>}
                      </p>
                      {qr.followUpQuestion && (
                        <p className="text-slate-600 pl-3">
                          Probe: {qr.followUpQuestion} —{' '}
                          <span className="text-slate-900">{qr.followUpAnswer || 'Skipped'}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Audio Transcripts */}
              {sub.audioTranscripts && sub.audioTranscripts.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-800">Linked Interview Audio Transcripts</p>
                  {sub.audioTranscripts.map((at) => (
                    <div key={at.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                      <p className="font-mono text-slate-600">
                        {at.fileName} · {at.uploadedAt.slice(0, 10)}
                      </p>
                      <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {at.transcript}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {sub.sentimentSummary && (
                <p className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg">
                  <strong className="text-slate-800">Sentiment Note:</strong> {sub.sentimentSummary}
                </p>
              )}

              {/* Manual Qualitative Code Tagging */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Tag className="w-3.5 h-3.5" />
                  <span>Codes:</span>
                  <span className="font-mono text-slate-900">
                    {sub.assignedCodes.length > 0 ? sub.assignedCodes.join(', ') : 'Untagged'}
                  </span>
                </div>
                <div className="flex items-center gap-2 sm:ml-auto">
                  <input
                    type="text"
                    value={codeInputs[sub.id] ?? sub.assignedCodes.join(', ')}
                    onChange={(e) =>
                      setCodeInputs((prev) => ({ ...prev, [sub.id]: e.target.value }))
                    }
                    placeholder="e.g., ROI_PROOF, VISUAL_TRUST"
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded-md w-56"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const raw = codeInputs[sub.id] ?? sub.assignedCodes.join(', ');
                      const parsed = raw
                        .split(',')
                        .map((c) => c.trim())
                        .filter(Boolean);
                      onTagSubmission(sub, parsed);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md cursor-pointer"
                  >
                    Save Codes
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

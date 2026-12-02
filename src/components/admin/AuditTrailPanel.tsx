import { useState } from 'react';
import { Search } from 'lucide-react';
import type { AuditAction, AuditLog } from '../../types/research';

interface AuditTrailPanelProps {
  logs: AuditLog[];
  workspaceName: string;
}

const ACTION_LABELS: Record<AuditAction, string> = {
  workspace_created: 'Workspace Created',
  study_created: 'Study Created',
  study_status_changed: 'Status Changed',
  study_settings_updated: 'Settings Updated',
  methodology_updated: 'Methodology Updated',
  question_edited: 'Questions Edited',
  privacy_updated: 'Privacy Updated',
  data_exported: 'CSV Exported',
  record_redacted: 'PII Redacted',
  record_erased: 'Record Erased',
  audio_transcribed: 'Audio Transcribed',
  sentiment_analyzed: 'Sentiment Analyzed',
  pdf_report_generated: 'PDF Report Generated',
};

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Pending';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  return String(ts);
}

export function AuditTrailPanel({ logs, workspaceName }: AuditTrailPanelProps) {
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const sorted = [...logs].sort((a, b) => {
    const tA =
      a.createdAt && typeof a.createdAt === 'object' && 'seconds' in a.createdAt
        ? (a.createdAt as { seconds: number }).seconds
        : 0;
    const tB =
      b.createdAt && typeof b.createdAt === 'object' && 'seconds' in b.createdAt
        ? (b.createdAt as { seconds: number }).seconds
        : 0;
    return tB - tA;
  });

  const filtered = sorted.filter((log) => {
    if (actionFilter !== 'all' && log.action !== actionFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        log.summary.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        (log.studyTitle || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200">
        <h2 className="text-xl font-bold text-slate-900">Audit Trail · {workspaceName}</h2>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, study, or action details..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
        >
          <option value="all">All Governance Actions</option>
          {Object.entries(ACTION_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          No audit events recorded for this filter yet. Actions such as study creation, question edits, and CSV exports will appear here automatically.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Study</th>
                <th className="py-3 px-4 font-semibold">Actor</th>
                <th className="py-3 px-4 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatTimestamp(log.createdAt)}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {ACTION_LABELS[log.action] || log.action}
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-[180px] truncate">
                    {log.studyTitle || 'Workspace'}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {log.actorEmail}
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-md">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type { QuantSummary } from '../../utils/quantStats';
import type { Study, Submission } from '../../types/research';

interface DataSummaryChartsProps {
  study: Study;
  submissions: Submission[];
  quant: QuantSummary;
  onExportCsv?: () => void;
  compact?: boolean;
}

const CHART_PALETTE = ['#1D4ED8', '#0F766E', '#475569', '#D97706', '#64748B'];

export function DataSummaryCharts({
  study,
  submissions,
  quant,
  onExportCsv,
  compact = false,
}: DataSummaryChartsProps) {
  const targetN = Math.max(1, study.samplingPlan.quantTargetN || 50);
  const completionPct = Math.min(100, Math.round((quant.screenedInCount / targetN) * 100));

  const responseProgressData = [
    { name: 'Screened In', count: quant.screenedInCount },
    { name: 'Screened Out', count: quant.screenedOutCount },
    { name: 'Target Remaining', count: Math.max(0, targetN - quant.screenedInCount) },
  ];

  const sentimentCounts = submissions.reduce(
    (acc, s) => {
      if (s.sentimentLabel === 'positive') acc.positive++;
      else if (s.sentimentLabel === 'negative') acc.negative++;
      else if (s.sentimentLabel === 'neutral') acc.neutral++;
      return acc;
    },
    { positive: 0, neutral: 0, negative: 0 }
  );
  const hasSentiment =
    sentimentCounts.positive + sentimentCounts.neutral + sentimentCounts.negative > 0;

  const sentimentData = [
    { name: 'Positive', value: sentimentCounts.positive, color: '#16A34A' },
    { name: 'Neutral', value: sentimentCounts.neutral, color: '#64748B' },
    { name: 'Negative', value: sentimentCounts.negative, color: '#DC2626' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Response Progress &amp; Who Replied
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              {quant.screenedInCount} of {targetN} target replies collected ({completionPct}% of goal)
            </p>
          </div>
          {onExportCsv && (
            <button
              type="button"
              disabled={submissions.length === 0}
              onClick={onExportCsv}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download Raw CSV
            </button>
          )}
        </div>
      )}

      {submissions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
          No respondent submissions yet. Response rate and demographic charts will populate automatically as corporate participants submit responses.
        </div>
      ) : (
        <div className="space-y-3">
          {(quant.suppressedSubgroupCount ?? 0) > 0 && (
            <p className="text-xs text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-3.5 py-2">
              Small-group privacy: {quant.suppressedSubgroupCount} small group(s) with fewer than 5 replies are hidden to protect anonymity.
            </p>
          )}
          <div className={`grid grid-cols-1 ${hasSentiment ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-4`}>
            {/* Response Progress & Role Breakdown */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">Replies by Job Role</p>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  n = {quant.screenedInCount}
                </span>
              </div>
              {quant.roleBreakdown.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-center px-4 bg-slate-50 border border-slate-100 rounded-lg">
                  <p className="text-xs text-slate-500">
                    Role breakdown hidden until at least 5 people reply per group.
                  </p>
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={quant.roleBreakdown}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        type="category"
                        dataKey="role"
                        width={120}
                        tick={{ fontSize: 11, fill: '#0F172A' }}
                      />
                      <Tooltip
                        contentStyle={{
                          fontSize: '12px',
                          borderRadius: '8px',
                          borderColor: '#E2E8F0',
                        }}
                      />
                      <Bar dataKey="count" fill="#1D4ED8" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

          {/* Company Size & Target Completion */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900">
                Company Size &amp; Goal Progress
              </p>
              <span className="text-xs font-mono text-blue-700 tabular-nums">
                {completionPct}% of goal
              </span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={
                    quant.companySizeBreakdown.length > 0
                      ? quant.companySizeBreakdown.map((d) => ({ label: d.size, count: d.count }))
                      : responseProgressData.map((d) => ({ label: d.name, count: d.count }))
                  }
                  margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: '#475569' }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      borderColor: '#E2E8F0',
                    }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {(quant.companySizeBreakdown.length > 0
                      ? quant.companySizeBreakdown
                      : responseProgressData
                    ).map((_, idx) => (
                      <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sentiment Breakdown Chart */}
          {hasSentiment && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900">Open-Ended Tone Split</p>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {sentimentCounts.positive + sentimentCounts.neutral + sentimentCounts.negative} scored
                </span>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sentimentData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {sentimentData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        fontSize: '12px',
                        borderRadius: '8px',
                        borderColor: '#E2E8F0',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-center gap-4 text-xs text-slate-600">
                <span>Positive: <strong className="font-mono tabular-nums text-emerald-700">{sentimentCounts.positive}</strong></span>
                <span>Neutral: <strong className="font-mono tabular-nums text-slate-700">{sentimentCounts.neutral}</strong></span>
                <span>Negative: <strong className="font-mono tabular-nums text-red-700">{sentimentCounts.negative}</strong></span>
              </div>
            </div>
          )}
        </div>
        </div>
      )}
    </div>
  );
}

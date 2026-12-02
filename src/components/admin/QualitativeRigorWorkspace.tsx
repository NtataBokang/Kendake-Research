import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Download, Layers, Plus, Trash2 } from 'lucide-react';
import type {
  CaseArtifact,
  ResearcherJournalEntry,
  Study,
  Submission,
  ThematicGroup,
} from '../../types/research';

interface QualitativeRigorWorkspaceProps {
  study: Study;
  submissions: Submission[];
  saving?: boolean;
  onUpdateQualitativeRigor: (patch: {
    thematicGroups?: ThematicGroup[];
    researcherJournal?: ResearcherJournalEntry[];
    caseArtifacts?: CaseArtifact[];
  }) => Promise<void>;
  onOpenGlossary?: (search?: string) => void;
}

const BRAUN_CLARKE_STAGES: {
  id: ThematicGroup['stage'];
  label: string;
  guidance: string;
}[] = [
  {
    id: 'familiarization',
    label: '1. Read & Review',
    guidance: 'Read through transcripts and open-ended replies to spot early ideas.',
  },
  {
    id: 'initial_coding',
    label: '2. Tag Topics',
    guidance: 'Attach short topic tags to helpful quotes across all replies.',
  },
  {
    id: 'theme_generation',
    label: '3. Group Themes',
    guidance: 'Group related topic tags together into bigger overall themes.',
  },
  {
    id: 'theme_review',
    label: '4. Double-Check',
    guidance: 'Make sure every theme fits the real quotes, including dissenting views.',
  },
  {
    id: 'defined',
    label: '5. Name & Explain',
    guidance: 'Write a clear name and plain-English summary for each theme.',
  },
  {
    id: 'reported',
    label: '6. Share Findings',
    guidance: 'Present the final themes alongside real participant quotes.',
  },
];

const JOURNAL_TYPES: {
  id: ResearcherJournalEntry['entryType'];
  label: string;
  hint: string;
}[] = [
  {
    id: 'reflexivity',
    label: 'Bias Check (Reflexivity)',
    hint: 'Note any personal or client assumptions that could color how you read replies.',
  },
  {
    id: 'bracketing',
    label: 'Set Aside Assumptions (Bracketing)',
    hint: 'Park your own expectations so you describe people’s actual experience accurately.',
  },
  {
    id: 'constant_comparison',
    label: 'Compare With Earlier Replies',
    hint: 'Check how new feedback compares with earlier themes and note any surprises.',
  },
  {
    id: 'memo_open',
    label: 'Early Topic Idea (Open Note)',
    hint: 'Jot down rough ideas while reading replies line by line.',
  },
  {
    id: 'memo_axial',
    label: 'How Themes Connect (Link Note)',
    hint: 'Explain how different causes, complaints, and outcomes relate to one another.',
  },
  {
    id: 'memo_selective',
    label: 'Core Takeaway (Big Picture Note)',
    hint: 'Sum up the main story that ties all your themes together.',
  },
];

export function QualitativeRigorWorkspace({
  study,
  submissions,
  saving = false,
  onUpdateQualitativeRigor,
  onOpenGlossary,
}: QualitativeRigorWorkspaceProps) {
  const thematicGroups = study.thematicGroups || [];
  const journalEntries = study.researcherJournal || [];
  const caseArtifacts = study.caseArtifacts || [];

  // Unique codes extracted from tagged submissions
  const existingCodes = useMemo(() => {
    const counts = new Map<string, number>();
    submissions.forEach((s) => {
      (s.assignedCodes || []).forEach((c) => {
        const clean = c.trim();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count);
  }, [submissions]);

  // Thematic Group creator state
  const [themeName, setThemeName] = useState('');
  const [themeStage, setThemeStage] = useState<ThematicGroup['stage']>('theme_generation');
  const [codingLevel, setCodingLevel] = useState<'open' | 'axial' | 'selective' | ''>('');
  const [themeCodesInput, setThemeCodesInput] = useState('');
  const [themeDefinition, setThemeDefinition] = useState('');

  // Journal entry state
  const [journalType, setJournalType] =
    useState<ResearcherJournalEntry['entryType']>('reflexivity');
  const [journalTitle, setJournalTitle] = useState('');
  const [journalPhaseOrCode, setJournalPhaseOrCode] = useState('');
  const [journalContent, setJournalContent] = useState('');

  // Case Artifact state
  const [artifactSourceType, setArtifactSourceType] =
    useState<CaseArtifact['sourceType']>('interview');
  const [artifactTitle, setArtifactTitle] = useState('');
  const [artifactSummary, setArtifactSummary] = useState('');
  const [artifactTriangulationNote, setArtifactTriangulationNote] = useState('');

  const distinctArtifactTypes = useMemo(
    () => new Set(caseArtifacts.map((a) => a.sourceType)).size,
    [caseArtifacts]
  );

  async function handleAddTheme(e: React.FormEvent) {
    e.preventDefault();
    if (!themeName.trim() || !themeDefinition.trim()) return;
    const parsedCodes = themeCodesInput
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const nextItem: ThematicGroup = {
      id: `thm_${Date.now().toString(36)}`,
      name: themeName.trim().slice(0, 120),
      stage: themeStage,
      ...(codingLevel ? { codingLevel } : {}),
      codes: parsedCodes,
      definition: themeDefinition.trim().slice(0, 800),
      memberCheckValidated: false,
    };
    await onUpdateQualitativeRigor({
      thematicGroups: [...thematicGroups, nextItem].slice(0, 40),
    });
    setThemeName('');
    setThemeCodesInput('');
    setThemeDefinition('');
  }

  async function handleToggleMemberCheck(id: string) {
    const next = thematicGroups.map((t) =>
      t.id === id ? { ...t, memberCheckValidated: !t.memberCheckValidated } : t
    );
    await onUpdateQualitativeRigor({ thematicGroups: next });
  }

  async function handleAdvanceStage(id: string, nextStage: ThematicGroup['stage']) {
    const next = thematicGroups.map((t) => (t.id === id ? { ...t, stage: nextStage } : t));
    await onUpdateQualitativeRigor({ thematicGroups: next });
  }

  async function handleDeleteTheme(id: string) {
    await onUpdateQualitativeRigor({
      thematicGroups: thematicGroups.filter((t) => t.id !== id),
    });
  }

  async function handleAddJournal(e: React.FormEvent) {
    e.preventDefault();
    if (!journalTitle.trim() || !journalContent.trim()) return;
    const entry: ResearcherJournalEntry = {
      id: `jrn_${Date.now().toString(36)}`,
      entryType: journalType,
      title: journalTitle.trim().slice(0, 140),
      content: journalContent.trim().slice(0, 1800),
      ...(journalPhaseOrCode.trim() ? { phaseOrCode: journalPhaseOrCode.trim().slice(0, 80) } : {}),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    await onUpdateQualitativeRigor({
      researcherJournal: [entry, ...journalEntries].slice(0, 60),
    });
    setJournalTitle('');
    setJournalPhaseOrCode('');
    setJournalContent('');
  }

  async function handleDeleteJournal(id: string) {
    await onUpdateQualitativeRigor({
      researcherJournal: journalEntries.filter((j) => j.id !== id),
    });
  }

  async function handleAddArtifact(e: React.FormEvent) {
    e.preventDefault();
    if (!artifactTitle.trim() || !artifactSummary.trim()) return;
    const nextItem: CaseArtifact = {
      id: `art_${Date.now().toString(36)}`,
      sourceType: artifactSourceType,
      title: artifactTitle.trim().slice(0, 140),
      summary: artifactSummary.trim().slice(0, 1200),
      triangulationNote: artifactTriangulationNote.trim().slice(0, 600),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    await onUpdateQualitativeRigor({
      caseArtifacts: [nextItem, ...caseArtifacts].slice(0, 30),
    });
    setArtifactTitle('');
    setArtifactSummary('');
    setArtifactTriangulationNote('');
  }

  async function handleDeleteArtifact(id: string) {
    await onUpdateQualitativeRigor({
      caseArtifacts: caseArtifacts.filter((a) => a.id !== id),
    });
  }

  function handleExportMemberCheckingMarkdown() {
    const lines: string[] = [
      `# Member-Checking Summary — ${study.title}`,
      `Client: ${study.clientName} · Privacy Regime: ${study.privacyConfig.regime}`,
      `Generated: ${new Date().toISOString().slice(0, 10)}`,
      '',
      '## Purpose of Member Checking',
      'Please review the candidate themes below and confirm whether they accurately reflect your lived experience and perspective. Share any corrections or missing nuances with the research lead.',
      '',
      '## Candidate Themes & Definitions',
    ];

    if (thematicGroups.length === 0) {
      lines.push('_No thematic groups defined yet._');
    } else {
      thematicGroups.forEach((tg, i) => {
        lines.push(`### ${i + 1}. ${tg.name}`);
        lines.push(`- Stage: ${tg.stage}${tg.codingLevel ? ` · Coding level: ${tg.codingLevel}` : ''}`);
        lines.push(`- Supporting Codes: ${tg.codes.length > 0 ? tg.codes.join(', ') : 'None assigned'}`);
        lines.push(`- Summary Definition: ${tg.definition}`);
        lines.push(`- Participant Validation Status: ${tg.memberCheckValidated ? 'Validated' : 'Pending member feedback'}`);
        lines.push('');
      });
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${study.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-member-check.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      {/* 1. Braun & Clarke 6-Phase Thematic Workbench + Grounded Theory Grouping */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              01. Organize Feedback Into Themes (6-Step Guide)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Group tagged feedback into clear themes, track your progress, and export a summary to double-check with participants.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenGlossary && (
              <button
                type="button"
                onClick={() => onOpenGlossary('Braun')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Index of Terms
              </button>
            )}
            <button
              type="button"
              onClick={handleExportMemberCheckingMarkdown}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-blue-700" />
              Download Summary to Check With Participants (.md)
            </button>
          </div>
        </div>

        {/* 6-Phase Overview Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {BRAUN_CLARKE_STAGES.map((st) => {
            const countInStage = thematicGroups.filter((g) => g.stage === st.id).length;
            return (
              <div key={st.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-900">{st.label}</span>
                  <span className="text-xs font-mono tabular-nums text-blue-700 font-semibold">
                    {countInStage}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">{st.guidance}</p>
              </div>
            );
          })}
        </div>

        {/* Tagged Submission Codes Reference */}
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
          <span className="font-semibold text-slate-800 mr-2">Topic Tags Used in Replies:</span>
          {existingCodes.length === 0 ? (
            <span className="text-slate-500">
              No topic tags added yet. Add tags in the Responses tab or type them directly below.
            </span>
          ) : (
            <span className="font-mono text-slate-700">
              {existingCodes.map((c) => `${c.code} (${c.count})`).join(' · ')}
            </span>
          )}
        </div>

        {/* Create Theme Form */}
        <form onSubmit={handleAddTheme} className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Theme Name</label>
            <input
              type="text"
              required
              value={themeName}
              onChange={(e) => setThemeName(e.target.value)}
              placeholder="e.g., Slow Procurement Approvals"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Step</label>
            <select
              value={themeStage}
              onChange={(e) => setThemeStage(e.target.value as ThematicGroup['stage'])}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              {BRAUN_CLARKE_STAGES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Tagging Depth (Optional)</label>
            <select
              value={codingLevel}
              onChange={(e) => setCodingLevel(e.target.value as 'open' | 'axial' | 'selective' | '')}
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="">Optional</option>
              <option value="open">1st Pass (Open)</option>
              <option value="axial">Grouped (Axial)</option>
              <option value="selective">Core Story (Selective)</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Related Topic Tags (comma-sep)</label>
            <input
              type="text"
              value={themeCodesInput}
              onChange={(e) => setThemeCodesInput(e.target.value)}
              placeholder="ROI_PROOF, AUDIT_RISK"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="md:col-span-10">
            <input
              type="text"
              required
              value={themeDefinition}
              onChange={(e) => setThemeDefinition(e.target.value)}
              placeholder="Describe what this theme means in plain language, including any opposing views..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Theme
            </button>
          </div>
        </form>

        {/* Thematic Table */}
        {thematicGroups.length > 0 && (
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Theme</th>
                  <th className="py-2.5 px-4 font-semibold">Step &amp; Depth</th>
                  <th className="py-2.5 px-4 font-semibold">Related Tags</th>
                  <th className="py-2.5 px-4 font-semibold">Participant Check</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {thematicGroups.map((tg) => (
                  <tr key={tg.id} className="align-top">
                    <td className="py-3 px-4 max-w-sm">
                      <p className="font-semibold text-slate-900">{tg.name}</p>
                      <p className="text-slate-600 mt-0.5 leading-relaxed">{tg.definition}</p>
                    </td>
                    <td className="py-3 px-4 space-y-1.5 whitespace-nowrap">
                      <select
                        value={tg.stage}
                        disabled={saving}
                        onChange={(e) =>
                          handleAdvanceStage(tg.id, e.target.value as ThematicGroup['stage'])
                        }
                        className="px-2 py-1 text-xs bg-slate-50 border border-slate-300 rounded-md"
                      >
                        {BRAUN_CLARKE_STAGES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                      {tg.codingLevel && (
                        <p className="font-mono text-[11px] text-slate-500">
                          GT: {tg.codingLevel}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {tg.codes.length > 0 ? tg.codes.join(', ') : '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleMemberCheck(tg.id)}
                        className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                          tg.memberCheckValidated ? 'text-emerald-700' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {tg.memberCheckValidated ? 'Validated' : 'Mark Validated'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteTheme(tg.id)}
                        aria-label="Delete theme"
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Reflexivity, Grounded Theory Memoing & Phenomenology Bracketing Journal */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-start gap-2.5 pb-4 border-b border-slate-200">
          <BookOpen className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              02. Researcher Notes &amp; Bias Check Journal
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Keep a written log of your observations, comparisons, and checks against personal bias as you review replies.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddJournal} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Note Type</label>
              <select
                value={journalType}
                onChange={(e) =>
                  setJournalType(e.target.value as ResearcherJournalEntry['entryType'])
                }
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                {JOURNAL_TYPES.map((jt) => (
                  <option key={jt.id} value={jt.id}>
                    {jt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Entry Title</label>
              <input
                type="text"
                required
                value={journalTitle}
                onChange={(e) => setJournalTitle(e.target.value)}
                placeholder="e.g., Bracketing prior agency positioning assumptions"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Linked Code or Phase (Optional)
              </label>
              <input
                type="text"
                value={journalPhaseOrCode}
                onChange={(e) => setJournalPhaseOrCode(e.target.value)}
                placeholder="e.g., ROI_PROOF or Phase 3"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Prompt: {JOURNAL_TYPES.find((j) => j.id === journalType)?.hint}
          </p>

          <div className="flex flex-col sm:flex-row gap-3">
            <textarea
              rows={2}
              required
              value={journalContent}
              onChange={(e) => setJournalContent(e.target.value)}
              placeholder="Write your analytical memo, bias check, or constant-comparison observation..."
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg self-start cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Journal Entry
            </button>
          </div>
        </form>

        {journalEntries.length === 0 ? (
          <p className="text-xs text-slate-500">No reflexivity notes or analytical memos recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
            {journalEntries.map((entry) => {
              const label = JOURNAL_TYPES.find((j) => j.id === entry.entryType)?.label || entry.entryType;
              return (
                <div key={entry.id} className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">{label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{entry.createdAt}</span>
                      {entry.phaseOrCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-700">{entry.phaseOrCode}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{entry.title}</p>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {entry.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDeleteJournal(entry.id)}
                    aria-label="Delete journal entry"
                    className="p-1.5 text-slate-400 hover:text-red-700 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Ethnography & Case Study Multi-Source Triangulation Log */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <Layers className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                03. Cross-Checking Multiple Sources (Triangulation Log)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Back up your findings by checking whether interviews, observations, and internal documents all point to the same conclusion.
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
              distinctArtifactTypes >= 2 ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {distinctArtifactTypes} / 3 evidence types checked
          </span>
        </div>

        <form onSubmit={handleAddArtifact} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Evidence Type</label>
            <select
              value={artifactSourceType}
              onChange={(e) =>
                setArtifactSourceType(e.target.value as CaseArtifact['sourceType'])
              }
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="interview">Stakeholder Interview</option>
              <option value="observation">Live Observation</option>
              <option value="document">Internal Document / Deck</option>
            </select>
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Source Title</label>
            <input
              type="text"
              required
              value={artifactTitle}
              onChange={(e) => setArtifactTitle(e.target.value)}
              placeholder="e.g., Q4 Enterprise RFP Pitch Deck"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Does This Agree With Survey Findings?
            </label>
            <input
              type="text"
              value={artifactTriangulationNote}
              onChange={(e) => setArtifactTriangulationNote(e.target.value)}
              placeholder="Confirms or contradicts what respondents told us..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="md:col-span-10">
            <input
              type="text"
              required
              value={artifactSummary}
              onChange={(e) => setArtifactSummary(e.target.value)}
              placeholder="Key evidence observed in this source..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Source
            </button>
          </div>
        </form>

        {caseArtifacts.length > 0 && (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
            {caseArtifacts.map((art) => (
              <div key={art.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800 uppercase">
                      {art.sourceType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{art.createdAt}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{art.title}</p>
                  <p className="text-xs text-slate-700">{art.summary}</p>
                  {art.triangulationNote && (
                    <p className="text-xs text-blue-800">
                      Triangulation: {art.triangulationNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeleteArtifact(art.id)}
                  aria-label="Delete case artifact"
                  className="p-1.5 text-slate-400 hover:text-red-700 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import type { AnalysisReport, Study, Submission } from '../types/research';

function escapeCsvCell(value: unknown): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSubmissionsToCsv(study: Study, submissions: Submission[]): string {
  const qHeaders = study.surveyQuestions.map((q) => q.id);
  const intHeaders = study.interviewGuide.map((p) => p.id);
  const headers = [
    'participantToken',
    'privacyRegime',
    'consentVersion',
    'screenedIn',
    'role',
    'companySize',
    'industry',
    'sentimentLabel',
    'sentimentScore',
    'redacted',
    'assignedCodes',
    ...qHeaders,
    ...intHeaders,
    'audioTranscripts',
  ];

  const rows = submissions.map((s) => {
    const qVals = qHeaders.map((id) => {
      const val = s.quantAnswers?.[id];
      return Array.isArray(val) ? val.join('; ') : val ?? '';
    });
    const intVals = intHeaders.map((id) => {
      const found = s.qualResponses.find((r) => r.promptId === id);
      if (!found) return '';
      return found.followUpAnswer
        ? `${found.answer} [Probe: ${found.followUpAnswer}]`
        : found.answer;
    });
    const transcripts = (s.audioTranscripts || [])
      .map((t) => `[${t.fileName}] ${t.transcript}`)
      .join(' | ');

    return [
      s.participantToken,
      s.privacyRegime,
      s.consentVersion,
      s.screenedIn,
      s.respondentMeta?.role ?? '',
      s.respondentMeta?.companySize ?? '',
      s.respondentMeta?.industry ?? '',
      s.sentimentLabel ?? '',
      s.sentimentScore ?? '',
      s.redacted,
      s.assignedCodes.join('; '),
      ...qVals,
      ...intVals,
      transcripts,
    ].map(escapeCsvCell);
  });

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function parseCsvRows(csvText: string): Record<string, string>[] {
  const lines: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(current.trim());
      current = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') i++;
      row.push(current.trim());
      if (row.some((cell) => cell.length > 0)) {
        lines.push(row);
      }
      row = [];
      current = '';
    } else {
      current += char;
    }
  }
  row.push(current.trim());
  if (row.some((cell) => cell.length > 0)) {
    lines.push(row);
  }

  if (lines.length < 2) return [];
  const headers = lines[0];
  return lines.slice(1).map((cols) => {
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) record[h] = cols[idx] ?? '';
    });
    return record;
  });
}

export function exportAnalysisMarkdown(study: Study, report: AnalysisReport): string {
  const lines: string[] = [
    `# Mixed-Methods Research Readout: ${study.title}`,
    `Client: ${study.clientName} · Privacy Regime: ${study.privacyConfig.regime} · Sample n = ${report.submissionCount}`,
    '',
    '## 1. Research Objective & Questions',
    study.goal,
    ...study.researchQuestions.map((rq) => `- ${rq}`),
    '',
    '## 2. Qualitative Codebook',
    '| Code | Definition | Frequency | Verbatim Evidence |',
    '| :--- | :--- | :---: | :--- |',
    ...report.codebook.map(
      (c) =>
        `| ${c.code} | ${c.definition} | ${c.frequency} | ${c.exampleQuotes
          .map((q) => `"${q.quote}" (${q.participantToken})`)
          .join('; ')} |`
    ),
    '',
    '## 3. Themes & Negative Cases',
    ...report.themes.map(
      (t) =>
        `### ${t.theme}\n${t.summary}\n- Supporting codes: ${t.supportingCodes.join(', ')}\n- Negative cases / exceptions: ${t.negativeCases}`
    ),
    '',
    '## 4. Integrated Insight Synthesis',
    '| Insight | Evidence | Confidence | Implication | Recommended Action |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...report.insights.map(
      (i) =>
        `| ${i.insight} | ${i.evidence} | ${i.confidence} | ${i.implication} | ${i.recommendedAction} |`
    ),
    '',
    '## 5. Explicit Assumptions & Missing Data',
    ...report.assumptions.map((a) => `- ${a}`),
    ...report.missingDataNotes.map((m) => `- ${m}`),
    '',
    '## 6. Limitations & Next Steps',
    ...report.limitations.map((l) => `- Limitation: ${l}`),
    ...report.nextSteps.map((n) => `- Next Step: ${n}`),
  ];

  return lines.join('\n');
}

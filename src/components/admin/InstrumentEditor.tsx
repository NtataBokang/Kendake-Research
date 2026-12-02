import { useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Check,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Plus,
  Save,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  lintSingleQuestion,
  VALIDATED_QUESTION_BANK,
  type ValidatedQuestionTemplate,
} from '../../utils/surveyLinter';
import type {
  InterviewPrompt,
  ScreeningQuestion,
  Study,
  SurveyQuestion,
  SurveyQuestionType,
} from '../../types/research';

interface InstrumentEditorProps {
  study: Study;
  saving: boolean;
  onSaveInstruments: (patch: {
    screeningQuestions: ScreeningQuestion[];
    surveyQuestions: SurveyQuestion[];
    interviewGuide: InterviewPrompt[];
  }) => Promise<void>;
  onOpenShare?: () => void;
  onTogglePilotMode?: (nextPilot: boolean) => Promise<void>;
}

const QUESTIONS_PER_PAGE = 3;

export function InstrumentEditor({
  study,
  saving,
  onSaveInstruments,
  onOpenShare,
  onTogglePilotMode,
}: InstrumentEditorProps) {
  const [screening, setScreening] = useState<ScreeningQuestion[]>(study.screeningQuestions);
  const [survey, setSurvey] = useState<SurveyQuestion[]>(study.surveyQuestions);
  const [interview, setInterview] = useState<InterviewPrompt[]>(study.interviewGuide);
  const [savedNotice, setSavedNotice] = useState(false);
  const [surveyPage, setSurveyPage] = useState(0);
  const [showQuestionBank, setShowQuestionBank] = useState(false);

  const totalSurveyPages = Math.max(1, Math.ceil(survey.length / QUESTIONS_PER_PAGE));
  const safeSurveyPage = Math.min(surveyPage, totalSurveyPages - 1);
  const pageStart = safeSurveyPage * QUESTIONS_PER_PAGE;
  const pagedSurvey = survey.slice(pageStart, pageStart + QUESTIONS_PER_PAGE);

  function addSurveyQuestion() {
    const id = `q_${Date.now().toString(36)}`;
    const nextLength = survey.length + 1;
    setSurvey((prev) => [
      ...prev,
      {
        id,
        prompt: 'New survey question',
        type: 'likert_5',
        options: [
          '1 - Strongly disagree',
          '2 - Disagree',
          '3 - Neutral',
          '4 - Agree',
          '5 - Strongly agree',
        ],
        required: true,
        routingNote: '',
        analysisNote: '',
      },
    ]);
    setSurveyPage(Math.max(0, Math.ceil(nextLength / QUESTIONS_PER_PAGE) - 1));
  }

  function addValidatedQuestion(tpl: ValidatedQuestionTemplate) {
    const id = `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const nextLength = survey.length + 1;
    setSurvey((prev) => [
      ...prev,
      {
        ...tpl.question,
        id,
      },
    ]);
    setSurveyPage(Math.max(0, Math.ceil(nextLength / QUESTIONS_PER_PAGE) - 1));
    setShowQuestionBank(false);
  }

  function updateSurveyType(idx: number, nextType: SurveyQuestionType) {
    setSurvey((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        let options = q.options;
        if (nextType === 'likert_5') {
          options = [
            '1 - Strongly disagree',
            '2 - Disagree',
            '3 - Neutral',
            '4 - Agree',
            '5 - Strongly agree',
          ];
        } else if (nextType === 'nps_10') {
          options = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
        } else if (nextType === 'open_text') {
          options = [];
        } else if (options.length === 0 || options.length > 6 || options[0] === '0') {
          options = ['Option A', 'Option B', 'Option C'];
        }
        return { ...q, type: nextType, options };
      })
    );
  }

  function addInterviewPrompt() {
    const id = `int_${Date.now().toString(36)}`;
    setInterview((prev) => [
      ...prev,
      {
        id,
        prompt: 'New interview prompt',
        probe: 'Can you share a brief example?',
        enableDynamicProbe: true,
      },
    ]);
  }

  function addScreeningQuestion() {
    const id = `scr_${Date.now().toString(36)}`;
    setScreening((prev) => [
      ...prev,
      {
        id,
        prompt: 'Do you qualify for this study?',
        options: ['Yes', 'No'],
        passOptions: ['Yes'],
      },
    ]);
  }

  async function handleSave() {
    await onSaveInstruments({
      screeningQuestions: screening,
      surveyQuestions: survey,
      interviewGuide: interview,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 8000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <h2 className="text-xl font-bold text-slate-900">Questions</h2>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
          {onTogglePilotMode && (
            <button
              type="button"
              disabled={saving}
              onClick={() => onTogglePilotMode(!study.pilotMode)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                study.pilotMode
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              {study.pilotMode ? 'Pilot Mode: Active' : 'Pilot Mode: Off'}
            </button>
          )}
          {onOpenShare && (
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Questionnaire
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Questions'}
          </button>
        </div>
      </div>

      {savedNotice && onOpenShare && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950">
          <span>Questions saved and synced. Your client questionnaire link is ready to share.</span>
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap cursor-pointer self-start sm:self-auto"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share Link Now
          </button>
        </div>
      )}

      {/* Screening Questions Section */}
      <section className="bg-slate-100 border border-slate-300 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-bold text-slate-900">Screening Questions</h3>
          <button
            type="button"
            onClick={addScreeningQuestion}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Screening
          </button>
        </div>

        <div className="space-y-3">
          {screening.map((sq, idx) => (
            <div key={sq.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <input
                  type="text"
                  value={sq.prompt}
                  onChange={(e) =>
                    setScreening((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, prompt: e.target.value } : item))
                    )
                  }
                  className="flex-1 px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
                <button
                  type="button"
                  onClick={() => setScreening((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                  aria-label="Remove screening question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Options</label>
                  <input
                    type="text"
                    value={sq.options.join(', ')}
                    onChange={(e) =>
                      setScreening((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                options: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              }
                            : item
                        )
                      )
                    }
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Qualifying Answers
                  </label>
                  <input
                    type="text"
                    value={sq.passOptions.join(', ')}
                    onChange={(e) =>
                      setScreening((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                passOptions: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              }
                            : item
                        )
                      )
                    }
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Survey Questions Section - Distinct shaded & bordered zone + Paginated */}
      <section className="bg-sky-50/80 border-2 border-sky-300 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-bold text-slate-900">Survey Questions</h3>
            <span className="text-xs font-mono text-sky-900 tabular-nums">
              {survey.length} total · Page {safeSurveyPage + 1} of {totalSurveyPages}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQuestionBank((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-900 bg-white border border-sky-300 hover:bg-sky-100/60 rounded-lg cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5" />
              {showQuestionBank ? 'Hide Validated Bank' : 'Validated Question Bank'}
            </button>
            <button
              type="button"
              onClick={addSurveyQuestion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Question
            </button>
          </div>
        </div>

        {showQuestionBank && (
          <div className="bg-white border border-sky-300 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                Insert Pre-Validated Research Scales (Single-Construct &amp; Balanced)
              </p>
              <span className="text-[11px] text-slate-500">Click any item to append to survey</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {VALIDATED_QUESTION_BANK.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => addValidatedQuestion(tpl)}
                  className="text-left p-3 border border-slate-200 hover:border-blue-700 hover:bg-blue-50/40 rounded-lg transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-700">{tpl.construct}</span>
                    <span className="text-[10px] font-mono text-slate-500">{tpl.question.type}</span>
                  </div>
                  <p className="text-xs text-slate-800">{tpl.question.prompt}</p>
                  <p className="text-[11px] text-slate-500">{tpl.sourceNote}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          {pagedSurvey.map((q, localIdx) => {
            const idx = pageStart + localIdx;
            const priorQuestions = survey.slice(0, idx).filter((pq) => pq.type !== 'open_text');
            const selectedParent = priorQuestions.find((pq) => pq.id === q.showIfQuestionId);
            const lintWarnings = lintSingleQuestion(q, idx + 1);

            return (
              <div
                key={q.id}
                className="bg-white border border-sky-200 rounded-lg p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <span className="px-2 py-1 text-xs font-mono font-semibold text-sky-900 bg-sky-100 rounded tabular-nums shrink-0 mt-1">
                    Q{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) =>
                      setSurvey((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, prompt: e.target.value } : item))
                      )
                    }
                    className="flex-1 px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                  <select
                    value={q.type}
                    onChange={(e) => updateSurveyType(idx, e.target.value as SurveyQuestionType)}
                    className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="likert_5">Scale 1–5</option>
                    <option value="nps_10">Score 0–10</option>
                    <option value="single_choice">Single Choice</option>
                    <option value="multi_select">Multi-Select</option>
                    <option value="open_text">Open Text</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const nextLen = survey.length - 1;
                      setSurvey((prev) => prev.filter((_, i) => i !== idx));
                      const maxPage = Math.max(0, Math.ceil(nextLen / QUESTIONS_PER_PAGE) - 1);
                      if (safeSurveyPage > maxPage) setSurveyPage(maxPage);
                    }}
                    className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                    aria-label="Remove question"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {(q.type === 'single_choice' || q.type === 'multi_select') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Options</label>
                    <input
                      type="text"
                      value={q.options.join(', ')}
                      onChange={(e) =>
                        setSurvey((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  options: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }
                              : item
                          )
                        )
                      }
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                )}

                {priorQuestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <span className="text-xs font-medium text-slate-600">Show:</span>
                    <select
                      value={q.showIfQuestionId || ''}
                      onChange={(e) => {
                        const parentId = e.target.value;
                        const parent = priorQuestions.find((pq) => pq.id === parentId);
                        setSurvey((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  showIfQuestionId: parentId || undefined,
                                  showIfOperator: parentId ? item.showIfOperator || 'equals' : undefined,
                                  showIfValue: parentId
                                    ? parent?.options[0] || item.showIfValue || ''
                                    : undefined,
                                }
                              : item
                          )
                        );
                      }}
                      className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-md max-w-xs"
                    >
                      <option value="">Always</option>
                      {priorQuestions.map((pq) => {
                        const qNumber = survey.findIndex((item) => item.id === pq.id) + 1;
                        return (
                          <option key={pq.id} value={pq.id}>
                            When Q{qNumber}: {pq.prompt.slice(0, 36)}
                          </option>
                        );
                      })}
                    </select>

                    {q.showIfQuestionId && (
                      <>
                        <select
                          value={q.showIfOperator || 'equals'}
                          onChange={(e) =>
                            setSurvey((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      showIfOperator: e.target.value as 'equals' | 'not_equals',
                                    }
                                  : item
                              )
                            )
                          }
                          className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-md"
                        >
                          <option value="equals">is</option>
                          <option value="not_equals">is not</option>
                        </select>

                        <select
                          value={q.showIfValue || ''}
                          onChange={(e) =>
                            setSurvey((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, showIfValue: e.target.value } : item
                              )
                            )
                          }
                          className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-md"
                        >
                          {(selectedParent?.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>
                )}

                {lintWarnings.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    {lintWarnings.map((lw) => (
                      <div
                        key={lw.id}
                        className={`flex items-start gap-2 px-3 py-2 rounded-lg text-xs ${
                          lw.severity === 'error'
                            ? 'bg-red-50 text-red-900 border border-red-200'
                            : 'bg-amber-50 text-amber-950 border border-amber-200'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">{lw.rule}:</span> {lw.message}{' '}
                          <span className="text-slate-700">{lw.suggestion}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {totalSurveyPages > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-sky-200">
            <button
              type="button"
              disabled={safeSurveyPage === 0}
              onClick={() => setSurveyPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-sky-200 rounded-lg hover:bg-sky-100/60 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalSurveyPages }, (_, pIdx) => (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() => setSurveyPage(pIdx)}
                  className={`w-7 h-7 text-xs font-mono rounded-md cursor-pointer ${
                    pIdx === safeSurveyPage
                      ? 'bg-blue-700 text-white font-semibold'
                      : 'bg-white text-slate-700 border border-sky-200 hover:bg-sky-100/60'
                  }`}
                >
                  {pIdx + 1}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={safeSurveyPage >= totalSurveyPages - 1}
              onClick={() => setSurveyPage((p) => Math.min(totalSurveyPages - 1, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-sky-200 rounded-lg hover:bg-sky-100/60 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Open-Ended Interview Questions Section */}
      <section className="bg-teal-50/60 border border-teal-300 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-bold text-slate-900">Open-Ended Interview Prompts</h3>
          <button
            type="button"
            onClick={addInterviewPrompt}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-teal-300 hover:bg-teal-50 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Prompt
          </button>
        </div>

        <div className="space-y-3">
          {interview.map((p, idx) => (
            <div key={p.id} className="bg-white border border-teal-200 rounded-lg p-4 space-y-3">
              <div className="flex items-start gap-3">
                <span className="px-2 py-1 text-xs font-mono font-semibold text-teal-900 bg-teal-100 rounded tabular-nums shrink-0 mt-1">
                  P{idx + 1}
                </span>
                <textarea
                  rows={2}
                  value={p.prompt}
                  onChange={(e) =>
                    setInterview((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, prompt: e.target.value } : item))
                    )
                  }
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
                <button
                  type="button"
                  onClick={() => setInterview((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                  aria-label="Remove interview prompt"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex-1 flex items-center gap-2">
                  <span className="text-xs text-slate-600 shrink-0">Follow-up:</span>
                  <input
                    type="text"
                    value={p.probe}
                    onChange={(e) =>
                      setInterview((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, probe: e.target.value } : item))
                      )
                    }
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={p.enableDynamicProbe}
                    onChange={(e) =>
                      setInterview((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, enableDynamicProbe: e.target.checked } : item
                        )
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  Auto follow-up
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

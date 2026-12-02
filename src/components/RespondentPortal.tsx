import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  Lock,
  Trash2,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { PORTAL_TRANSLATIONS, SUPPORTED_LANGUAGES } from '../data/translations';
import { evaluateStudySchedule } from '../utils/studySchedule';
import { scrubText } from '../utils/piiScrubber';
import type { PublicStudy, QualResponseItem, StudyLanguage, Submission } from '../types/research';
import { ConsentCollector } from './ConsentCollector';

interface RespondentPortalProps {
  initialStudyId?: string | null;
  standaloneMode?: boolean;
  previewStudy?: PublicStudy | null;
  demoStudies?: PublicStudy[];
  onSubmitDemo?: (studyId: string, submission: Submission) => void;
  onDeleteDemo?: (studyId: string, submissionId: string) => void;
  onExitToAdmin?: () => void;
  onDiscoverApp?: () => void;
  onOpenGlossary?: (search?: string) => void;
}

type Step = 'select' | 'consent' | 'screening' | 'survey' | 'interview' | 'disqualified' | 'complete';

const SURVEY_PAGE_SIZE = 2;
const RECEIPTS_STORAGE_KEY = 'kendake_submission_receipts';
const CAPABILITY_ID_REGEX = /^sub_[a-zA-Z0-9]{24,64}$/;

interface SavedReceipt {
  studyId: string;
  studyTitle: string;
  submissionId: string;
  participantToken: string;
  createdAtIso: string;
  isDemo?: boolean;
}

function loadSavedReceipts(): SavedReceipt[] {
  try {
    const raw = localStorage.getItem(RECEIPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveReceiptToStorage(receipt: SavedReceipt): SavedReceipt[] {
  const existing = loadSavedReceipts().filter(
    (r) => !(r.studyId === receipt.studyId && r.submissionId === receipt.submissionId)
  );
  const next = [receipt, ...existing].slice(0, 20);
  try {
    localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function removeReceiptFromStorage(studyId: string, submissionId: string): SavedReceipt[] {
  const next = loadSavedReceipts().filter(
    (r) => !(r.studyId === studyId && r.submissionId === submissionId)
  );
  try {
    localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

function generateParticipantToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = 'KR-';
  for (let i = 0; i < 8; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

function generateCryptographicSubmissionId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `sub_${hex}`;
}

export function RespondentPortal({
  initialStudyId,
  standaloneMode = false,
  previewStudy,
  demoStudies = [],
  onSubmitDemo,
  onDeleteDemo,
  onExitToAdmin,
  onDiscoverApp,
  onOpenGlossary,
}: RespondentPortalProps) {
  const isPreview = Boolean(previewStudy);

  const [activeStudies, setActiveStudies] = useState<PublicStudy[]>([]);
  const [selectedStudy, setSelectedStudy] = useState<PublicStudy | null>(previewStudy ?? null);
  const [loadingStudies, setLoadingStudies] = useState(!previewStudy);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);

  const [step, setStep] = useState<Step>(previewStudy ? 'consent' : 'select');
  const [languageOverride, setLanguageOverride] = useState<StudyLanguage>(
    previewStudy?.language || 'en'
  );

  // Screening & corporate metadata
  const [screeningAnswers, setScreeningAnswers] = useState<Record<string, string>>({});
  const [screeningError, setScreeningError] = useState<string | null>(null);
  const [role, setRole] = useState('');
  const [companySize, setCompanySize] = useState('');
  const [industry, setIndustry] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  // Paginated Quant & Open-text Survey
  const [quantAnswers, setQuantAnswers] = useState<Record<string, string | number | string[]>>({});
  const [surveyPage, setSurveyPage] = useState(0);
  const [surveyValidationMsg, setSurveyValidationMsg] = useState<string | null>(null);

  // Qual Q&A
  const [qualIndex, setQualIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [currentFollowUpQ, setCurrentFollowUpQ] = useState<string | null>(null);
  const [currentFollowUpA, setCurrentFollowUpA] = useState('');
  const [probeLoading, setProbeLoading] = useState(false);
  const [qualResponses, setQualResponses] = useState<QualResponseItem[]>([]);

  // Submission & consent state
  const [aiProcessingConsent, setAiProcessingConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [participantToken, setParticipantToken] = useState<string>('');
  const [lastReceipt, setLastReceipt] = useState<SavedReceipt | null>(null);
  const [savedReceipts, setSavedReceipts] = useState<SavedReceipt[]>(() => loadSavedReceipts());
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmDeleteCurrent, setConfirmDeleteCurrent] = useState(false);
  const [deletingCurrent, setDeletingCurrent] = useState(false);
  const [deletedCurrent, setDeletedCurrent] = useState(false);
  const [deleteCurrentError, setDeleteCurrentError] = useState<string | null>(null);

  // Self-service lookup / delete panel state
  const [showWithdrawPanel, setShowWithdrawPanel] = useState(false);
  const [deleteStudyIdInput, setDeleteStudyIdInput] = useState(initialStudyId || '');
  const [deleteCodeInput, setDeleteCodeInput] = useState('');
  const [deletingByCode, setDeletingByCode] = useState(false);
  const [deleteByCodeStatus, setDeleteByCodeStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  function clearDraft(studyId: string) {
    try {
      sessionStorage.removeItem(`kendake_draft_${studyId}`);
    } catch {
      // Ignore storage failures
    }
  }

  function restoreDraft(study: PublicStudy) {
    if (isPreview) return;
    try {
      const raw = sessionStorage.getItem(`kendake_draft_${study.studyId}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.step && parsed.step !== 'complete' && parsed.step !== 'select') {
          setStep(parsed.step);
        }
        if (typeof parsed.aiProcessingConsent === 'boolean') {
          setAiProcessingConsent(parsed.aiProcessingConsent);
        }
        if (parsed.screeningAnswers) setScreeningAnswers(parsed.screeningAnswers);
        if (typeof parsed.role === 'string') setRole(parsed.role);
        if (typeof parsed.companySize === 'string') setCompanySize(parsed.companySize);
        if (typeof parsed.industry === 'string') setIndustry(parsed.industry);
        if (parsed.quantAnswers) setQuantAnswers(parsed.quantAnswers);
        if (typeof parsed.surveyPage === 'number') setSurveyPage(parsed.surveyPage);
        if (Array.isArray(parsed.qualResponses)) setQualResponses(parsed.qualResponses);
        if (typeof parsed.qualIndex === 'number') setQualIndex(parsed.qualIndex);
      }
    } catch {
      // Ignore malformed draft
    }
  }

  // Persist in-progress answers so a mid-survey refresh does not lose work
  useEffect(() => {
    if (!selectedStudy || isPreview) return;
    if (step === 'select' || step === 'complete' || step === 'disqualified') return;
    try {
      sessionStorage.setItem(
        `kendake_draft_${selectedStudy.studyId}`,
        JSON.stringify({
          step,
          aiProcessingConsent,
          screeningAnswers,
          role,
          companySize,
          industry,
          quantAnswers,
          surveyPage,
          qualResponses,
          qualIndex,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    selectedStudy,
    isPreview,
    step,
    aiProcessingConsent,
    screeningAnswers,
    role,
    companySize,
    industry,
    quantAnswers,
    surveyPage,
    qualResponses,
    qualIndex,
  ]);

  useEffect(() => {
    if (previewStudy) {
      setSelectedStudy(previewStudy);
      setLanguageOverride(previewStudy.language || 'en');
      setStep('consent');
      setSurveyPage(0);
      setLoadingStudies(false);
      return;
    }

    async function load() {
      setLoadingStudies(true);
      setLoadError(null);
      setUnavailableReason(null);

      if (initialStudyId) {
        const matchedDemo = demoStudies.find((d) => d.studyId === initialStudyId);
        if (matchedDemo) {
          const sched = evaluateStudySchedule(matchedDemo);
          if (sched.isOpen) {
            setSelectedStudy(matchedDemo);
            setLanguageOverride(matchedDemo.language || 'en');
            setStep('consent');
            setSurveyPage(0);
          } else {
            setUnavailableReason(`${matchedDemo.title}: ${sched.label}`);
          }
          if (!standaloneMode) {
            setActiveStudies(demoStudies.filter((s) => evaluateStudySchedule(s).isOpen));
          }
          setLoadingStudies(false);
          return;
        }

        try {
          const ref = doc(db, 'publicStudies', initialStudyId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            const data = snap.data() as PublicStudy;
            const sched = evaluateStudySchedule(data);
            if (sched.isOpen) {
              setSelectedStudy(data);
              setLanguageOverride(data.language || 'en');
              setStep('consent');
              setSurveyPage(0);
              restoreDraft(data);
            } else {
              setUnavailableReason(`${data.title}: ${sched.label}`);
            }
          } else {
            setUnavailableReason('This questionnaire could not be found or is no longer active.');
          }
        } catch {
          setUnavailableReason(
            'This study is currently not open for responses (draft, closed, or unavailable).'
          );
        } finally {
          setActiveStudies([]);
          setLoadingStudies(false);
        }
        return;
      }

      let firestoreStudies: PublicStudy[] = [];
      try {
        const q = query(collection(db, 'publicStudies'), where('status', '==', 'active'));
        const snaps = await getDocs(q);
        firestoreStudies = snaps.docs
          .map((d) => d.data() as PublicStudy)
          .filter((study) => evaluateStudySchedule(study).isOpen);
      } catch (err) {
        if (demoStudies.length === 0) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load active studies.');
        }
      } finally {
        const openDemo = demoStudies.filter((s) => evaluateStudySchedule(s).isOpen);
        setActiveStudies(firestoreStudies.length > 0 ? firestoreStudies : openDemo);
        setLoadingStudies(false);
      }
    }
    load();
  }, [initialStudyId, standaloneMode, previewStudy, demoStudies]);

  const activeLang: StudyLanguage = languageOverride || selectedStudy?.language || 'en';
  const t = PORTAL_TRANSLATIONS[activeLang] ?? PORTAL_TRANSLATIONS.en;

  function startStudy(study: PublicStudy) {
    setSelectedStudy(study);
    setLanguageOverride(study.language || 'en');
    setAiProcessingConsent(true);
    setScreeningAnswers({});
    setScreeningError(null);
    setQuantAnswers({});
    setSurveyPage(0);
    setSurveyValidationMsg(null);
    setQualResponses([]);
    setQualIndex(0);
    setCurrentAnswer('');
    setCurrentFollowUpQ(null);
    setCurrentFollowUpA('');
    setSubmitError(null);
    setLastReceipt(null);
    setDeletedCurrent(false);
    setConfirmDeleteCurrent(false);
    setDeleteCurrentError(null);
    setDeleteStudyIdInput(study.studyId);
    setStep('consent');
    restoreDraft(study);
  }

  function handleScreeningSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudy) return;
    setScreeningError(null);

    if (selectedStudy.privacyConfig.collectRespondentRole && !role.trim()) {
      setScreeningError('Please select your role before continuing.');
      return;
    }
    if (selectedStudy.privacyConfig.collectCompanySize && !companySize.trim()) {
      setScreeningError('Please select your organization size before continuing.');
      return;
    }

    for (const sq of selectedStudy.screeningQuestions) {
      if (!screeningAnswers[sq.id]) {
        setScreeningError(`Please answer: "${sq.prompt}"`);
        return;
      }
    }

    const failed = selectedStudy.screeningQuestions.some((sq) => {
      const ans = screeningAnswers[sq.id];
      return !ans || (sq.passOptions.length > 0 && !sq.passOptions.includes(ans));
    });

    if (failed) {
      clearDraft(selectedStudy.studyId);
      setStep('disqualified');
      return;
    }

    if (selectedStudy.surveyQuestions.length > 0) {
      setSurveyPage(0);
      setSurveyValidationMsg(null);
      setStep('survey');
    } else if (selectedStudy.interviewGuide.length > 0) {
      setStep('interview');
    } else {
      finalizeSubmission([]);
    }
  }

  function isSurveyQuestionVisible(qIndex: number): boolean {
    if (!selectedStudy) return false;
    const q = selectedStudy.surveyQuestions[qIndex];

    if (q.showIfQuestionId && q.showIfValue) {
      const targetVal = quantAnswers[q.showIfQuestionId];
      const targetStr = Array.isArray(targetVal) ? targetVal.join(', ') : String(targetVal ?? '');
      if (targetStr === '') return false;
      if (q.showIfOperator === 'not_equals') {
        return targetStr !== q.showIfValue;
      }
      return targetStr === q.showIfValue;
    }

    if (q.skipIfQuestionId && q.skipIfValueEquals) {
      const dep = quantAnswers[q.skipIfQuestionId];
      if (String(dep ?? '') === q.skipIfValueEquals) {
        return false;
      }
    }
    return true;
  }

  const visibleSurveyQuestions = selectedStudy
    ? selectedStudy.surveyQuestions.filter((_, idx) => isSurveyQuestionVisible(idx))
    : [];
  const totalSurveyPages = Math.max(1, Math.ceil(visibleSurveyQuestions.length / SURVEY_PAGE_SIZE));
  const safeSurveyPage = Math.min(surveyPage, totalSurveyPages - 1);
  const currentSurveySlice = visibleSurveyQuestions.slice(
    safeSurveyPage * SURVEY_PAGE_SIZE,
    safeSurveyPage * SURVEY_PAGE_SIZE + SURVEY_PAGE_SIZE
  );

  function validateCurrentSurveyPage(): boolean {
    for (const q of currentSurveySlice) {
      if (!q.required) continue;
      const val = quantAnswers[q.id];
      const missing =
        val === undefined ||
        val === '' ||
        (Array.isArray(val) && val.length === 0);
      if (missing) {
        setSurveyValidationMsg(`Please answer: "${q.prompt}"`);
        return false;
      }
    }
    setSurveyValidationMsg(null);
    return true;
  }

  function handleSurveyNextOrSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudy) return;
    if (!validateCurrentSurveyPage()) return;

    if (safeSurveyPage + 1 < totalSurveyPages) {
      setSurveyPage(safeSurveyPage + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (selectedStudy.interviewGuide.length > 0) {
      setQualIndex(0);
      setCurrentAnswer('');
      setCurrentFollowUpQ(null);
      setCurrentFollowUpA('');
      setStep('interview');
    } else {
      finalizeSubmission([]);
    }
  }

  async function handleRequestProbe() {
    if (!selectedStudy) return;
    const promptObj = selectedStudy.interviewGuide[qualIndex];
    if (!promptObj || currentAnswer.trim().length < 8) return;

    if (!aiProcessingConsent) {
      setCurrentFollowUpQ(promptObj.probe || 'Could you provide a brief example?');
      return;
    }

    setProbeLoading(true);
    try {
      const res = await fetch('/api/gemini/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studyTitle: selectedStudy.title,
          questionPrompt: promptObj.prompt,
          baseProbe: promptObj.probe,
          respondentAnswer: currentAnswer.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.followUpQuestion) {
        setCurrentFollowUpQ(data.followUpQuestion);
      } else {
        setCurrentFollowUpQ(promptObj.probe || 'Could you provide a brief example?');
      }
    } catch {
      setCurrentFollowUpQ(promptObj.probe || 'Could you provide a brief example?');
    } finally {
      setProbeLoading(false);
    }
  }

  async function handleNextInterviewPrompt() {
    if (!selectedStudy) return;
    const promptObj = selectedStudy.interviewGuide[qualIndex];
    if (!promptObj) return;

    if (
      promptObj.enableDynamicProbe &&
      !currentFollowUpQ &&
      currentAnswer.trim().length >= 20
    ) {
      if (!aiProcessingConsent) {
        if (promptObj.probe) {
          setCurrentFollowUpQ(promptObj.probe);
          return;
        }
      } else {
        await handleRequestProbe();
        return;
      }
    }

    const updated = [
      ...qualResponses,
      {
        promptId: promptObj.id,
        promptText: promptObj.prompt,
        answer: currentAnswer.trim(),
        ...(currentFollowUpQ
          ? {
              followUpQuestion: currentFollowUpQ,
              followUpAnswer: currentFollowUpA.trim(),
            }
          : {}),
      },
    ];
    setQualResponses(updated);

    if (qualIndex + 1 < selectedStudy.interviewGuide.length) {
      setQualIndex(qualIndex + 1);
      setCurrentAnswer('');
      setCurrentFollowUpQ(null);
      setCurrentFollowUpA('');
    } else {
      await finalizeSubmission(updated);
    }
  }

  async function executeSelfServiceDelete(
    targetStudyId: string,
    targetSubmissionId: string,
    isDemoReceipt?: boolean
  ) {
    const cleanStudyId = targetStudyId.trim();
    const cleanSubId = targetSubmissionId.trim();
    if (!cleanStudyId) {
      throw new Error('Please enter the Study ID associated with your submission.');
    }
    if (!CAPABILITY_ID_REGEX.test(cleanSubId)) {
      throw new Error('Deletion Code must match format "sub_" followed by at least 24 characters.');
    }

    const matchesDemo = Boolean(isDemoReceipt || demoStudies.some((d) => d.studyId === cleanStudyId));
    if (matchesDemo) {
      onDeleteDemo?.(cleanStudyId, cleanSubId);
      setSavedReceipts(removeReceiptFromStorage(cleanStudyId, cleanSubId));
      return;
    }

    await deleteDoc(doc(db, 'publicStudies', cleanStudyId, 'submissions', cleanSubId));
    setSavedReceipts(removeReceiptFromStorage(cleanStudyId, cleanSubId));
  }

  async function handleDeleteCurrentSubmission() {
    if (!lastReceipt) return;
    setDeletingCurrent(true);
    setDeleteCurrentError(null);
    try {
      await executeSelfServiceDelete(
        lastReceipt.studyId,
        lastReceipt.submissionId,
        lastReceipt.isDemo
      );
      setDeletedCurrent(true);
      setConfirmDeleteCurrent(false);
    } catch (err) {
      setDeleteCurrentError(
        err instanceof Error ? err.message : 'Unable to delete your submission right now.'
      );
    } finally {
      setDeletingCurrent(false);
    }
  }

  async function handleDeleteByCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDeletingByCode(true);
    setDeleteByCodeStatus(null);
    try {
      await executeSelfServiceDelete(deleteStudyIdInput, deleteCodeInput);
      setDeleteByCodeStatus({
        type: 'success',
        message: 'Your response has been permanently deleted from the research database.',
      });
      setDeleteCodeInput('');
    } catch (err) {
      setDeleteByCodeStatus({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to delete submission. Verify the Study ID and Deletion Code.',
      });
    } finally {
      setDeletingByCode(false);
    }
  }

  async function finalizeSubmission(finalQualResponses: QualResponseItem[]) {
    if (!selectedStudy) return;
    const token = generateParticipantToken();

    if (isPreview) {
      setParticipantToken(`${token} (PREVIEW)`);
      setLastReceipt(null);
      setStep('complete');
      return;
    }

    const shouldScrub = Boolean(selectedStudy.privacyConfig.anonymizeResponses);
    const meta: Record<string, string> = {};
    if (selectedStudy.privacyConfig.collectRespondentRole && role.trim()) {
      meta.role = role.trim();
    }
    if (selectedStudy.privacyConfig.collectCompanySize && companySize.trim()) {
      meta.companySize = companySize.trim();
    }
    if (industry.trim()) {
      meta.industry = shouldScrub ? scrubText(industry.trim()) : industry.trim();
    }
    if (
      !selectedStudy.privacyConfig.anonymizeResponses &&
      selectedStudy.privacyConfig.collectOptionalEmail &&
      contactEmail.trim()
    ) {
      meta.contactEmail = contactEmail.trim();
    }

    const sanitizedQuantAnswers: Record<string, string | number | string[]> = {};
    Object.entries(quantAnswers).forEach(([qId, val]) => {
      if (shouldScrub && typeof val === 'string') {
        const question = selectedStudy.surveyQuestions.find((q) => q.id === qId);
        sanitizedQuantAnswers[qId] = question?.type === 'open_text' ? scrubText(val) : val;
      } else {
        sanitizedQuantAnswers[qId] = val;
      }
    });

    const sanitizedQualResponses: QualResponseItem[] = shouldScrub
      ? finalQualResponses.map((qr) => ({
          ...qr,
          answer: scrubText(qr.answer),
          ...(qr.followUpAnswer ? { followUpAnswer: scrubText(qr.followUpAnswer) } : {}),
        }))
      : finalQualResponses;

    const submissionId = generateCryptographicSubmissionId();
    const retentionDays = selectedStudy.privacyConfig.retentionDays || 365;
    const isDemoStudy = demoStudies.some((d) => d.studyId === selectedStudy.studyId);

    if (isDemoStudy && onSubmitDemo) {
      const now = new Date();
      const demoSub: Submission = {
        id: submissionId,
        studyId: selectedStudy.studyId,
        ownerId: selectedStudy.ownerId,
        participantToken: token,
        consentAccepted: true,
        aiProcessingConsent,
        privacyRegime: selectedStudy.privacyConfig.regime,
        consentVersion: selectedStudy.privacyConfig.consentVersion,
        retentionDays,
        screenedIn: true,
        isPilot: Boolean(selectedStudy.pilotMode),
        respondentMeta: meta,
        quantAnswers: sanitizedQuantAnswers,
        qualResponses: sanitizedQualResponses,
        assignedCodes: [],
        redacted: false,
        createdAt: { seconds: Math.floor(now.getTime() / 1000), toDate: () => now },
      };
      onSubmitDemo(selectedStudy.studyId, demoSub);
      const receipt: SavedReceipt = {
        studyId: selectedStudy.studyId,
        studyTitle: selectedStudy.title,
        submissionId,
        participantToken: token,
        createdAtIso: now.toISOString(),
        isDemo: true,
      };
      setSavedReceipts(saveReceiptToStorage(receipt));
      setLastReceipt(receipt);
      setDeletedCurrent(false);
      setConfirmDeleteCurrent(false);
      setDeleteCurrentError(null);
      setParticipantToken(`${token} (DEMO)`);
      setStep('complete');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const path = `publicStudies/${selectedStudy.studyId}/submissions/${submissionId}`;

    try {
      await setDoc(doc(db, 'publicStudies', selectedStudy.studyId, 'submissions', submissionId), {
        studyId: selectedStudy.studyId,
        ownerId: selectedStudy.ownerId,
        participantToken: token,
        consentAccepted: true,
        aiProcessingConsent,
        privacyRegime: selectedStudy.privacyConfig.regime,
        consentVersion: selectedStudy.privacyConfig.consentVersion,
        retentionDays,
        screenedIn: true,
        isPilot: Boolean(selectedStudy.pilotMode),
        respondentMeta: meta,
        quantAnswers: sanitizedQuantAnswers,
        qualResponses: sanitizedQualResponses,
        assignedCodes: [],
        redacted: false,
        createdAt: serverTimestamp(),
      });

      const receipt: SavedReceipt = {
        studyId: selectedStudy.studyId,
        studyTitle: selectedStudy.title,
        submissionId,
        participantToken: token,
        createdAtIso: new Date().toISOString(),
      };
      setSavedReceipts(saveReceiptToStorage(receipt));
      setLastReceipt(receipt);
      setDeletedCurrent(false);
      setConfirmDeleteCurrent(false);
      setDeleteCurrentError(null);
      setParticipantToken(token);
      clearDraft(selectedStudy.studyId);
      setStep('complete');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save submission.');
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // Error surfaced in submitError banner
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingStudies) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-center gap-3 text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-blue-700" />
          <span className="text-sm">Loading active studies...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-4">
      {isPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <span>
            <strong>Preview Mode</strong> — respondent entries are not saved.
          </span>
          {onExitToAdmin && (
            <button
              type="button"
              onClick={onExitToAdmin}
              className="px-3 py-1 font-semibold bg-white border border-amber-300 rounded-md hover:bg-amber-100 cursor-pointer"
            >
              Exit Preview
            </button>
          )}
        </div>
      )}

      {selectedStudy?.pilotMode && !isPreview && (
        <div className="px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950">
          <strong>Pilot Test Session</strong> — This study is currently in pilot mode to verify question clarity and skip logic prior to live rollout.
        </div>
      )}

      {selectedStudy && (
        <div className="flex items-center justify-end gap-2">
          <Globe className="w-3.5 h-3.5 text-slate-500" />
          <select
            value={activeLang}
            onChange={(e) => setLanguageOverride(e.target.value as StudyLanguage)}
            aria-label="Language"
            className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {step === 'select' && standaloneMode && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center space-y-4">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">Questionnaire Unavailable</h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            {unavailableReason ||
              loadError ||
              'This questionnaire link is currently inactive, closed, or awaiting activation by the research lead.'}
          </p>
        </div>
      )}

      {step === 'select' && !standaloneMode && (
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-slate-500 mb-1">{t.portalTag}</p>
              <h1 className="text-2xl font-bold text-slate-900">{t.directoryTitle}</h1>
            </div>
            {onExitToAdmin && (
              <button
                type="button"
                onClick={onExitToAdmin}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Studio
              </button>
            )}
          </div>

          {unavailableReason && (
            <div className="flex items-center gap-2 p-4 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl">
              <CalendarClock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{unavailableReason}</span>
            </div>
          )}

          {loadError && (
            <div className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl">
              {loadError}
            </div>
          )}

          {activeStudies.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">
                No active studies open right now
              </p>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                Ask the research lead to publish a study as Active or share a direct study link, or sign in to create your first live study.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeStudies.map((study) => (
                <div
                  key={study.studyId}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                      <span>{study.workspaceName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{study.privacyConfig.regime}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {study.surveyQuestions.length} questions, {study.interviewGuide.length} prompts
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900">{study.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => startStudy(study)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.beginSession}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedStudy && step === 'consent' && (
        <ConsentCollector
          studyTitle={selectedStudy.title}
          privacyConfig={selectedStudy.privacyConfig}
          language={activeLang}
          initialAiConsent={aiProcessingConsent}
          onAccept={(aiConsent) => {
            setAiProcessingConsent(aiConsent);
            setStep('screening');
          }}
          onBack={isPreview ? onExitToAdmin : standaloneMode ? undefined : () => setStep('select')}
          backLabel={isPreview ? 'Exit Preview' : t.changeStudy}
          onOpenGlossary={onOpenGlossary}
        />
      )}

      {(step === 'select' || (selectedStudy && step === 'consent')) && !isPreview && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Data Subject Rights · Withdraw or Delete a Previous Response
              </p>
              <p className="text-xs text-slate-500">
                Use a saved browser receipt or your Study ID and Self-Service Deletion Code (`sub_...`) to erase a prior response.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowWithdrawPanel((v) => !v);
                if (selectedStudy && !deleteStudyIdInput) {
                  setDeleteStudyIdInput(selectedStudy.studyId);
                }
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {showWithdrawPanel ? 'Hide Deletion Tools' : 'Withdraw / Delete Previous Response'}
            </button>
          </div>

          {showWithdrawPanel && (
            <div className="pt-3 border-t border-slate-200 space-y-4">
              {savedReceipts.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Submissions Recorded in This Browser
                  </p>
                  <div className="space-y-2">
                    {savedReceipts.map((r) => (
                      <div
                        key={`${r.studyId}_${r.submissionId}`}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {r.studyTitle}{' '}
                            <span className="font-mono text-slate-500">({r.participantToken})</span>
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            Deletion Code: {r.submissionId} · {r.createdAtIso.slice(0, 10)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={deletingByCode}
                          onClick={async () => {
                            setDeletingByCode(true);
                            setDeleteByCodeStatus(null);
                            try {
                              await executeSelfServiceDelete(r.studyId, r.submissionId, r.isDemo);
                              setDeleteByCodeStatus({
                                type: 'success',
                                message: `Permanently deleted submission ${r.participantToken}.`,
                              });
                            } catch (err) {
                              setDeleteByCodeStatus({
                                type: 'error',
                                message:
                                  err instanceof Error
                                    ? err.message
                                    : 'Unable to delete submission.',
                              });
                            } finally {
                              setDeletingByCode(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md cursor-pointer self-start sm:self-center whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Response
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleDeleteByCodeSubmit} className="space-y-3">
                <p className="text-xs font-semibold text-slate-700">Delete by Study ID &amp; Deletion Code</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={deleteStudyIdInput}
                    onChange={(e) => setDeleteStudyIdInput(e.target.value)}
                    placeholder="Study ID (e.g., study_...)"
                    className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                  <input
                    type="text"
                    value={deleteCodeInput}
                    onChange={(e) => setDeleteCodeInput(e.target.value)}
                    placeholder="Deletion Code (sub_...)"
                    className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
                <button
                  type="submit"
                  disabled={deletingByCode}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  {deletingByCode ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  Permanently Delete Response
                </button>
              </form>

              {deleteByCodeStatus && (
                <div
                  className={`p-3 text-xs rounded-lg border ${
                    deleteByCodeStatus.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {deleteByCodeStatus.message}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {selectedStudy && step === 'screening' && (
        <form onSubmit={handleScreeningSubmit} className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <p className="text-xs font-mono text-blue-700 mb-1">{t.stepScreening}</p>
            <h2 className="text-xl font-bold text-slate-900">{t.orgProfileTitle}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {selectedStudy.privacyConfig.collectRespondentRole && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.roleLabel}
                </label>
                <select
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                >
                  <option value="">{t.selectRole}</option>
                  <option value="C-Suite / Executive">C-Suite / Executive</option>
                  <option value="Brand / Marketing Lead">Brand / Marketing Lead</option>
                  <option value="Creative / Design Lead">Creative / Design Lead</option>
                  <option value="Procurement / Operations">Procurement / Operations</option>
                  <option value="Product / Strategy">Product / Strategy</option>
                </select>
              </div>
            )}

            {selectedStudy.privacyConfig.collectCompanySize && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.companySizeLabel}
                </label>
                <select
                  required
                  value={companySize}
                  onChange={(e) => setCompanySize(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-700"
                >
                  <option value="">{t.selectSize}</option>
                  <option value="1-49 employees">1–49 employees</option>
                  <option value="50-249 employees">50–249 employees</option>
                  <option value="250-999 employees">250–999 employees</option>
                  <option value="1000+ employees">1,000+ employees</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.industryLabel}
              </label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Financial Services, SaaS, Retail..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            {!selectedStudy.privacyConfig.anonymizeResponses &&
              selectedStudy.privacyConfig.collectOptionalEmail && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.optionalEmailLabel}
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              )}
          </div>

          {selectedStudy.screeningQuestions.length > 0 && (
            <div className="bg-slate-100/80 border border-slate-300 rounded-xl p-5 space-y-4">
              {selectedStudy.screeningQuestions.map((sq) => (
                <div key={sq.id} className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
                  <p className="text-sm font-medium text-slate-900">{sq.prompt}</p>
                  <div className="space-y-2">
                    {sq.options.map((opt) => (
                      <label
                        key={opt}
                        className="flex items-center gap-3 p-2.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50"
                      >
                        <input
                          type="radio"
                          name={sq.id}
                          required
                          checked={screeningAnswers[sq.id] === opt}
                          onChange={() =>
                            setScreeningAnswers((prev) => ({ ...prev, [sq.id]: opt }))
                          }
                          className="h-4 w-4 text-blue-700"
                        />
                        <span className="text-sm text-slate-800">{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {screeningError && (
            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {screeningError}
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep('consent')}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {t.back}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              {t.continueSurvey}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {selectedStudy && step === 'disqualified' && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4 text-center">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900">{t.thankYouTitle}</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">{t.disqualifiedBody}</p>
          {standaloneMode ? (
            <button
              type="button"
              onClick={() => startStudy(selectedStudy)}
              className="px-4 py-2 text-sm font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Restart This Questionnaire
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (isPreview && onExitToAdmin ? onExitToAdmin() : setStep('select'))}
              className="px-4 py-2 text-sm font-medium text-blue-700 hover:underline cursor-pointer"
            >
              {isPreview ? 'Exit Preview' : t.returnStudies}
            </button>
          )}
        </div>
      )}

      {selectedStudy && step === 'survey' && (
        <form onSubmit={handleSurveyNextOrSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs font-mono text-blue-700 mb-1">{t.stepSurvey}</p>
              <h2 className="text-xl font-bold text-slate-900">{t.surveyTitle}</h2>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
              Page {safeSurveyPage + 1} of {totalSurveyPages}
            </span>
          </div>

          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all"
              style={{
                width: `${Math.round(((safeSurveyPage + 1) / totalSurveyPages) * 100)}%`,
              }}
            />
          </div>

          <div className="bg-sky-50/75 border-2 border-sky-200 rounded-xl p-4 sm:p-5 space-y-4">
            {currentSurveySlice.map((q) => {
              const globalNumber = visibleSurveyQuestions.findIndex((vq) => vq.id === q.id) + 1;
              const currentVal = quantAnswers[q.id];

              return (
                <div
                  key={q.id}
                  className="bg-white border border-sky-200 rounded-lg p-5 space-y-4"
                >
                  <p className="text-sm font-semibold text-slate-900 flex items-start gap-2.5">
                    <span className="px-2 py-0.5 text-xs font-mono font-semibold text-sky-900 bg-sky-100 rounded tabular-nums shrink-0">
                      Q{globalNumber}
                    </span>
                    <span>
                      {q.prompt}
                      {q.required && <span className="text-red-600 ml-1">*</span>}
                    </span>
                  </p>

                  {q.type === 'likert_5' && (
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      {q.options.map((opt) => {
                        const active = currentVal === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setSurveyValidationMsg(null);
                              setQuantAnswers((prev) => ({ ...prev, [q.id]: opt }));
                            }}
                            className={`p-3 text-xs text-center rounded-lg border transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-700 text-white border-blue-700 font-semibold'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'nps_10' && (
                    <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
                      {q.options.map((opt) => {
                        const active = String(currentVal ?? '') === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setSurveyValidationMsg(null);
                              setQuantAnswers((prev) => ({ ...prev, [q.id]: Number(opt) }));
                            }}
                            className={`py-2.5 text-sm font-mono tabular-nums rounded-lg border transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-700 text-white border-blue-700 font-semibold'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'single_choice' && (
                    <div className="space-y-2">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                            currentVal === opt
                              ? 'bg-blue-50/70 border-blue-700'
                              : 'bg-slate-50/50 border-slate-200 hover:bg-slate-100/60'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={currentVal === opt}
                            onChange={() => {
                              setSurveyValidationMsg(null);
                              setQuantAnswers((prev) => ({ ...prev, [q.id]: opt }));
                            }}
                            className="h-4 w-4 text-blue-700"
                          />
                          <span className="text-sm text-slate-800">{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {q.type === 'multi_select' && (
                    <div className="space-y-2">
                      {q.options.map((opt) => {
                        const arr = Array.isArray(currentVal) ? currentVal : [];
                        const checked = arr.includes(opt);
                        return (
                          <label
                            key={opt}
                            className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                              checked
                                ? 'bg-blue-50/70 border-blue-700'
                                : 'bg-slate-50/50 border-slate-200 hover:bg-slate-100/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setSurveyValidationMsg(null);
                                const next = checked
                                  ? arr.filter((i) => i !== opt)
                                  : [...arr, opt];
                                setQuantAnswers((prev) => ({ ...prev, [q.id]: next }));
                              }}
                              className="h-4 w-4 rounded border-slate-300 text-blue-700"
                            />
                            <span className="text-sm text-slate-800">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'open_text' && (
                    <textarea
                      rows={3}
                      value={String(currentVal ?? '')}
                      onChange={(e) => {
                        setSurveyValidationMsg(null);
                        setQuantAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                      }}
                      placeholder={t.openTextPlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {surveyValidationMsg && (
            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {surveyValidationMsg}
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                setSurveyValidationMsg(null);
                if (safeSurveyPage > 0) {
                  setSurveyPage(safeSurveyPage - 1);
                } else {
                  setStep('screening');
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.back}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              {safeSurveyPage + 1 < totalSurveyPages
                ? 'Next'
                : selectedStudy.interviewGuide.length > 0
                  ? t.continueQa
                  : t.submitSurvey}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {selectedStudy && step === 'interview' && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-mono text-blue-700 mb-1 tabular-nums">
                {t.stepQa} ({qualIndex + 1} / {selectedStudy.interviewGuide.length})
              </p>
              <h2 className="text-xl font-bold text-slate-900">{t.qualTitle}</h2>
            </div>
          </div>

          {selectedStudy.interviewGuide[qualIndex] && (
            <div className="bg-teal-50/60 border-2 border-teal-200 rounded-xl p-5 space-y-4">
              <div className="bg-white border border-teal-200 rounded-lg p-4 space-y-3">
                <p className="text-base font-medium text-slate-900">
                  {selectedStudy.interviewGuide[qualIndex].prompt}
                </p>
                <textarea
                  rows={4}
                  value={currentAnswer}
                  onChange={(e) => setCurrentAnswer(e.target.value)}
                  placeholder={t.qualPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              {currentFollowUpQ && (
                <div className="p-4 bg-white border border-teal-200 rounded-lg space-y-3">
                  <p className="text-xs font-mono text-teal-800">{t.probeLabel}</p>
                  <p className="text-sm font-medium text-slate-900">{currentFollowUpQ}</p>
                  <textarea
                    rows={3}
                    value={currentFollowUpA}
                    onChange={(e) => setCurrentFollowUpA(e.target.value)}
                    placeholder={t.probePlaceholder}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              )}

              {submitError && (
                <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {submitError}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => finalizeSubmission(qualResponses)}
                  disabled={submitting}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {t.skipAndSubmit}
                </button>

                <button
                  type="button"
                  onClick={handleNextInterviewPrompt}
                  disabled={probeLoading || submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {(probeLoading || submitting) && <Loader2 className="w-4 h-4 animate-spin" />}
                  {probeLoading
                    ? t.preparingProbe
                    : submitting
                      ? t.submitting
                      : selectedStudy.interviewGuide[qualIndex].enableDynamicProbe &&
                          !currentFollowUpQ &&
                          currentAnswer.trim().length >= 20
                        ? t.continueBtn
                        : qualIndex + 1 < selectedStudy.interviewGuide.length
                          ? t.nextPrompt
                          : t.completeSubmit}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {selectedStudy && step === 'complete' && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-5">
          {deletedCurrent ? (
            <>
              <Trash2 className="w-10 h-10 text-slate-500 mx-auto" />
              <h2 className="text-2xl font-bold text-slate-900">Submission Permanently Deleted</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                Your response has been permanently erased from the study database in accordance with your {selectedStudy.privacyConfig.regime} data-erasure rights.
              </p>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <h2 className="text-2xl font-bold text-slate-900">{t.completeTitle}</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                {t.completeBody} ({selectedStudy.privacyConfig.regime})
              </p>
              <div className="inline-block px-5 py-3 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="text-xs text-slate-500 mb-1">{t.tokenLabel}</p>
                <p className="text-base font-mono font-semibold text-slate-900 tabular-nums">
                  {participantToken}
                </p>
                {!isPreview && !participantToken.includes('(DEMO)') && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1">
                    Saved to live database · AI processing:{' '}
                    {aiProcessingConsent ? 'Enabled' : 'Opted out'}
                  </p>
                )}
              </div>

              {!isPreview && lastReceipt && (
                <div className="max-w-md mx-auto p-4 bg-slate-50 border border-slate-200 rounded-xl text-left space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Self-Service Deletion Receipt
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">
                      Save your Deletion Code below if you ever wish to withdraw consent and permanently erase your submission.
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg">
                    <span className="text-xs font-mono text-slate-800 truncate">
                      {lastReceipt.submissionId}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(lastReceipt.submissionId);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 2000);
                        } catch {
                          // Ignore clipboard errors
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer shrink-0"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  {deleteCurrentError && (
                    <p className="text-xs text-red-700">{deleteCurrentError}</p>
                  )}

                  {!confirmDeleteCurrent ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCurrent(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete My Submission Now
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={deletingCurrent}
                        onClick={handleDeleteCurrentSubmission}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md cursor-pointer"
                      >
                        {deletingCurrent && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Confirm Permanent Deletion
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCurrent(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
          <div className="pt-2">
            {standaloneMode ? (
              <button
                type="button"
                onClick={() => startStudy(selectedStudy)}
                className="px-4 py-2 text-sm font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Submit Another Response
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (isPreview && onExitToAdmin ? onExitToAdmin() : setStep('select'))}
                className="px-4 py-2 text-sm font-medium text-blue-700 hover:underline cursor-pointer"
              >
                {isPreview ? 'Exit Preview' : t.returnStudies}
              </button>
            )}
          </div>
        </div>
      )}

      {standaloneMode && onDiscoverApp && (
        <div className="pt-16 mt-12 border-t border-slate-200">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p
                className="text-[11px] tracking-[0.18em] text-slate-500 uppercase"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Powered by K E N D A K E
              </p>
              <h3 className="text-sm font-semibold text-slate-900">
                Mixed-Methods Corporate &amp; Brand Research Platform
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-lg">
                Want to design POPIA/GDPR-compliant surveys, conduct qualitative stakeholder probes,
                and generate executive research reports for your own organization?
              </p>
            </div>
            <button
              type="button"
              onClick={onDiscoverApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
            >
              Discover K E N D A K E
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

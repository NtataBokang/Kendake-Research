import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Building2,
  Calendar,
  ExternalLink,
  Eye,
  FileText,
  FolderPlus,
  Globe,
  MapPin,
  Plus,
  Share2,
  Sparkles,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { buildPrivacyConfig, TERRITORY_OPTIONS } from '../data/privacyRegimes';
import { buildStudyFromTemplate, type StudyTemplateMeta } from '../data/studyTemplates';
import { SUPPORTED_LANGUAGES } from '../data/translations';
import { logAuditEvent } from '../utils/auditLogger';
import { evaluateStudySchedule } from '../utils/studySchedule';
import { computeQuantSummary } from '../utils/quantStats';
import { buildClientPortalPayload } from '../utils/clientPortalSync';
import { scrubText } from '../utils/piiScrubber';
import type {
  AccountRole,
  AnalysisReport,
  AuditAction,
  AuditLog,
  CaseArtifact,
  InterviewPrompt,
  PrivacyConfig,
  PrivacyRegime,
  PublicStudy,
  ResearcherJournalEntry,
  ResearchTradition,
  SamplingPlan,
  ScreeningQuestion,
  SentimentLabel,
  Study,
  StudyLanguage,
  StudyStatus,
  Submission,
  SurveyQuestion,
  ThematicGroup,
  Workspace,
} from '../types/research';
import { seedBundleToFirestore } from '../utils/seedFirestoreDemo';
import type { DemoBundle } from '../data/demoDataset';
import { BRAND_LOGO_ASSETS, type BrandLogoOption } from '../App';
import type { AdminTab } from './TopBar';
import { NewStudyModal } from './NewStudyModal';
import type { GeneratedStudyBlueprint } from './StudyGeneratorModal';
import { RespondentPortal } from './RespondentPortal';
import { InstrumentEditor } from './admin/InstrumentEditor';
import { ResponsesPanel } from './admin/ResponsesPanel';
import { AnalysisWorkbench } from './admin/AnalysisWorkbench';
import { AuditTrailPanel } from './admin/AuditTrailPanel';
import { DataSummaryCharts } from './admin/DataSummaryCharts';
import { ShareStudyModal } from './admin/ShareStudyModal';
import { MethodsWizardModal } from './admin/MethodsWizardModal';
import { QualityCheckCenter } from './admin/QualityCheckCenter';

interface AdminDashboardProps {
  user: User | null;
  userRole?: AccountRole | null;
  demoBundle: DemoBundle;
  onUpdateDemoBundle: (updater: (prev: DemoBundle) => DemoBundle) => void;
  onResetDemo?: () => void;
  onExitDemoSandbox?: () => void;
  onSignIn?: () => void;
  logoOption: BrandLogoOption;
  onSelectLogoOption: (opt: BrandLogoOption) => void;
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onOpenRespondentStudy: (studyId: string) => void;
  onOpenClientStudy?: (studyId: string) => void;
  onOpenGlossary?: (search?: string) => void;
}

function nowDemoTs() {
  const d = new Date();
  return { seconds: Math.floor(d.getTime() / 1000), toDate: () => d };
}

export function AdminDashboard({
  user,
  userRole = 'researcher',
  demoBundle,
  onUpdateDemoBundle,
  onResetDemo,
  onExitDemoSandbox,
  onSignIn,
  logoOption,
  onSelectLogoOption,
  activeTab,
  onSelectTab,
  onOpenRespondentStudy,
  onOpenClientStudy,
  onOpenGlossary,
}: AdminDashboardProps) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');
  const [studies, setStudies] = useState<Study[]>([]);
  const [activeStudyId, setActiveStudyId] = useState<string>('');
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [importedQualTextByStudy, setImportedQualTextByStudy] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [justCreatedStudyId, setJustCreatedStudyId] = useState<string | null>(null);
  const [showNewStudyModal, setShowNewStudyModal] = useState(false);
  const [showMethodsWizard, setShowMethodsWizard] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  // Schedule, territory/privacy, target cap & language local edit fields
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editTargetN, setEditTargetN] = useState<number>(60);
  const [editLanguage, setEditLanguage] = useState<StudyLanguage>('en');
  const [editRegime, setEditRegime] = useState<PrivacyRegime>('POPIA');
  const [editPrivacyDraft, setEditPrivacyDraft] = useState<PrivacyConfig | null>(null);
  const [showNoticeEditor, setShowNoticeEditor] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // New Workspace inline form & first-time setup inputs
  const [showNewWorkspace, setShowNewWorkspace] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsIndustry, setNewWsIndustry] = useState('Brand & Creative Consultancy');
  const [newWsRegime, setNewWsRegime] = useState<PrivacyRegime>('POPIA');
  const [initClientName, setInitClientName] = useState('');
  const [initClientRegime, setInitClientRegime] = useState<PrivacyRegime>('POPIA');

  // Load workspaces owned by user (skip when in Demo Mode)
  useEffect(() => {
    if (!user) {
      setWorkspaces([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(collection(db, 'workspaces'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Workspace);
        setWorkspaces(list);
        setActiveWorkspaceId((prev) =>
          list.length > 0 && !list.some((w) => w.id === prev) ? list[0].id : prev
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'workspaces');
      }
    );
    return () => unsub();
  }, [user]);

  // Load studies owned by user (skip when in Demo Mode)
  useEffect(() => {
    if (!user) {
      setStudies([]);
      return;
    }
    const q = query(collection(db, 'studies'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Study);
        setStudies(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'studies');
      }
    );
    return () => unsub();
  }, [user]);

  const effectiveWorkspaces = user ? workspaces : demoBundle.workspaces;
  const effectiveStudies = user ? studies : demoBundle.studies;
  const effectiveWorkspaceId =
    effectiveWorkspaces.find((w) => w.id === activeWorkspaceId)?.id ??
    effectiveWorkspaces[0]?.id ??
    '';

  const workspaceStudies = effectiveStudies.filter((s) => s.workspaceId === effectiveWorkspaceId);
  const activeWorkspace =
    effectiveWorkspaces.find((w) => w.id === effectiveWorkspaceId) ?? null;
  const activeStudy =
    workspaceStudies.find((s) => s.id === activeStudyId) ?? workspaceStudies[0] ?? null;

  // Sync schedule, language, target cap & territory/privacy inputs when activeStudy changes
  useEffect(() => {
    if (activeStudy) {
      setEditStartDate(activeStudy.startDate || '');
      setEditEndDate(activeStudy.endDate || '');
      setEditTargetN(activeStudy.samplingPlan?.quantTargetN || 60);
      setEditLanguage(activeStudy.language || 'en');
      setEditRegime(activeStudy.privacyConfig.regime);
      setEditPrivacyDraft(activeStudy.privacyConfig);
      setShowNoticeEditor(false);
    }
  }, [
    activeStudy?.id,
    activeStudy?.startDate,
    activeStudy?.endDate,
    activeStudy?.samplingPlan?.quantTargetN,
    activeStudy?.language,
    activeStudy?.privacyConfig.regime,
  ]);

  // Listen to Audit Logs for active workspace
  useEffect(() => {
    if (!user || !effectiveWorkspaceId) {
      setAuditLogs([]);
      return;
    }
    const logQ = query(
      collection(db, 'workspaces', effectiveWorkspaceId, 'auditLogs'),
      where('ownerId', '==', user.uid)
    );
    const unsub = onSnapshot(
      logQ,
      (snap) => {
        setAuditLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AuditLog));
      },
      (err) => {
        handleFirestoreError(
          err,
          OperationType.LIST,
          `workspaces/${effectiveWorkspaceId}/auditLogs`
        );
      }
    );
    return () => unsub();
  }, [effectiveWorkspaceId, user]);

  // Listen to submissions & analyses for active study
  useEffect(() => {
    if (!user || !activeStudy) {
      setSubmissions([]);
      setAnalyses([]);
      return;
    }

    const subQ = query(
      collection(db, 'publicStudies', activeStudy.id, 'submissions'),
      where('ownerId', '==', user.uid)
    );
    const unsubSubs = onSnapshot(
      subQ,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Submission);
        setSubmissions(list);
      },
      (err) => {
        handleFirestoreError(
          err,
          OperationType.LIST,
          `publicStudies/${activeStudy.id}/submissions`
        );
      }
    );

    const anaQ = query(
      collection(db, 'studies', activeStudy.id, 'analyses'),
      where('ownerId', '==', user.uid)
    );
    const unsubAna = onSnapshot(
      anaQ,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AnalysisReport);
        setAnalyses(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `studies/${activeStudy.id}/analyses`);
      }
    );

    return () => {
      unsubSubs();
      unsubAna();
    };
  }, [activeStudy?.id, user]);

  const effectiveSubmissions = user
    ? submissions
    : demoBundle.submissions.filter((s) => s.studyId === activeStudy?.id);
  const effectiveAnalyses = user
    ? analyses
    : demoBundle.analyses.filter((a) => a.studyId === activeStudy?.id);
  const effectiveAuditLogs = user
    ? auditLogs
    : demoBundle.auditLogs.filter((l) => l.workspaceId === effectiveWorkspaceId);

  const overviewQuant = useMemo(
    () =>
      activeStudy
        ? computeQuantSummary(activeStudy.surveyQuestions, effectiveSubmissions)
        : null,
    [activeStudy, effectiveSubmissions]
  );

  async function recordAudit(action: AuditAction, summary: string, study?: Study | null) {
    if (!effectiveWorkspaceId) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        auditLogs: [
          ...prev.auditLogs,
          {
            id: `log_demo_${Date.now().toString(36)}`,
            workspaceId: effectiveWorkspaceId,
            ...(study?.id ? { studyId: study.id, studyTitle: study.title } : {}),
            ownerId: 'demo_workspace_owner',
            actorEmail: 'demo.researcher@kendake.example',
            action,
            summary,
            createdAt: nowDemoTs(),
          },
        ],
      }));
      return;
    }
    await logAuditEvent({
      workspaceId: effectiveWorkspaceId,
      ownerId: user.uid,
      actorEmail: user.email || 'admin',
      action,
      summary,
      studyId: study?.id,
      studyTitle: study?.title,
    });
  }

  async function syncPublicStudy(study: Study, workspaceName: string) {
    const path = `publicStudies/${study.id}`;
    const safeTitle = (study.title || 'Research Study').trim().slice(0, 160);
    try {
      await setDoc(doc(db, 'publicStudies', study.id), {
        studyId: study.id,
        workspaceId: study.workspaceId,
        ownerId: study.ownerId,
        workspaceName: (workspaceName || 'Workspace').trim().slice(0, 120),
        title: safeTitle.length >= 3 ? safeTitle : `${safeTitle} Study`,
        status: study.status,
        startDate: (study.startDate || '').slice(0, 32),
        endDate: (study.endDate || '').slice(0, 32),
        language: study.language || 'en',
        pilotMode: Boolean(study.pilotMode),
        privacyConfig: study.privacyConfig,
        screeningQuestions: (study.screeningQuestions || []).slice(0, 20),
        surveyQuestions: (study.surveyQuestions || []).slice(0, 50),
        interviewGuide: (study.interviewGuide || []).slice(0, 30),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function syncClientPortal(
    study: Study,
    workspaceName: string,
    subsOverride?: Submission[],
    reportOverride?: AnalysisReport | null,
    emailsOverride?: string[]
  ) {
    if (!user) return;
    const path = `clientPortals/${study.id}`;
    const payload = buildClientPortalPayload({
      study,
      workspaceName,
      submissions: subsOverride ?? (study.id === activeStudy?.id ? submissions : []),
      latestReport:
        reportOverride !== undefined
          ? reportOverride
          : study.id === activeStudy?.id
            ? analyses[analyses.length - 1] ?? null
            : null,
      sharedEmailsOverride: emailsOverride,
    });
    try {
      await setDoc(doc(db, 'clientPortals', study.id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function handleUpdateClientAccess(emails: string[]) {
    if (!activeStudy || !activeWorkspace) return;
    const cleanEmails = emails.map((e) => e.trim().toLowerCase()).filter(Boolean).slice(0, 10);
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: prev.studies.map((s) =>
          s.id === activeStudy.id
            ? { ...s, sharedClientEmails: cleanEmails, updatedAt: nowDemoTs() }
            : s
        ),
      }));
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'studies', activeStudy.id), {
        sharedClientEmails: cleanEmails,
        updatedAt: serverTimestamp(),
      });
      await syncClientPortal(
        { ...activeStudy, sharedClientEmails: cleanEmails },
        activeWorkspace.name,
        submissions,
        analyses[analyses.length - 1] ?? null,
        cleanEmails
      );
      await recordAudit(
        'privacy_updated',
        `Updated Client Stakeholder Portal access (${cleanEmails.length} authorized email(s))`,
        activeStudy
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studies/${activeStudy.id}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (newWsName.trim().length < 2) return;
    const wsId = `ws_${Date.now().toString(36)}`;
    if (!user) {
      const nextWs: Workspace = {
        id: wsId,
        name: newWsName.trim(),
        industry: newWsIndustry.trim() || 'Corporate Brand',
        defaultPrivacyRegime: newWsRegime,
        dataControllerName: newWsName.trim(),
        ownerId: 'demo_workspace_owner',
        createdAt: nowDemoTs(),
        updatedAt: nowDemoTs(),
      };
      onUpdateDemoBundle((prev) => ({
        ...prev,
        workspaces: [...prev.workspaces, nextWs],
        auditLogs: [
          ...prev.auditLogs,
          {
            id: `log_demo_${Date.now().toString(36)}`,
            workspaceId: wsId,
            ownerId: 'demo_workspace_owner',
            actorEmail: 'demo.researcher@kendake.example',
            action: 'workspace_created',
            summary: `Initialized client workspace "${newWsName.trim()}" (${newWsRegime})`,
            createdAt: nowDemoTs(),
          },
        ],
      }));
      setActiveWorkspaceId(wsId);
      setNewWsName('');
      setShowNewWorkspace(false);
      return;
    }

    setSaving(true);
    const path = `workspaces/${wsId}`;
    const safeWsName = newWsName.trim().slice(0, 120);
    const safeIndustry = (newWsIndustry.trim() || 'Corporate Brand').slice(0, 100);
    try {
      await setDoc(doc(db, 'workspaces', wsId), {
        name: safeWsName,
        industry: safeIndustry,
        defaultPrivacyRegime: newWsRegime,
        dataControllerName: safeWsName.slice(0, 140),
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAuditEvent({
        workspaceId: wsId,
        ownerId: user.uid,
        actorEmail: user.email || 'admin',
        action: 'workspace_created',
        summary: `Initialized client workspace "${safeWsName}" (${newWsRegime})`,
      });
      setActiveWorkspaceId(wsId);
      setNewWsName('');
      setShowNewWorkspace(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCurrentBundleToFirestore() {
    if (!user) return;
    setSaving(true);
    try {
      const { firstWorkspaceId, firstStudyId } = await seedBundleToFirestore(user, demoBundle);
      if (firstWorkspaceId) setActiveWorkspaceId(firstWorkspaceId);
      if (firstStudyId) setActiveStudyId(firstStudyId);
    } finally {
      setSaving(false);
    }
  }

  async function handleBootstrapCompanyWorkspace(
    customName?: string,
    customRegime: PrivacyRegime = 'POPIA'
  ) {
    if (!user) return;
    setSaving(true);
    const wsId = `ws_${Date.now().toString(36)}`;
    const studyId = `study_${Date.now().toString(36)}`;
    const rawName = (customName || '').trim() || 'KENDAKE Client Workspace';
    const companyName = rawName.length >= 2 ? rawName.slice(0, 120) : `${rawName} Workspace`;
    try {
      await setDoc(doc(db, 'workspaces', wsId), {
        name: companyName,
        industry: 'Brand & Creative Consultancy',
        defaultPrivacyRegime: customRegime,
        dataControllerName: companyName.slice(0, 140),
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const starter = buildStudyFromTemplate(
        'brand_awareness',
        wsId,
        companyName,
        user.uid,
        customRegime,
        companyName,
        user.email || ''
      );

      await setDoc(doc(db, 'studies', studyId), {
        ...starter,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await syncPublicStudy({ ...starter, id: studyId }, companyName);
      await logAuditEvent({
        workspaceId: wsId,
        studyId,
        studyTitle: starter.title,
        ownerId: user.uid,
        actorEmail: user.email || 'admin',
        action: 'study_created',
        summary: `Initialized live workspace "${companyName}" and starter study "${starter.title}"`,
      });
      setActiveWorkspaceId(wsId);
      setActiveStudyId(studyId);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `workspaces/${wsId}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateStudyFromTemplate(params: {
    templateId: StudyTemplateMeta['id'];
    title: string;
    clientName: string;
    goal: string;
    decisionContext: string;
    researchQuestions: string[];
    privacyRegime: PrivacyRegime;
    startDate: string;
    endDate: string;
    language: StudyLanguage;
    researchTradition: ResearchTradition;
    integrationPurpose: string;
    pilotMode: boolean;
  }) {
    if (!activeWorkspace) return;
    const studyId = `study_${Date.now().toString(36)}`;
    const ownerId = user?.uid || 'demo_workspace_owner';
    const actorEmail = user?.email || 'demo.researcher@kendake.example';
    const built = buildStudyFromTemplate(
      params.templateId,
      activeWorkspace.id,
      activeWorkspace.name,
      ownerId,
      params.privacyRegime,
      activeWorkspace.dataControllerName,
      actorEmail,
      {
        customTitle: params.title || undefined,
        customClient: params.clientName,
        startDate: params.startDate,
        endDate: params.endDate,
        language: params.language,
      }
    );

    const finalStudy: Omit<Study, 'id' | 'createdAt' | 'updatedAt'> = {
      ...built,
      researchTradition: params.researchTradition,
      integrationPurpose: params.integrationPurpose.slice(0, 1000),
      pilotMode: Boolean(params.pilotMode),
      ...(params.goal ? { goal: params.goal } : {}),
      ...(params.decisionContext ? { decisionContext: params.decisionContext } : {}),
      ...(params.researchQuestions.length > 0
        ? { researchQuestions: params.researchQuestions }
        : {}),
    };

    if (!user) {
      const created: Study = {
        ...finalStudy,
        id: studyId,
        createdAt: nowDemoTs(),
        updatedAt: nowDemoTs(),
      };
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: [...prev.studies, created],
        auditLogs: [
          ...prev.auditLogs,
          {
            id: `log_demo_${Date.now().toString(36)}`,
            workspaceId: activeWorkspace.id,
            studyId,
            studyTitle: finalStudy.title,
            ownerId,
            actorEmail,
            action: 'study_created',
            summary: `Created study from "${params.templateId}" template (${params.privacyRegime}, lang=${params.language})`,
            createdAt: nowDemoTs(),
          },
        ],
      }));
      setActiveStudyId(studyId);
      setJustCreatedStudyId(studyId);
      onSelectTab('overview');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'studies', studyId), {
        ...finalStudy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await syncPublicStudy({ ...finalStudy, id: studyId }, activeWorkspace.name);
      await syncClientPortal({ ...finalStudy, id: studyId }, activeWorkspace.name, [], null, []);
      await logAuditEvent({
        workspaceId: activeWorkspace.id,
        studyId,
        studyTitle: finalStudy.title,
        ownerId: user.uid,
        actorEmail: user.email || 'admin',
        action: 'study_created',
        summary: `Created study from "${params.templateId}" template (${params.privacyRegime}, lang=${params.language})`,
      });
      setActiveStudyId(studyId);
      setJustCreatedStudyId(studyId);
      onSelectTab('overview');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studies/${studyId}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateGeneratedStudy(
    meta: {
      title: string;
      clientName: string;
      decisionContext: string;
      privacyRegime: PrivacyRegime;
      startDate: string;
      endDate: string;
      language: StudyLanguage;
      researchTradition: ResearchTradition;
      integrationPurpose: string;
      pilotMode: boolean;
    },
    blueprint: GeneratedStudyBlueprint
  ) {
    if (!activeWorkspace) return;
    const studyId = `study_${Date.now().toString(36)}`;
    const ownerId = user?.uid || 'demo_workspace_owner';
    const actorEmail = user?.email || 'demo.researcher@kendake.example';
    const rawTitle = (meta.title || 'Corporate Research Study').trim().slice(0, 160);
    const safeTitle = rawTitle.length >= 3 ? rawTitle : `${rawTitle} Study`;
    const safeClient = (meta.clientName || activeWorkspace.name).trim().slice(0, 120) || 'Client';
    const studyPayload: Omit<Study, 'id' | 'createdAt' | 'updatedAt'> = {
      workspaceId: activeWorkspace.id,
      ownerId,
      title: safeTitle,
      clientName: safeClient,
      status: 'active',
      startDate: (meta.startDate || '').slice(0, 32),
      endDate: (meta.endDate || '').slice(0, 32),
      language: meta.language || 'en',
      researchTradition: meta.researchTradition || 'mixed_convergent',
      integrationPurpose: (meta.integrationPurpose || '').slice(0, 1000),
      pilotMode: Boolean(meta.pilotMode),
      goal: (blueprint.restatedGoal || safeTitle).slice(0, 1000),
      decisionContext: (meta.decisionContext || '').slice(0, 1000),
      mixedMethodsDesign: (
        blueprint.mixedMethodsDesign || 'Convergent Parallel Mixed-Methods Design'
      ).slice(0, 1200),
      samplingPlan: blueprint.samplingPlan,
      researchQuestions: (blueprint.researchQuestions || []).slice(0, 10),
      privacyConfig: buildPrivacyConfig(
        meta.privacyRegime,
        activeWorkspace.dataControllerName,
        actorEmail,
        true
      ),
      screeningQuestions: (blueprint.screeningQuestions || []).slice(0, 20),
      surveyQuestions: (blueprint.surveyQuestions || []).slice(0, 50),
      interviewGuide: (blueprint.interviewGuide || []).slice(0, 30),
      collectionPlan: blueprint.collectionPlan,
      analysisPlan: blueprint.analysisPlan,
    };

    if (!user) {
      const created: Study = {
        ...studyPayload,
        id: studyId,
        createdAt: nowDemoTs(),
        updatedAt: nowDemoTs(),
      };
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: [...prev.studies, created],
        auditLogs: [
          ...prev.auditLogs,
          {
            id: `log_demo_${Date.now().toString(36)}`,
            workspaceId: activeWorkspace.id,
            studyId,
            studyTitle: studyPayload.title,
            ownerId,
            actorEmail,
            action: 'study_created',
            summary: `Generated custom AI study "${studyPayload.title}" (${meta.privacyRegime}, lang=${meta.language})`,
            createdAt: nowDemoTs(),
          },
        ],
      }));
      setActiveStudyId(studyId);
      setJustCreatedStudyId(studyId);
      onSelectTab('overview');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'studies', studyId), {
        ...studyPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await syncPublicStudy({ ...studyPayload, id: studyId }, activeWorkspace.name);
      await syncClientPortal({ ...studyPayload, id: studyId }, activeWorkspace.name, [], null, []);
      await logAuditEvent({
        workspaceId: activeWorkspace.id,
        studyId,
        studyTitle: studyPayload.title,
        ownerId: user.uid,
        actorEmail: user.email || 'admin',
        action: 'study_created',
        summary: `Generated custom AI study "${studyPayload.title}" (${meta.privacyRegime}, lang=${meta.language})`,
      });
      setActiveStudyId(studyId);
      setJustCreatedStudyId(studyId);
      onSelectTab('overview');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studies/${studyId}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(nextStatus: StudyStatus) {
    if (!activeStudy || !activeWorkspace) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: prev.studies.map((s) =>
          s.id === activeStudy.id ? { ...s, status: nextStatus, updatedAt: nowDemoTs() } : s
        ),
      }));
      await recordAudit(
        'study_status_changed',
        `Changed study status from "${activeStudy.status}" to "${nextStatus}"`,
        activeStudy
      );
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'studies', activeStudy.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await syncPublicStudy({ ...activeStudy, status: nextStatus }, activeWorkspace.name);
      await syncClientPortal({ ...activeStudy, status: nextStatus }, activeWorkspace.name);
      await recordAudit(
        'study_status_changed',
        `Changed study status from "${activeStudy.status}" to "${nextStatus}"`,
        activeStudy
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studies/${activeStudy.id}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleWorkspaceTerritoryChange(nextRegime: PrivacyRegime) {
    if (!activeWorkspace) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === activeWorkspace.id
            ? { ...w, defaultPrivacyRegime: nextRegime, updatedAt: nowDemoTs() }
            : w
        ),
      }));
      await recordAudit(
        'privacy_updated',
        `Updated workspace "${activeWorkspace.name}" territory default to ${nextRegime}`
      );
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'workspaces', activeWorkspace.id), {
        defaultPrivacyRegime: nextRegime,
        updatedAt: serverTimestamp(),
      });
      await recordAudit(
        'privacy_updated',
        `Updated workspace "${activeWorkspace.name}" territory default to ${nextRegime}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `workspaces/${activeWorkspace.id}`);
    } finally {
      setSaving(false);
    }
  }

  function handleStudyTerritorySelect(nextRegime: PrivacyRegime) {
    setEditRegime(nextRegime);
    const base = editPrivacyDraft || activeStudy?.privacyConfig;
    const nextConfig = buildPrivacyConfig(
      nextRegime,
      base?.dataControllerName || activeWorkspace?.dataControllerName || activeStudy?.clientName || 'Research Controller',
      base?.contactEmail || user?.email || 'privacy@kendake.example',
      base?.anonymizeResponses ?? true
    );
    setEditPrivacyDraft(nextConfig);
  }

  async function handleSaveStudySettings() {
    if (!activeStudy || !activeWorkspace) return;
    setActionError(null);
    if (editStartDate && editEndDate && editEndDate < editStartDate) {
      setActionError('End date must be on or after the start date.');
      return;
    }
    const nextPrivacy = editPrivacyDraft || activeStudy.privacyConfig;
    const nextSamplingPlan = {
      ...activeStudy.samplingPlan,
      quantTargetN: Math.max(1, Number(editTargetN) || 60),
    };

    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: prev.studies.map((s) =>
          s.id === activeStudy.id
            ? {
                ...s,
                startDate: editStartDate,
                endDate: editEndDate,
                language: editLanguage,
                samplingPlan: nextSamplingPlan,
                privacyConfig: nextPrivacy,
                updatedAt: nowDemoTs(),
              }
            : s
        ),
      }));
      await recordAudit(
        'study_settings_updated',
        `Saved settings (${nextPrivacy.regime}, lang=${editLanguage}, ${editStartDate || 'open'} to ${editEndDate || 'open'}, target=${nextSamplingPlan.quantTargetN})`,
        activeStudy
      );
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'studies', activeStudy.id), {
        startDate: editStartDate,
        endDate: editEndDate,
        language: editLanguage,
        samplingPlan: nextSamplingPlan,
        privacyConfig: nextPrivacy,
        updatedAt: serverTimestamp(),
      });
      const updatedStudyObj: Study = {
        ...activeStudy,
        startDate: editStartDate,
        endDate: editEndDate,
        language: editLanguage,
        samplingPlan: nextSamplingPlan,
        privacyConfig: nextPrivacy,
      };
      await syncPublicStudy(updatedStudyObj, activeWorkspace.name);
      await syncClientPortal(updatedStudyObj, activeWorkspace.name);
      await recordAudit(
        'study_settings_updated',
        `Saved settings (${nextPrivacy.regime}, lang=${editLanguage}, ${editStartDate || 'open'} to ${editEndDate || 'open'}, target=${nextSamplingPlan.quantTargetN})`,
        activeStudy
      );
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 2500);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save study settings.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, `studies/${activeStudy.id}`);
      } catch {
        // Error surfaced in actionError banner
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveInstruments(patch: {
    screeningQuestions: ScreeningQuestion[];
    surveyQuestions: SurveyQuestion[];
    interviewGuide: InterviewPrompt[];
  }) {
    if (!activeStudy || !activeWorkspace) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: prev.studies.map((s) =>
          s.id === activeStudy.id ? { ...s, ...patch, updatedAt: nowDemoTs() } : s
        ),
      }));
      await recordAudit(
        'question_edited',
        `Saved ${patch.surveyQuestions.length} survey questions and ${patch.interviewGuide.length} interview prompts`,
        activeStudy
      );
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'studies', activeStudy.id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      await syncPublicStudy({ ...activeStudy, ...patch }, activeWorkspace.name);
      await recordAudit(
        'question_edited',
        `Saved ${patch.surveyQuestions.length} survey questions and ${patch.interviewGuide.length} interview prompts`,
        activeStudy
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studies/${activeStudy.id}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateMethodology(patch: {
    researchTradition: ResearchTradition;
    integrationPurpose: string;
    mixedMethodsDesign: string;
    samplingPlan: SamplingPlan;
    collectionPlan: Study['collectionPlan'];
    analysisPlan: Study['analysisPlan'];
    privacyConfig: PrivacyConfig;
  }) {
    if (!activeStudy || !activeWorkspace) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: prev.studies.map((s) =>
          s.id === activeStudy.id ? { ...s, ...patch, updatedAt: nowDemoTs() } : s
        ),
      }));
      await recordAudit(
        'methodology_updated',
        `Updated methodological tradition to "${patch.researchTradition}" (target n=${patch.samplingPlan.quantTargetN})`,
        activeStudy
      );
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'studies', activeStudy.id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      await syncPublicStudy({ ...activeStudy, ...patch }, activeWorkspace.name);
      await recordAudit(
        'methodology_updated',
        `Updated methodological tradition to "${patch.researchTradition}" (target n=${patch.samplingPlan.quantTargetN})`,
        activeStudy
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studies/${activeStudy.id}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePilotMode(nextPilot: boolean) {
    if (!activeStudy || !activeWorkspace) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: prev.studies.map((s) =>
          s.id === activeStudy.id ? { ...s, pilotMode: nextPilot, updatedAt: nowDemoTs() } : s
        ),
      }));
      await recordAudit(
        'study_settings_updated',
        `${nextPilot ? 'Enabled' : 'Disabled'} Pilot Test Mode on "${activeStudy.title}"`,
        activeStudy
      );
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'studies', activeStudy.id), {
        pilotMode: nextPilot,
        updatedAt: serverTimestamp(),
      });
      await syncPublicStudy({ ...activeStudy, pilotMode: nextPilot }, activeWorkspace.name);
      await recordAudit(
        'study_settings_updated',
        `${nextPilot ? 'Enabled' : 'Disabled'} Pilot Test Mode on "${activeStudy.title}"`,
        activeStudy
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studies/${activeStudy.id}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateQualitativeRigor(patch: {
    thematicGroups?: ThematicGroup[];
    researcherJournal?: ResearcherJournalEntry[];
    caseArtifacts?: CaseArtifact[];
  }) {
    if (!activeStudy) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        studies: prev.studies.map((s) =>
          s.id === activeStudy.id ? { ...s, ...patch, updatedAt: nowDemoTs() } : s
        ),
      }));
      return;
    }

    setSaving(true);
    try {
      await updateDoc(doc(db, 'studies', activeStudy.id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `studies/${activeStudy.id}`);
    } finally {
      setSaving(false);
    }
  }



  async function handleTagSubmission(sub: Submission, codes: string[]) {
    if (!activeStudy) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        submissions: prev.submissions.map((item) =>
          item.id === sub.id ? { ...item, assignedCodes: codes } : item
        ),
      }));
      return;
    }

    const path = `publicStudies/${activeStudy.id}/submissions/${sub.id}`;
    try {
      await updateDoc(doc(db, 'publicStudies', activeStudy.id, 'submissions', sub.id), {
        assignedCodes: codes,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleRedactSubmission(sub: Submission) {
    if (!activeStudy) return;
    const redactedMeta = {
      role: 'Redacted',
      companySize: 'Redacted',
    };
    const openTextIds = new Set(
      activeStudy.surveyQuestions.filter((q) => q.type === 'open_text').map((q) => q.id)
    );
    const scrubbedQuant: Record<string, string | number | string[]> = {};
    Object.entries(sub.quantAnswers || {}).forEach(([k, v]) => {
      scrubbedQuant[k] = typeof v === 'string' && openTextIds.has(k) ? scrubText(v) : v;
    });
    const scrubbedQual = (sub.qualResponses || []).map((qr) => ({
      ...qr,
      answer: scrubText(qr.answer),
      ...(qr.followUpAnswer ? { followUpAnswer: scrubText(qr.followUpAnswer) } : {}),
    }));
    const scrubbedAudio = (sub.audioTranscripts || []).map((at) => ({
      ...at,
      transcript: scrubText(at.transcript),
    }));

    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        submissions: prev.submissions.map((item) =>
          item.id === sub.id
            ? {
                ...item,
                redacted: true,
                respondentMeta: redactedMeta,
                quantAnswers: scrubbedQuant,
                qualResponses: scrubbedQual,
                ...(sub.audioTranscripts ? { audioTranscripts: scrubbedAudio } : {}),
              }
            : item
        ),
      }));
      await recordAudit(
        'record_redacted',
        `Redacted PII metadata and open-text answers for participant ${sub.participantToken}`,
        activeStudy
      );
      return;
    }

    const path = `publicStudies/${activeStudy.id}/submissions/${sub.id}`;
    const patchPayload: Record<string, unknown> = {
      redacted: true,
      respondentMeta: redactedMeta,
      quantAnswers: scrubbedQuant,
      qualResponses: scrubbedQual,
    };
    if (sub.audioTranscripts) {
      patchPayload.audioTranscripts = scrubbedAudio;
    }

    try {
      await updateDoc(
        doc(db, 'publicStudies', activeStudy.id, 'submissions', sub.id),
        patchPayload
      );
      if (activeWorkspace) {
        const updatedSubs = submissions.map((item) =>
          item.id === sub.id
            ? {
                ...item,
                redacted: true,
                respondentMeta: redactedMeta,
                quantAnswers: scrubbedQuant,
                qualResponses: scrubbedQual,
                ...(sub.audioTranscripts ? { audioTranscripts: scrubbedAudio } : {}),
              }
            : item
        );
        await syncClientPortal(activeStudy, activeWorkspace.name, updatedSubs);
      }
      await recordAudit(
        'record_redacted',
        `Redacted PII metadata and open-text answers for participant ${sub.participantToken}`,
        activeStudy
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  async function handleDeleteSubmission(submissionId: string) {
    if (!activeStudy) return;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        submissions: prev.submissions.filter((item) => item.id !== submissionId),
      }));
      await recordAudit(
        'record_erased',
        `Erased participant submission ${submissionId} under data subject request`,
        activeStudy
      );
      return;
    }

    const path = `publicStudies/${activeStudy.id}/submissions/${submissionId}`;
    try {
      await deleteDoc(doc(db, 'publicStudies', activeStudy.id, 'submissions', submissionId));
      if (activeWorkspace) {
        const remaining = submissions.filter((item) => item.id !== submissionId);
        await syncClientPortal(activeStudy, activeWorkspace.name, remaining);
      }
      await recordAudit(
        'record_erased',
        `Erased participant submission ${submissionId} under data subject request`,
        activeStudy
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handlePurgeExpiredSubmissions(expiredIds: string[]) {
    if (!activeStudy || expiredIds.length === 0) return;
    const idSet = new Set(expiredIds);
    const retentionDays = activeStudy.privacyConfig.retentionDays || 365;

    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        submissions: prev.submissions.filter((item) => !idSet.has(item.id)),
      }));
      await recordAudit(
        'record_erased',
        `Purged ${expiredIds.length} submission(s) exceeding ${retentionDays}-day retention limit`,
        activeStudy
      );
      return;
    }

    for (const subId of expiredIds) {
      const path = `publicStudies/${activeStudy.id}/submissions/${subId}`;
      try {
        await deleteDoc(doc(db, 'publicStudies', activeStudy.id, 'submissions', subId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
    if (activeWorkspace) {
      const remaining = submissions.filter((item) => !idSet.has(item.id));
      await syncClientPortal(activeStudy, activeWorkspace.name, remaining);
    }
    await recordAudit(
      'record_erased',
      `Purged ${expiredIds.length} submission(s) exceeding ${retentionDays}-day retention limit`,
      activeStudy
    );
  }

  async function handleImportCsvSubmissions(rows: Record<string, string>[]) {
    if (!activeStudy || !activeWorkspace) return;
    const retentionDays = activeStudy.privacyConfig.retentionDays || 365;
    const shouldScrub = Boolean(activeStudy.privacyConfig.anonymizeResponses);
    const mapped: Submission[] = rows.map((row, i) => {
      const subId = `sub_csv_${Date.now()}_${i}`;
      const quantAnswers: Record<string, string | number | string[]> = {};
      activeStudy.surveyQuestions.forEach((q) => {
        if (row[q.id] !== undefined && row[q.id] !== '') {
          quantAnswers[q.id] =
            shouldScrub && q.type === 'open_text' ? scrubText(row[q.id]) : row[q.id];
        }
      });
      const qualResponses = activeStudy.interviewGuide
        .filter((p) => row[p.id] && row[p.id].trim().length > 0)
        .map((p) => ({
          promptId: p.id,
          promptText: p.prompt,
          answer: shouldScrub ? scrubText(row[p.id].trim()) : row[p.id].trim(),
        }));
      return {
        id: subId,
        studyId: activeStudy.id,
        ownerId: activeStudy.ownerId,
        participantToken: row.participantToken || `CSV-${i + 1}`,
        consentAccepted: true,
        aiProcessingConsent: true,
        privacyRegime: activeStudy.privacyConfig.regime,
        consentVersion: 'CSV-IMPORT',
        retentionDays,
        screenedIn: row.screenedIn ? row.screenedIn !== 'false' : true,
        respondentMeta: {
          ...(row.role ? { role: row.role } : {}),
          ...(row.companySize ? { companySize: row.companySize } : {}),
        },
        quantAnswers,
        qualResponses,
        assignedCodes: [],
        redacted: false,
        createdAt: nowDemoTs(),
      };
    });

    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        submissions: [...prev.submissions, ...mapped],
      }));
      return;
    }

    if (activeStudy.status !== 'active') {
      await handleStatusChange('active');
    }
    for (const item of mapped) {
      try {
        await setDoc(doc(db, 'publicStudies', activeStudy.id, 'submissions', item.id), {
          studyId: item.studyId,
          ownerId: item.ownerId,
          participantToken: item.participantToken,
          consentAccepted: item.consentAccepted,
          aiProcessingConsent: item.aiProcessingConsent,
          privacyRegime: item.privacyRegime,
          consentVersion: item.consentVersion,
          retentionDays: item.retentionDays,
          screenedIn: item.screenedIn,
          respondentMeta: item.respondentMeta,
          quantAnswers: item.quantAnswers,
          qualResponses: item.qualResponses,
          assignedCodes: [],
          redacted: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `publicStudies/${activeStudy.id}/submissions/${item.id}`
        );
      }
    }
  }

  async function handleAttachAudioTranscript(
    targetSubmissionId: string | 'new',
    fileName: string,
    transcript: string
  ) {
    if (!activeStudy || !activeWorkspace) return;
    const cleanTranscript = activeStudy.privacyConfig.anonymizeResponses
      ? scrubText(transcript)
      : transcript;
    const retentionDays = activeStudy.privacyConfig.retentionDays || 365;
    const item = {
      id: `aud_${Date.now().toString(36)}`,
      fileName,
      transcript: cleanTranscript,
      uploadedAt: new Date().toISOString(),
    };

    if (!user) {
      if (targetSubmissionId === 'new') {
        const subId = `sub_aud_${Date.now().toString(36)}`;
        const token = `AUD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
        const newSub: Submission = {
          id: subId,
          studyId: activeStudy.id,
          ownerId: activeStudy.ownerId,
          participantToken: token,
          consentAccepted: true,
          aiProcessingConsent: true,
          privacyRegime: activeStudy.privacyConfig.regime,
          consentVersion: 'AUDIO-CONSENT-VERIFIED',
          retentionDays,
          screenedIn: true,
          respondentMeta: { role: 'Interview Participant' },
          quantAnswers: {},
          qualResponses: [
            {
              promptId: 'audio_interview',
              promptText: `Audio Interview Recording (${fileName})`,
              answer: cleanTranscript,
            },
          ],
          assignedCodes: [],
          audioTranscripts: [item],
          redacted: false,
          createdAt: nowDemoTs(),
        };
        onUpdateDemoBundle((prev) => ({
          ...prev,
          submissions: [...prev.submissions, newSub],
        }));
        await recordAudit(
          'audio_transcribed',
          `Transcribed audio "${fileName}" into new interview record ${token}`,
          activeStudy
        );
      } else {
        const target = effectiveSubmissions.find((s) => s.id === targetSubmissionId);
        if (!target) return;
        onUpdateDemoBundle((prev) => ({
          ...prev,
          submissions: prev.submissions.map((s) =>
            s.id === target.id
              ? { ...s, audioTranscripts: [...(s.audioTranscripts || []), item] }
              : s
          ),
        }));
        await recordAudit(
          'audio_transcribed',
          `Transcribed audio "${fileName}" and linked to ${target.participantToken}`,
          activeStudy
        );
      }
      return;
    }

    if (targetSubmissionId === 'new') {
      if (activeStudy.status !== 'active') {
        await handleStatusChange('active');
      }
      const subId = `sub_aud_${Date.now().toString(36)}`;
      const token = `AUD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      try {
        await setDoc(doc(db, 'publicStudies', activeStudy.id, 'submissions', subId), {
          studyId: activeStudy.id,
          ownerId: activeStudy.ownerId,
          participantToken: token,
          consentAccepted: true,
          aiProcessingConsent: true,
          privacyRegime: activeStudy.privacyConfig.regime,
          consentVersion: 'AUDIO-CONSENT-VERIFIED',
          retentionDays,
          screenedIn: true,
          respondentMeta: { role: 'Interview Participant' },
          quantAnswers: {},
          qualResponses: [
            {
              promptId: 'audio_interview',
              promptText: `Audio Interview Recording (${fileName})`,
              answer: cleanTranscript,
            },
          ],
          assignedCodes: [],
          audioTranscripts: [item],
          redacted: false,
          createdAt: serverTimestamp(),
        });
        await recordAudit(
          'audio_transcribed',
          `Transcribed audio "${fileName}" into new interview record ${token}`,
          activeStudy
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `publicStudies/${activeStudy.id}/submissions/${subId}`
        );
      }
    } else {
      const target = submissions.find((s) => s.id === targetSubmissionId);
      if (!target) return;
      const existing = target.audioTranscripts || [];
      try {
        await updateDoc(
          doc(db, 'publicStudies', activeStudy.id, 'submissions', target.id),
          {
            audioTranscripts: [...existing, item],
          }
        );
        await recordAudit(
          'audio_transcribed',
          `Transcribed audio "${fileName}" and linked to ${target.participantToken}`,
          activeStudy
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `publicStudies/${activeStudy.id}/submissions/${target.id}`
        );
      }
    }
  }

  async function handleSaveSentimentResults(
    results: {
      submissionId: string;
      participantToken: string;
      sentimentLabel: SentimentLabel;
      sentimentScore: number;
      sentimentSummary: string;
    }[]
  ) {
    if (!activeStudy) return;
    if (!user) {
      const resultMap = new Map(results.map((r) => [r.submissionId, r]));
      onUpdateDemoBundle((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) => {
          const match = resultMap.get(s.id);
          if (!match) return s;
          const validLabel: SentimentLabel =
            match.sentimentLabel === 'positive' || match.sentimentLabel === 'negative'
              ? match.sentimentLabel
              : 'neutral';
          return {
            ...s,
            sentimentLabel: validLabel,
            sentimentScore: Math.max(-1, Math.min(1, Number(match.sentimentScore) || 0)),
            sentimentSummary: String(match.sentimentSummary || '').slice(0, 480),
          };
        }),
      }));
      await recordAudit(
        'sentiment_analyzed',
        `Ran automated sentiment analysis across ${results.length} open-ended participant records`,
        activeStudy
      );
      return;
    }

    for (const r of results) {
      const exists = submissions.some((s) => s.id === r.submissionId);
      if (!exists) continue;
      const validLabel: SentimentLabel =
        r.sentimentLabel === 'positive' || r.sentimentLabel === 'negative'
          ? r.sentimentLabel
          : 'neutral';
      const clampedScore = Math.max(-1, Math.min(1, Number(r.sentimentScore) || 0));
      try {
        await updateDoc(
          doc(db, 'publicStudies', activeStudy.id, 'submissions', r.submissionId),
          {
            sentimentLabel: validLabel,
            sentimentScore: clampedScore,
            sentimentSummary: String(r.sentimentSummary || '').slice(0, 480),
          }
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `publicStudies/${activeStudy.id}/submissions/${r.submissionId}`
        );
      }
    }
    if (activeWorkspace) {
      const resultMap = new Map(results.map((r) => [r.submissionId, r]));
      const updatedSubs = submissions.map((s) => {
        const match = resultMap.get(s.id);
        if (!match) return s;
        const validLabel: SentimentLabel =
          match.sentimentLabel === 'positive' || match.sentimentLabel === 'negative'
            ? match.sentimentLabel
            : 'neutral';
        return {
          ...s,
          sentimentLabel: validLabel,
          sentimentScore: Math.max(-1, Math.min(1, Number(match.sentimentScore) || 0)),
          sentimentSummary: String(match.sentimentSummary || '').slice(0, 480),
        };
      });
      await syncClientPortal(activeStudy, activeWorkspace.name, updatedSubs);
    }
    await recordAudit(
      'sentiment_analyzed',
      `Ran automated sentiment analysis across ${results.length} open-ended participant records`,
      activeStudy
    );
  }

  async function handleSaveAnalysisReport(report: Omit<AnalysisReport, 'id' | 'createdAt'>) {
    if (!activeStudy) return;
    const analysisId = `ana_${Date.now().toString(36)}`;
    if (!user) {
      onUpdateDemoBundle((prev) => ({
        ...prev,
        analyses: [
          ...prev.analyses,
          { ...report, id: analysisId, createdAt: nowDemoTs() },
        ],
      }));
      return;
    }

    const path = `studies/${activeStudy.id}/analyses/${analysisId}`;
    try {
      await setDoc(doc(db, 'studies', activeStudy.id, 'analyses', analysisId), {
        ...report,
        createdAt: serverTimestamp(),
      });
      if (activeWorkspace) {
        await syncClientPortal(activeStudy, activeWorkspace.name, submissions, {
          ...report,
          id: analysisId,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  // Ensure activeStudy syncs publicStudies doc on load when authenticated
  useEffect(() => {
    async function verifyPublicSync() {
      if (!user || !activeStudy || !activeWorkspace) return;
      const snaps = await getDocs(
        query(
          collection(db, 'publicStudies'),
          where('ownerId', '==', user.uid),
          where('studyId', '==', activeStudy.id)
        )
      );
      if (snaps.empty) {
        await syncPublicStudy(activeStudy, activeWorkspace.name);
      }
      const clientPortalSnaps = await getDocs(
        query(
          collection(db, 'clientPortals'),
          where('ownerId', '==', user.uid),
          where('studyId', '==', activeStudy.id)
        )
      );
      if (clientPortalSnaps.empty) {
        await syncClientPortal(activeStudy, activeWorkspace.name);
      }
    }
    verifyPublicSync().catch(() => {});
  }, [activeStudy?.id, user]);

  // Preview Mode renders the RespondentPortal directly in simulation mode
  if (previewMode && activeStudy && activeWorkspace) {
    const previewPublicStudy: PublicStudy = {
      studyId: activeStudy.id,
      workspaceId: activeStudy.workspaceId,
      ownerId: activeStudy.ownerId,
      workspaceName: activeWorkspace.name,
      title: activeStudy.title,
      status: activeStudy.status,
      startDate: activeStudy.startDate,
      endDate: activeStudy.endDate,
      language: activeStudy.language || 'en',
      pilotMode: Boolean(activeStudy.pilotMode),
      privacyConfig: activeStudy.privacyConfig,
      screeningQuestions: activeStudy.screeningQuestions,
      surveyQuestions: activeStudy.surveyQuestions,
      interviewGuide: activeStudy.interviewGuide,
    };
    return (
      <RespondentPortal
        previewStudy={previewPublicStudy}
        onExitToAdmin={() => setPreviewMode(false)}
      />
    );
  }

  if (user && loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-12 text-sm text-slate-600">
        Loading your multi-tenant research workspaces...
      </div>
    );
  }

  if (user && effectiveWorkspaces.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-14">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleBootstrapCompanyWorkspace(initClientName, initClientRegime);
          }}
          className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-6"
        >
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-700">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-600" />
            Live Firestore Database Connected ({user.email})
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Set Up Your Live Client Workspace
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your database is connected and ready. Create a clean workspace for your client session, or save the sample studies into Firestore to test first.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Client / Organization Name
              </label>
              <input
                type="text"
                value={initClientName}
                onChange={(e) => setInitClientName(e.target.value)}
                placeholder="e.g. Acme Holdings"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Territory / Privacy
              </label>
              <select
                value={initClientRegime}
                onChange={(e) => setInitClientRegime(e.target.value as PrivacyRegime)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              >
                {TERRITORY_OPTIONS.map((opt) => (
                  <option key={opt.regime} value={opt.regime}>
                    {opt.territoryLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              {saving ? 'Creating Workspace...' : 'Create Live Client Workspace'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveCurrentBundleToFirestore}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-blue-700" />
              Save Sample Studies to Database
            </button>
          </div>
        </form>
      </div>
    );
  }

  const scheduleInfo = activeStudy
    ? evaluateStudySchedule(activeStudy, {
        responseCount: overviewQuant?.screenedInCount ?? 0,
        targetN: activeStudy.samplingPlan?.quantTargetN,
      })
    : null;

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {!user ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-amber-950">
            <strong>Offline Demo Sandbox (Not Saved to Database)</strong> · Sample data only. Sign in with Google to save live workspaces, studies, and client responses to Firestore.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {onExitDemoSandbox && (
              <button
                type="button"
                onClick={onExitDemoSandbox}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                Exit Sandbox
              </button>
            )}
            {onResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap cursor-pointer"
              >
                Reset
              </button>
            )}
            {onSignIn && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
              >
                Go Live · Sign In
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-emerald-200 rounded-xl px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <span>
              <strong className="text-slate-900">
                {userRole === 'admin' ? 'Platform Admin Studio' : 'Researcher Studio'}
              </strong>{' '}
              · {user.email} · Live Firestore Connected
            </span>
          </div>
          {saving && (
            <span className="text-xs font-mono text-blue-700 shrink-0">Saving to database...</span>
          )}
        </div>
      )}

      {actionError && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-5 py-3 flex items-center justify-between gap-4 text-xs text-red-900">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-8">
      {/* Left Multi-Tenant Workspace & Study Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tenant Workspace</span>
            <button
              type="button"
              onClick={() => setShowNewWorkspace((v) => !v)}
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              New
            </button>
          </div>

          <select
            value={effectiveWorkspaceId}
            onChange={(e) => {
              setActiveWorkspaceId(e.target.value);
              setActiveStudyId('');
            }}
            className="w-full px-3 py-2 text-sm font-medium bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          >
            {effectiveWorkspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>

          {activeWorkspace && (
            <div className="space-y-2 pt-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{activeWorkspace.industry}</span>
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] font-medium text-slate-500 mb-1">
                  <MapPin className="w-3 h-3" />
                  Territory / Privacy
                </label>
                <select
                  value={activeWorkspace.defaultPrivacyRegime}
                  onChange={(e) => handleWorkspaceTerritoryChange(e.target.value as PrivacyRegime)}
                  className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  {TERRITORY_OPTIONS.map((opt) => (
                    <option key={opt.regime} value={opt.regime}>
                      {opt.territoryLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                  Logo Option
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['blue', 'green'] as BrandLogoOption[]).map((opt) => {
                    const active = logoOption === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => onSelectLogoOption(opt)}
                        className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-50/70 border-blue-700'
                            : 'bg-white border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <img
                          src={BRAND_LOGO_ASSETS[opt].src}
                          alt={`KENDAKE ${BRAND_LOGO_ASSETS[opt].label}`}
                          referrerPolicy="no-referrer"
                          className="h-5 w-auto object-contain"
                        />
                        <span className="text-[10px] font-medium text-slate-700">
                          {BRAND_LOGO_ASSETS[opt].label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {showNewWorkspace && (
            <form onSubmit={handleCreateWorkspace} className="pt-3 border-t border-slate-200 space-y-2.5">
              <input
                type="text"
                required
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                placeholder="Organization name"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={newWsIndustry}
                onChange={(e) => setNewWsIndustry(e.target.value)}
                placeholder="Industry"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
              <select
                value={newWsRegime}
                onChange={(e) => setNewWsRegime(e.target.value as PrivacyRegime)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
              >
                {TERRITORY_OPTIONS.map((opt) => (
                  <option key={opt.regime} value={opt.regime}>
                    {opt.territoryLabel}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
              >
                Create Tenant
              </button>
            </form>
          )}
        </div>

        {/* Studies List */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Studies</span>
            <button
              type="button"
              onClick={() => setShowNewStudyModal(true)}
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Study
            </button>
          </div>

          {workspaceStudies.length === 0 ? (
            <div className="py-4 text-center space-y-3">
              <p className="text-xs text-slate-500">No studies in this tenant yet.</p>
              <button
                type="button"
                onClick={() => setShowNewStudyModal(true)}
                className="w-full py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
              >
                Initialize First Study
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {workspaceStudies.map((s) => {
                const isSelected = activeStudy?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveStudyId(s.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/70 border-blue-700 text-slate-900'
                        : 'bg-white border-transparent hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <p className="text-xs font-semibold line-clamp-2">{s.title}</p>
                    <p className="text-[11px] text-slate-500 mt-1 font-mono">
                      {s.status} · {s.privacyConfig.regime} · {(s.language || 'en').toUpperCase()}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Main Viewport */}
      <main className="flex-1 min-w-0 space-y-6">
        {!activeStudy ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Select or Create a Study</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Choose from the corporate research template library or generate custom mixed-methods instruments.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowNewStudyModal(true)}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                New Study
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Study Contextual Header Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                  <span>{activeWorkspace?.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeStudy.clientName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{activeStudy.privacyConfig.regime}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{scheduleInfo?.label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{effectiveSubmissions.length} submissions</span>
                </div>
                <h1 className="text-xl font-bold text-slate-900 truncate">{activeStudy.title}</h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={activeStudy.status}
                  onChange={(e) => handleStatusChange(e.target.value as StudyStatus)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                  aria-label="Study publication status"
                >
                  <option value="draft">Status: Draft</option>
                  <option value="active">Status: Active (Live)</option>
                  <option value="closed">Status: Closed</option>
                </select>

                <button
                  type="button"
                  onClick={() => setPreviewMode(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview Mode
                </button>

                <button
                  type="button"
                  onClick={() => setShowShareModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share Questionnaire
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab('analysis')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Results & PDF
                </button>

                <button
                  type="button"
                  onClick={() => onOpenRespondentStudy(activeStudy.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Questionnaire
                </button>
              </div>
            </div>

            {justCreatedStudyId === activeStudy.id && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950">
                <span>
                  <strong>Questionnaire Ready:</strong> Questions are loaded and active. Review or edit them in Questions, or share the direct client link right now.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowShareModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Questionnaire
                  </button>
                  <button
                    type="button"
                    onClick={() => setJustCreatedStudyId(null)}
                    className="px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* Sub-Navigation Segmented Control (No Privacy menu) */}
            <div
              role="tablist"
              className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'instruments', label: 'Questions' },
                  { id: 'responses', label: `Responses (${effectiveSubmissions.length})` },
                  { id: 'analysis', label: 'Results & PDF' },
                  { id: 'quality', label: 'Quality Check' },
                  { id: 'audit', label: `Audit Trail (${effectiveAuditLogs.length})` },
                ] as { id: AdminTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Views */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {overviewQuant && (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="bg-white border border-slate-200 rounded-xl p-5">
                        <p className="text-xs text-slate-500">Qualified Responses</p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {overviewQuant.screenedInCount}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          Goal: {activeStudy.samplingPlan.quantTargetN}
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-5">
                        <p className="text-xs text-slate-500">Total Questions</p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {activeStudy.surveyQuestions.length + activeStudy.interviewGuide.length}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          {activeStudy.surveyQuestions.length} survey · {activeStudy.interviewGuide.length} open Q&amp;A
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-5">
                        <p className="text-xs text-slate-500">Sentiment Analyzed</p>
                        <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                          {effectiveSubmissions.filter((s) => Boolean(s.sentimentLabel)).length}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          {effectiveSubmissions.filter((s) => s.sentimentLabel === 'positive').length} positive ·{' '}
                          {effectiveSubmissions.filter((s) => s.sentimentLabel === 'negative').length} negative
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-5">
                        <p className="text-xs text-slate-500">Territory &amp; Privacy</p>
                        <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                          {activeStudy.privacyConfig.regime}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          {activeStudy.privacyConfig.retentionDays}-day retention · {(activeStudy.language || 'en').toUpperCase()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <h2 className="text-sm font-semibold text-slate-900">Summary Charts</h2>
                      <button
                        type="button"
                        onClick={() => onSelectTab('analysis')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Results & PDF
                      </button>
                    </div>

                    <DataSummaryCharts
                      study={activeStudy}
                      submissions={effectiveSubmissions}
                      quant={overviewQuant}
                      compact
                    />
                  </>
                )}

                {/* Study Territory, Schedule & Language Settings */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-slate-900">Study Settings</h2>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowMethodsWizard(true)}
                        className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        Study Design Guide
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowNoticeEditor((v) => !v)}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                      >
                        {showNoticeEditor ? 'Hide notice options' : 'Customize consent notice'}
                      </button>
                      {settingsSaved && (
                        <span className="text-xs font-medium text-emerald-700">Saved</span>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveStudySettings}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
                      >
                        Save Settings
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        Territory / Privacy
                      </label>
                      <select
                        value={editRegime}
                        onChange={(e) => handleStudyTerritorySelect(e.target.value as PrivacyRegime)}
                        className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
                      >
                        {TERRITORY_OPTIONS.map((opt) => (
                          <option key={opt.regime} value={opt.regime}>
                            {opt.territoryLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                        <Globe className="w-3.5 h-3.5 text-slate-500" />
                        Language
                      </label>
                      <select
                        value={editLanguage}
                        onChange={(e) => setEditLanguage(e.target.value as StudyLanguage)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={editStartDate}
                        onChange={(e) => setEditStartDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        End Date
                      </label>
                      <input
                        type="date"
                        value={editEndDate}
                        onChange={(e) => setEditEndDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Target Responses Cap
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={editTargetN}
                        onChange={(e) => setEditTargetN(Math.max(1, Number(e.target.value) || 60))}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {showNoticeEditor && editPrivacyDraft && (
                    <div className="pt-4 border-t border-slate-200 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Organization / Controller
                          </label>
                          <input
                            type="text"
                            value={editPrivacyDraft.dataControllerName}
                            onChange={(e) =>
                              setEditPrivacyDraft({
                                ...editPrivacyDraft,
                                dataControllerName: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Contact Email
                          </label>
                          <input
                            type="email"
                            value={editPrivacyDraft.contactEmail}
                            onChange={(e) =>
                              setEditPrivacyDraft({
                                ...editPrivacyDraft,
                                contactEmail: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Retention (Days)
                          </label>
                          <input
                            type="number"
                            min={30}
                            max={1825}
                            value={editPrivacyDraft.retentionDays}
                            onChange={(e) =>
                              setEditPrivacyDraft({
                                ...editPrivacyDraft,
                                retentionDays: Math.max(30, Number(e.target.value) || 365),
                              })
                            }
                            className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-5 text-xs text-slate-700">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editPrivacyDraft.anonymizeResponses}
                            onChange={(e) =>
                              setEditPrivacyDraft({
                                ...editPrivacyDraft,
                                anonymizeResponses: e.target.checked,
                                collectOptionalEmail: e.target.checked
                                  ? false
                                  : editPrivacyDraft.collectOptionalEmail,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-blue-700"
                          />
                          Anonymous tokens
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editPrivacyDraft.collectRespondentRole}
                            onChange={(e) =>
                              setEditPrivacyDraft({
                                ...editPrivacyDraft,
                                collectRespondentRole: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-blue-700"
                          />
                          Ask role
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editPrivacyDraft.collectCompanySize}
                            onChange={(e) =>
                              setEditPrivacyDraft({
                                ...editPrivacyDraft,
                                collectCompanySize: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-blue-700"
                          />
                          Ask company size
                        </label>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          Consent Notice Text
                        </label>
                        <textarea
                          rows={3}
                          value={editPrivacyDraft.consentText}
                          onChange={(e) =>
                            setEditPrivacyDraft({
                              ...editPrivacyDraft,
                              consentText: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <h2 className="text-base font-semibold text-slate-900">Objective</h2>
                    <p className="text-sm text-slate-700 leading-relaxed">{activeStudy.goal}</p>
                    <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                      {activeStudy.decisionContext}
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <h2 className="text-base font-semibold text-slate-900">Research Questions</h2>
                    <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                      {activeStudy.researchQuestions.map((rq, idx) => (
                        <li key={idx}>{rq}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'instruments' && (
              <InstrumentEditor
                key={activeStudy.id}
                study={activeStudy}
                saving={saving}
                onSaveInstruments={handleSaveInstruments}
                onOpenShare={() => setShowShareModal(true)}
                onTogglePilotMode={handleTogglePilotMode}
              />
            )}

            {activeTab === 'responses' && (
              <ResponsesPanel
                study={activeStudy}
                submissions={effectiveSubmissions}
                importedQualText={importedQualTextByStudy[activeStudy.id] ?? ''}
                onUpdateImportedQualText={(txt) =>
                  setImportedQualTextByStudy((prev) => ({ ...prev, [activeStudy.id]: txt }))
                }
                onTagSubmission={handleTagSubmission}
                onRedactSubmission={handleRedactSubmission}
                onDeleteSubmission={handleDeleteSubmission}
                onPurgeExpiredSubmissions={handlePurgeExpiredSubmissions}
                onImportCsvSubmissions={handleImportCsvSubmissions}
                onAttachAudioTranscript={handleAttachAudioTranscript}
                onAuditExportCsv={() =>
                  recordAudit(
                    'data_exported',
                    `Exported raw anonymized CSV (${effectiveSubmissions.length} records)`,
                    activeStudy
                  )
                }
              />
            )}

            {activeTab === 'analysis' && (
              <AnalysisWorkbench
                study={activeStudy}
                submissions={effectiveSubmissions}
                importedQualText={importedQualTextByStudy[activeStudy.id] ?? ''}
                latestReport={effectiveAnalyses[effectiveAnalyses.length - 1] ?? null}
                logoSrc={BRAND_LOGO_ASSETS[logoOption].src}
                savingQual={saving}
                onSaveReport={handleSaveAnalysisReport}
                onSaveSentimentResults={handleSaveSentimentResults}
                onUpdateQualitativeRigor={handleUpdateQualitativeRigor}
                onAuditAction={(action, summary) => recordAudit(action, summary, activeStudy)}
                onOpenGlossary={onOpenGlossary}
              />
            )}

            {activeTab === 'quality' && (
              <QualityCheckCenter
                study={activeStudy}
                submissions={effectiveSubmissions}
                saving={saving}
                onTogglePilotMode={handleTogglePilotMode}
                onOpenQuestions={() => onSelectTab('instruments')}
                onOpenMethodsWizard={() => setShowMethodsWizard(true)}
                onOpenGlossary={onOpenGlossary}
              />
            )}

            {activeTab === 'audit' && activeWorkspace && (
              <AuditTrailPanel logs={effectiveAuditLogs} workspaceName={activeWorkspace.name} />
            )}
          </>
        )}
      </main>
      </div>

      {showNewStudyModal && activeWorkspace && (
        <NewStudyModal
          workspaceName={activeWorkspace.name}
          defaultRegime={activeWorkspace.defaultPrivacyRegime}
          onClose={() => setShowNewStudyModal(false)}
          onCreateFromTemplate={handleCreateStudyFromTemplate}
          onCreateFromAi={handleCreateGeneratedStudy}
        />
      )}

      {showMethodsWizard && activeStudy && (
        <MethodsWizardModal
          study={activeStudy}
          saving={saving}
          onApplyMethodology={handleUpdateMethodology}
          onOpenGlossary={onOpenGlossary}
          onClose={() => setShowMethodsWizard(false)}
        />
      )}

      {showShareModal && activeStudy && activeWorkspace && (
        <ShareStudyModal
          study={activeStudy}
          workspaceName={activeWorkspace.name}
          saving={saving}
          onActivateStudy={async () => {
            await handleStatusChange('active');
          }}
          onOpenStandalonePortal={() => onOpenRespondentStudy(activeStudy.id)}
          onOpenClientPortal={
            onOpenClientStudy ? () => onOpenClientStudy(activeStudy.id) : undefined
          }
          onUpdateClientAccess={handleUpdateClientAccess}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </div>
  );
}

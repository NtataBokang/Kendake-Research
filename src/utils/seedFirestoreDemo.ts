import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createInitialDemoBundle, type DemoBundle } from '../data/demoDataset';
import { buildClientPortalPayload } from './clientPortalSync';
import type { AnalysisReport, Study, Submission } from '../types/research';

export async function seedBundleToFirestore(
  user: User,
  sourceBundle?: DemoBundle
): Promise<{
  firstWorkspaceId: string;
  firstStudyId: string;
}> {
  const bundle = sourceBundle ?? createInitialDemoBundle(user.uid);
  const suffix = Date.now().toString(36);

  const wsIdMap = new Map<string, string>();
  const wsNameMap = new Map<string, string>();
  const studyIdMap = new Map<string, string>();

  for (let i = 0; i < bundle.workspaces.length; i++) {
    const ws = bundle.workspaces[i];
    const nextId = `ws_${suffix}_${i}`;
    const cleanName = ws.name.replace(/\s*\(Demo\)$/, '').trim().slice(0, 120) || 'Client Workspace';
    wsIdMap.set(ws.id, nextId);
    wsNameMap.set(ws.id, cleanName);

    try {
      await setDoc(doc(db, 'workspaces', nextId), {
        name: cleanName.length >= 2 ? cleanName : `${cleanName} Co`,
        industry: (ws.industry || 'Corporate Brand').slice(0, 100),
        defaultPrivacyRegime: ws.defaultPrivacyRegime,
        dataControllerName: (ws.dataControllerName || cleanName).slice(0, 140),
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `workspaces/${nextId}`);
    }
  }

  for (let i = 0; i < bundle.studies.length; i++) {
    const st = bundle.studies[i];
    const nextWsId = wsIdMap.get(st.workspaceId);
    const nextWsName = wsNameMap.get(st.workspaceId);
    if (!nextWsId || !nextWsName) continue;
    const nextStudyId = `study_${suffix}_${i}`;
    studyIdMap.set(st.id, nextStudyId);

    const safeTitle = (st.title || 'Corporate Research Study').trim().slice(0, 160);
    const safeClient = (st.clientName || nextWsName).trim().slice(0, 120);
    const hasSubs = bundle.submissions.some((s) => s.studyId === st.id);
    const initialPublicStatus = hasSubs && st.status !== 'active' ? 'active' : st.status;

    try {
      await setDoc(doc(db, 'studies', nextStudyId), {
        workspaceId: nextWsId,
        ownerId: user.uid,
        title: safeTitle.length >= 3 ? safeTitle : `${safeTitle} Study`,
        clientName: safeClient || 'Client',
        status: st.status,
        startDate: (st.startDate || '').slice(0, 32),
        endDate: (st.endDate || '').slice(0, 32),
        language: st.language || 'en',
        goal: (st.goal || '').slice(0, 1000),
        decisionContext: (st.decisionContext || '').slice(0, 1000),
        mixedMethodsDesign: (st.mixedMethodsDesign || '').slice(0, 1200),
        samplingPlan: st.samplingPlan,
        researchQuestions: (st.researchQuestions || []).slice(0, 10),
        privacyConfig: st.privacyConfig,
        screeningQuestions: (st.screeningQuestions || []).slice(0, 20),
        surveyQuestions: (st.surveyQuestions || []).slice(0, 50),
        interviewGuide: (st.interviewGuide || []).slice(0, 30),
        collectionPlan: st.collectionPlan,
        analysisPlan: st.analysisPlan,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'publicStudies', nextStudyId), {
        studyId: nextStudyId,
        workspaceId: nextWsId,
        ownerId: user.uid,
        workspaceName: nextWsName,
        title: safeTitle.length >= 3 ? safeTitle : `${safeTitle} Study`,
        status: initialPublicStatus,
        startDate: (st.startDate || '').slice(0, 32),
        endDate: (st.endDate || '').slice(0, 32),
        language: st.language || 'en',
        privacyConfig: st.privacyConfig,
        screeningQuestions: (st.screeningQuestions || []).slice(0, 20),
        surveyQuestions: (st.surveyQuestions || []).slice(0, 50),
        interviewGuide: (st.interviewGuide || []).slice(0, 30),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `studies/${nextStudyId}`);
    }
  }

  for (let i = 0; i < bundle.submissions.length; i++) {
    const sub = bundle.submissions[i];
    const nextStudyId = studyIdMap.get(sub.studyId);
    if (!nextStudyId) continue;
    const nextSubId = `sub_${suffix}_${i}`;

    try {
      await setDoc(doc(db, 'publicStudies', nextStudyId, 'submissions', nextSubId), {
        studyId: nextStudyId,
        ownerId: user.uid,
        participantToken: (sub.participantToken || `KR-${i + 1}`).slice(0, 64),
        consentAccepted: true,
        aiProcessingConsent: sub.aiProcessingConsent ?? true,
        retentionDays: sub.retentionDays ?? 365,
        privacyRegime: sub.privacyRegime,
        consentVersion: (sub.consentVersion || 'v1.0').slice(0, 40),
        screenedIn: Boolean(sub.screenedIn),
        respondentMeta: sub.respondentMeta || {},
        quantAnswers: sub.quantAnswers || {},
        qualResponses: (sub.qualResponses || []).slice(0, 30),
        assignedCodes: [],
        ...(sub.sentimentLabel ? { sentimentLabel: sub.sentimentLabel } : {}),
        ...(typeof sub.sentimentScore === 'number'
          ? { sentimentScore: Math.max(-1, Math.min(1, sub.sentimentScore)) }
          : {}),
        ...(sub.sentimentSummary ? { sentimentSummary: sub.sentimentSummary.slice(0, 500) } : {}),
        ...(sub.audioTranscripts ? { audioTranscripts: sub.audioTranscripts.slice(0, 20) } : {}),
        redacted: false,
        createdAt: serverTimestamp(),
      });

      if (sub.assignedCodes.length > 0 || sub.redacted) {
        await updateDoc(doc(db, 'publicStudies', nextStudyId, 'submissions', nextSubId), {
          assignedCodes: sub.assignedCodes.slice(0, 50),
          redacted: Boolean(sub.redacted),
        });
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `publicStudies/${nextStudyId}/submissions/${nextSubId}`
      );
    }
  }

  // Restore non-active publicStudy status if temporarily active for submission seeding
  for (let i = 0; i < bundle.studies.length; i++) {
    const st = bundle.studies[i];
    const nextStudyId = studyIdMap.get(st.id);
    const hasSubs = bundle.submissions.some((s) => s.studyId === st.id);
    if (nextStudyId && hasSubs && st.status !== 'active') {
      try {
        await updateDoc(doc(db, 'publicStudies', nextStudyId), {
          status: st.status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `publicStudies/${nextStudyId}`);
      }
    }
  }

  for (let i = 0; i < bundle.analyses.length; i++) {
    const ana = bundle.analyses[i];
    const nextStudyId = studyIdMap.get(ana.studyId);
    if (!nextStudyId) continue;
    const nextAnaId = `ana_${suffix}_${i}`;
    try {
      await setDoc(doc(db, 'studies', nextStudyId, 'analyses', nextAnaId), {
        studyId: nextStudyId,
        ownerId: user.uid,
        submissionCount: ana.submissionCount,
        codebook: (ana.codebook || []).slice(0, 100),
        themes: (ana.themes || []).slice(0, 50),
        insights: (ana.insights || []).slice(0, 50),
        assumptions: (ana.assumptions || []).slice(0, 50),
        missingDataNotes: (ana.missingDataNotes || []).slice(0, 50),
        limitations: (ana.limitations || []).slice(0, 50),
        nextSteps: (ana.nextSteps || []).slice(0, 50),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `studies/${nextStudyId}/analyses/${nextAnaId}`
      );
    }
  }

  for (let i = 0; i < bundle.studies.length; i++) {
    const st = bundle.studies[i];
    const nextStudyId = studyIdMap.get(st.id);
    const nextWsId = wsIdMap.get(st.workspaceId);
    const nextWsName = wsNameMap.get(st.workspaceId);
    if (!nextStudyId || !nextWsId || !nextWsName) continue;

    const seededStudy: Study = {
      ...st,
      id: nextStudyId,
      workspaceId: nextWsId,
      ownerId: user.uid,
    };
    const studySubs: Submission[] = bundle.submissions
      .filter((s) => s.studyId === st.id)
      .map((s) => ({ ...s, studyId: nextStudyId, ownerId: user.uid }));
    const studyAnas: AnalysisReport[] = bundle.analyses
      .filter((a) => a.studyId === st.id)
      .map((a) => ({ ...a, studyId: nextStudyId, ownerId: user.uid }));
    const latestReport = studyAnas[studyAnas.length - 1] ?? null;

    const portalPayload = buildClientPortalPayload({
      study: seededStudy,
      workspaceName: nextWsName,
      submissions: studySubs,
      latestReport,
    });

    try {
      await setDoc(doc(db, 'clientPortals', nextStudyId), {
        ...portalPayload,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `clientPortals/${nextStudyId}`);
    }
  }

  for (let i = 0; i < bundle.auditLogs.length; i++) {
    const log = bundle.auditLogs[i];
    const nextWsId = wsIdMap.get(log.workspaceId);
    if (!nextWsId) continue;
    const nextStudyId = log.studyId ? studyIdMap.get(log.studyId) : undefined;
    const nextLogId = `log_${suffix}_${i}`;
    try {
      await setDoc(doc(db, 'workspaces', nextWsId, 'auditLogs', nextLogId), {
        workspaceId: nextWsId,
        ...(nextStudyId ? { studyId: nextStudyId, studyTitle: (log.studyTitle || '').slice(0, 160) } : {}),
        ownerId: user.uid,
        actorEmail: (user.email || log.actorEmail).slice(0, 160),
        action: log.action,
        summary: (log.summary || 'Action logged').slice(0, 500),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `workspaces/${nextWsId}/auditLogs/${nextLogId}`
      );
    }
  }

  return {
    firstWorkspaceId: wsIdMap.get(bundle.workspaces[0]?.id) || '',
    firstStudyId: studyIdMap.get(bundle.studies[0]?.id) || '',
  };
}

export async function seedDemoBundleToFirestore(user: User): Promise<{
  firstWorkspaceId: string;
  firstStudyId: string;
}> {
  return seedBundleToFirestore(user, createInitialDemoBundle(user.uid));
}

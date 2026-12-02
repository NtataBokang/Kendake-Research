import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { AuditAction } from '../types/research';

export async function logAuditEvent(params: {
  workspaceId: string;
  ownerId: string;
  actorEmail: string;
  action: AuditAction;
  summary: string;
  studyId?: string;
  studyTitle?: string;
}): Promise<void> {
  const logId = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'workspaces', params.workspaceId, 'auditLogs', logId), {
      workspaceId: params.workspaceId,
      ...(params.studyId ? { studyId: params.studyId } : {}),
      ...(params.studyTitle ? { studyTitle: params.studyTitle } : {}),
      ownerId: params.ownerId,
      actorEmail: params.actorEmail || 'admin',
      action: params.action,
      summary: params.summary.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

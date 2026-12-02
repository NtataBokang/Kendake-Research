import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { BarChart3, ClipboardList, ShieldCheck, UserCheck } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  createInitialDemoBundle,
  studyToPublicStudy,
  type DemoBundle,
} from './data/demoDataset';
import { buildClientPortalPayload } from './utils/clientPortalSync';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar, type AdminTab, type AppRoute } from './components/TopBar';
import { AdminDashboard } from './components/AdminDashboard';
import { RespondentPortal } from './components/RespondentPortal';
import { ClientPortal } from './components/ClientPortal';
import { GlossaryModal } from './components/GlossaryModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import type {
  AccountRole,
  ClientPortalSnapshot,
  Submission,
} from './types/research';

export type BrandLogoOption = 'blue' | 'green';

export const BRAND_LOGO_ASSETS: Record<BrandLogoOption, { label: string; src: string }> = {
  blue: {
    label: 'Blue',
    src: '/assets/aistudio/KENDAKE_1_277c2ee7.png',
  },
  green: {
    label: 'Green',
    src: '/assets/aistudio/KENDAKE_2_65d84992.png',
  },
};

const PLATFORM_ADMIN_EMAIL = 'ntatabokang@gmail.com';

function AppShell() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialStudyId = urlParams.get('study');
  const initialClientStudyId = urlParams.get('clientStudy');

  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<AccountRole | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [demoSandboxOpen, setDemoSandboxOpen] = useState(false);
  const [demoBundle, setDemoBundle] = useState<DemoBundle>(() => createInitialDemoBundle());
  const [logoOption, setLogoOption] = useState<BrandLogoOption>('blue');
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState<string | null>(null);

  const [route, setRoute] = useState<AppRoute>(
    initialStudyId ? 'respondent' : initialClientStudyId ? 'client' : 'admin'
  );
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [respondentStudyId, setRespondentStudyId] = useState<string | null>(initialStudyId);
  const [clientStudyId, setClientStudyId] = useState<string | null>(initialClientStudyId);

  const pendingRoleRef = useRef<'researcher' | 'client'>(
    initialClientStudyId ? 'client' : 'researcher'
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!nextUser) {
        setUser(null);
        setUserRole(null);
        setAuthReady(true);
        return;
      }

      setDemoSandboxOpen(false);
      let resolvedRole: AccountRole =
        pendingRoleRef.current === 'client' ? 'client' : 'researcher';

      try {
        const isPrimaryAdmin =
          nextUser.email?.toLowerCase() === PLATFORM_ADMIN_EMAIL &&
          nextUser.emailVerified;

        let isRegisteredAdmin = false;
        if (!isPrimaryAdmin) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
            isRegisteredAdmin = adminSnap.exists();
          } catch {
            isRegisteredAdmin = false;
          }
        }

        if (isPrimaryAdmin || isRegisteredAdmin) {
          resolvedRole = 'admin';
        } else {
          const profileRef = doc(db, 'userProfiles', nextUser.uid);
          const profileSnap = await getDoc(profileRef);
          if (profileSnap.exists()) {
            const data = profileSnap.data();
            resolvedRole = data.accountType === 'client' ? 'client' : 'researcher';
          } else {
            const defaultType =
              pendingRoleRef.current === 'client' ? 'client' : 'researcher';
            try {
              await setDoc(profileRef, {
                uid: nextUser.uid,
                email: (nextUser.email || '').trim().toLowerCase(),
                displayName: (
                  nextUser.displayName ||
                  nextUser.email ||
                  'Research User'
                ).slice(0, 120),
                accountType: defaultType,
                organization: '',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              handleFirestoreError(
                err,
                OperationType.CREATE,
                `userProfiles/${nextUser.uid}`
              );
            }
            resolvedRole = defaultType;
          }
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to resolve user access role.'
        );
      }

      setUser(nextUser);
      setUserRole(resolvedRole);
      setAuthReady(true);

      setRoute((prevRoute) => {
        if (prevRoute === 'respondent') return prevRoute;
        if (resolvedRole === 'client' || pendingRoleRef.current === 'client') {
          return 'client';
        }
        return prevRoute;
      });
    });

    return () => unsub();
  }, []);

  async function handleSignIn(intendedRole: 'researcher' | 'client' = 'researcher') {
    pendingRoleRef.current = intendedRole;
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setDemoSandboxOpen(false);
      if (intendedRole === 'client') {
        setRoute('client');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    }
  }

  async function handleAuthAction() {
    if (user) {
      await signOut(auth);
      setDemoSandboxOpen(false);
      setUserRole(null);
      if (route === 'admin') {
        setRoute('admin');
      }
    } else {
      await handleSignIn(route === 'client' ? 'client' : 'researcher');
    }
  }

  async function handleSwitchToResearcher() {
    if (user && userRole === 'client') {
      const profileRef = doc(db, 'userProfiles', user.uid);
      try {
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          await updateDoc(profileRef, {
            accountType: 'researcher',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(profileRef, {
            uid: user.uid,
            email: (user.email || '').trim().toLowerCase(),
            displayName: (
              user.displayName ||
              user.email ||
              'Research User'
            ).slice(0, 120),
            accountType: 'researcher',
            organization: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        setUserRole('researcher');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `userProfiles/${user.uid}`);
      }
    }
    window.history.replaceState({}, '', '/');
    setClientStudyId(null);
    setRoute('admin');
  }

  const demoPublicStudies = useMemo(() => {
    if (user || !demoSandboxOpen) return [];
    const wsNameMap = new Map(demoBundle.workspaces.map((w) => [w.id, w.name]));
    return demoBundle.studies
      .filter((s) => s.status === 'active')
      .map((s) => studyToPublicStudy(s, wsNameMap.get(s.workspaceId) || s.clientName));
  }, [user, demoSandboxOpen, demoBundle.workspaces, demoBundle.studies]);

  const demoClientPortals = useMemo<ClientPortalSnapshot[]>(() => {
    if (user || !demoSandboxOpen) return [];
    const wsNameMap = new Map(demoBundle.workspaces.map((w) => [w.id, w.name]));
    return demoBundle.studies.map((s) => {
      const subs = demoBundle.submissions.filter((sub) => sub.studyId === s.id);
      const anas = demoBundle.analyses.filter((a) => a.studyId === s.id);
      const latestReport = anas[anas.length - 1] ?? null;
      return buildClientPortalPayload({
        study: s,
        workspaceName: wsNameMap.get(s.workspaceId) || s.clientName,
        submissions: subs,
        latestReport,
      });
    });
  }, [user, demoSandboxOpen, demoBundle]);

  function handleSubmitDemo(studyId: string, submission: Submission) {
    setDemoBundle((prev) => ({
      ...prev,
      submissions: [...prev.submissions, submission],
      auditLogs: [
        ...prev.auditLogs,
        {
          id: `log_demo_${Date.now().toString(36)}`,
          workspaceId:
            prev.studies.find((s) => s.id === studyId)?.workspaceId ||
            prev.workspaces[0]?.id ||
            'ws_demo_apex',
          studyId,
          studyTitle: prev.studies.find((s) => s.id === studyId)?.title,
          ownerId: 'demo_workspace_owner',
          actorEmail: `respondent:${submission.participantToken}`,
          action: 'study_settings_updated',
          summary: `Respondent submitted sandbox response ${submission.participantToken}`,
          createdAt: submission.createdAt,
        },
      ],
    }));
  }

  function handleDeleteDemoSubmission(studyId: string, submissionId: string) {
    setDemoBundle((prev) => ({
      ...prev,
      submissions: prev.submissions.filter(
        (sub) => !(sub.studyId === studyId && sub.id === submissionId)
      ),
      auditLogs: [
        ...prev.auditLogs,
        {
          id: `log_demo_${Date.now().toString(36)}`,
          workspaceId:
            prev.studies.find((s) => s.id === studyId)?.workspaceId ||
            prev.workspaces[0]?.id ||
            'ws_demo_apex',
          studyId,
          studyTitle: prev.studies.find((s) => s.id === studyId)?.title,
          ownerId: 'demo_workspace_owner',
          actorEmail: 'respondent:self-service',
          action: 'record_erased',
          summary: `Respondent self-deleted sandbox submission ${submissionId}`,
          createdAt: { seconds: Math.floor(Date.now() / 1000), toDate: () => new Date() },
        },
      ],
    }));
  }

  const isStandaloneQuestionnaire = route === 'respondent' && Boolean(respondentStudyId);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {!isStandaloneQuestionnaire ? (
        <TopBar
          route={route}
          activeTab={activeTab}
          user={user}
          userRole={userRole}
          logoSrc={BRAND_LOGO_ASSETS[logoOption].src}
          onSelectRoute={(r) => {
            if (r === 'respondent') {
              window.history.replaceState({}, '', '/');
              setRespondentStudyId(null);
            } else if (r === 'admin') {
              if (userRole === 'client') {
                setRoute('client');
                return;
              }
              window.history.replaceState({}, '', '/');
              setRespondentStudyId(null);
              setClientStudyId(null);
            }
            setRoute(r);
          }}
          onSelectTab={setActiveTab}
          onAuthAction={handleAuthAction}
        />
      ) : (
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-3xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
            <img
              src={BRAND_LOGO_ASSETS[logoOption].src}
              alt="K E N D A K E"
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain"
            />
            <span className="text-[11px] font-mono text-slate-500">
              Confidential Research Questionnaire
            </span>
          </div>
        </header>
      )}

      {authError && (
        <div className="max-w-[1440px] w-full mx-auto px-6 pt-4">
          <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-4">
            <span>Sign-in error: {authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {route === 'respondent' ? (
          <RespondentPortal
            initialStudyId={respondentStudyId}
            standaloneMode={isStandaloneQuestionnaire}
            demoStudies={demoPublicStudies}
            onSubmitDemo={demoSandboxOpen ? handleSubmitDemo : undefined}
            onDeleteDemo={demoSandboxOpen ? handleDeleteDemoSubmission : undefined}
            onExitToAdmin={
              isStandaloneQuestionnaire || userRole === 'client'
                ? undefined
                : () => {
                    window.history.replaceState({}, '', '/');
                    setRespondentStudyId(null);
                    setRoute('admin');
                  }
            }
            onDiscoverApp={() => {
              window.history.replaceState({}, '', '/');
              setRespondentStudyId(null);
              setRoute(userRole === 'client' ? 'client' : 'admin');
            }}
            onOpenGlossary={(q = '') => setGlossaryQuery(q)}
          />
        ) : !authReady ? (
          <div className="max-w-xl mx-auto px-6 py-20 text-center text-sm text-slate-500">
            Connecting to K E N D A K E...
          </div>
        ) : route === 'client' ? (
          <ClientPortal
            user={user}
            userRole={userRole}
            initialStudyId={clientStudyId}
            logoSrc={BRAND_LOGO_ASSETS[logoOption].src}
            demoPortals={demoClientPortals}
            onSignIn={() => handleSignIn('client')}
            onSwitchToResearcher={handleSwitchToResearcher}
            onOpenGlossary={(q = '') => setGlossaryQuery(q)}
            onOpenRespondentPortal={() => {
              window.history.replaceState({}, '', '/');
              setRespondentStudyId(null);
              setRoute('respondent');
            }}
          />
        ) : !user && !demoSandboxOpen ? (
          <div className="max-w-5xl mx-auto px-6 py-14">
            <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
                <img
                  src={BRAND_LOGO_ASSETS[logoOption].src}
                  alt="K E N D A K E"
                  referrerPolicy="no-referrer"
                  className="h-10 w-auto object-contain"
                />
                <span className="text-xs font-mono text-emerald-700 font-medium">
                  Firestore Live · Role-Separated Access
                </span>
              </div>

              <div className="space-y-2 max-w-2xl">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                  Mixed-Methods Brand Research Platform
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Select your workspace role below to access live studies, read-only executive client readouts, or active respondent questionnaires.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5 bg-slate-50/40">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-blue-700">
                      <UserCheck className="w-4 h-4" />
                      <span className="text-xs font-mono uppercase tracking-wider font-semibold">
                        Admin &amp; Researcher
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Research Studio
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Manage client workspaces, configure POPIA/GDPR studies, review raw respondent records, and publish insights.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSignIn('researcher')}
                    className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer transition-colors"
                  >
                    Sign In as Researcher / Admin
                  </button>
                </div>

                <div className="border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5 bg-white">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-emerald-700">
                      <BarChart3 className="w-4 h-4" />
                      <span className="text-xs font-mono uppercase tracking-wider font-semibold">
                        Client Stakeholder
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Client Read-Only Portal
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      View aggregated executive metrics, themes, and PDF readouts shared exclusively with your authorized email.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => handleSignIn('client')}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors"
                    >
                      Client Sign In with Google
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoute('client')}
                      className="w-full text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                    >
                      Open Client Portal View
                    </button>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5 bg-white">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-slate-700">
                      <ClipboardList className="w-4 h-4" />
                      <span className="text-xs font-mono uppercase tracking-wider font-semibold">
                        Survey Respondent
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Respondent Portal
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Complete an active research questionnaire directly with consent verification and anonymized tokens.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      window.history.replaceState({}, '', '/');
                      setRespondentStudyId(null);
                      setRoute('respondent');
                    }}
                    className="w-full px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                  >
                    Open Respondent Portal
                  </button>
                </div>
              </div>

              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  POPIA, GDPR &amp; CCPA consent enforced on all studies
                </span>
                <button
                  type="button"
                  onClick={() => setDemoSandboxOpen(true)}
                  className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  Open Offline Demo Sandbox
                </button>
              </div>
            </div>
          </div>
        ) : user && userRole === 'client' ? (
          <ClientPortal
            user={user}
            userRole={userRole}
            initialStudyId={clientStudyId}
            logoSrc={BRAND_LOGO_ASSETS[logoOption].src}
            demoPortals={demoClientPortals}
            onSignIn={() => handleSignIn('client')}
            onSwitchToResearcher={handleSwitchToResearcher}
            onOpenGlossary={(q = '') => setGlossaryQuery(q)}
            onOpenRespondentPortal={() => {
              window.history.replaceState({}, '', '/');
              setRespondentStudyId(null);
              setRoute('respondent');
            }}
          />
        ) : (
          <AdminDashboard
            user={user}
            userRole={userRole}
            demoBundle={demoBundle}
            onUpdateDemoBundle={setDemoBundle}
            onResetDemo={() => setDemoBundle(createInitialDemoBundle())}
            onExitDemoSandbox={() => setDemoSandboxOpen(false)}
            onSignIn={() => handleSignIn('researcher')}
            logoOption={logoOption}
            onSelectLogoOption={setLogoOption}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenGlossary={(q = '') => setGlossaryQuery(q)}
            onOpenRespondentStudy={(studyId) => {
              window.history.replaceState({}, '', `/?study=${encodeURIComponent(studyId)}`);
              setRespondentStudyId(studyId);
              setRoute('respondent');
            }}
            onOpenClientStudy={(studyId) => {
              window.history.replaceState(
                {},
                '',
                `/?clientStudy=${encodeURIComponent(studyId)}`
              );
              setClientStudyId(studyId);
              setRoute('client');
            }}
          />
        )}
      </div>

      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span>© 2026 Kendake Research System. Made in South Africa.</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowPrivacyPolicy(true)}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              Privacy &amp; POPIA Notice
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setGlossaryQuery('')}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              Index of Terms (Glossary)
            </button>
          </div>
          <span
            className="text-[11px] tracking-[0.18em] text-slate-400 uppercase"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            K E N D A K E
          </span>
        </div>
      </footer>

      {showPrivacyPolicy && (
        <PrivacyPolicyModal onClose={() => setShowPrivacyPolicy(false)} />
      )}
      {glossaryQuery !== null && (
        <GlossaryModal
          initialQuery={glossaryQuery}
          onClose={() => setGlossaryQuery(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}

import type { StudyLanguage } from '../types/research';

export interface LanguageOption {
  code: StudyLanguage;
  label: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français (French)' },
  { code: 'es', label: 'Español (Spanish)' },
  { code: 'zu', label: 'isiZulu' },
  { code: 'af', label: 'Afrikaans' },
  { code: 'de', label: 'Deutsch (German)' },
];

export interface PortalTranslations {
  portalTag: string;
  directoryTitle: string;
  directorySubtitle: string;
  beginSession: string;
  changeStudy: string;
  stepConsent: string;
  dataController: string;
  anonymization: string;
  pseudonymized: string;
  identifiableOptional: string;
  retentionLimit: string;
  days: string;
  consentCheckbox: string;
  continueEligibility: string;
  stepScreening: string;
  orgProfileTitle: string;
  roleLabel: string;
  selectRole: string;
  companySizeLabel: string;
  selectSize: string;
  industryLabel: string;
  optionalEmailLabel: string;
  back: string;
  continueSurvey: string;
  thankYouTitle: string;
  disqualifiedBody: string;
  returnStudies: string;
  stepSurvey: string;
  surveyTitle: string;
  openTextPlaceholder: string;
  continueQa: string;
  submitSurvey: string;
  stepQa: string;
  qualTitle: string;
  qualPlaceholder: string;
  probeLabel: string;
  probePlaceholder: string;
  skipAndSubmit: string;
  preparingProbe: string;
  submitting: string;
  continueBtn: string;
  nextPrompt: string;
  completeSubmit: string;
  completeTitle: string;
  completeBody: string;
  tokenLabel: string;
  scheduledNotice: string;
  endedNotice: string;
}

export const PORTAL_TRANSLATIONS: Record<StudyLanguage, PortalTranslations> = {
  en: {
    portalTag: 'Respondent Participation Portal',
    directoryTitle: 'Active Corporate Research Studies',
    directorySubtitle:
      'Select an active study below to review its data-protection notice (POPIA, GDPR, or CCPA) and share your organization’s perspective.',
    beginSession: 'Begin Session',
    changeStudy: 'Change Study',
    stepConsent: 'Step 1 of 4 · Informed Consent',
    dataController: 'Data Controller',
    anonymization: 'Anonymization',
    pseudonymized: 'Pseudonymized token only',
    identifiableOptional: 'Corporate role / optional contact',
    retentionLimit: 'Retention Limit',
    days: 'days',
    consentCheckbox:
      'I have read the privacy notice above and voluntarily consent to participate in this corporate research study.',
    continueEligibility: 'Continue to Eligibility',
    stepScreening: 'Step 2 of 4 · Corporate Context & Screening',
    orgProfileTitle: 'Organization & Role Profile',
    roleLabel: 'Your Role / Function',
    selectRole: 'Select role...',
    companySizeLabel: 'Company Headcount',
    selectSize: 'Select size...',
    industryLabel: 'Corporate Sector (Optional)',
    optionalEmailLabel: 'Work Email (Optional follow-up)',
    back: 'Back',
    continueSurvey: 'Continue to Survey',
    thankYouTitle: 'Thank you for your interest',
    disqualifiedBody:
      'Based on this study’s screening criteria, your current role falls outside our target sample. Under our data-minimization policy, no personal responses were recorded.',
    returnStudies: 'Return to Active Studies',
    stepSurvey: 'Step 3 of 4 · Quantitative & Open Survey',
    surveyTitle: 'Brand & Experience Evaluation',
    openTextPlaceholder: 'Write your detailed response here...',
    continueQa: 'Continue to Guided Q&A',
    submitSurvey: 'Submit Survey',
    stepQa: 'Step 4 of 4 · Guided Q&A',
    qualTitle: 'Qualitative Perspective',
    qualPlaceholder: 'Share specific observations, examples, or reasoning...',
    probeLabel: 'Contextual Follow-Up Probe',
    probePlaceholder: 'Optional follow-up response...',
    skipAndSubmit: 'Skip remaining & submit now',
    preparingProbe: 'Preparing Follow-Up...',
    submitting: 'Submitting...',
    continueBtn: 'Continue',
    nextPrompt: 'Next Prompt',
    completeSubmit: 'Complete & Submit',
    completeTitle: 'Thank you for your contribution',
    completeBody: 'Your consent and responses have been securely recorded under strict data protection safeguards.',
    tokenLabel: 'Participant Reference Token (save for access or erasure requests)',
    scheduledNotice: 'This study is scheduled to open on',
    endedNotice: 'This study closed on',
  },
  fr: {
    portalTag: 'Portail de Participation',
    directoryTitle: 'Études de Recherche en Cours',
    directorySubtitle:
      'Sélectionnez une étude active ci-dessous pour consulter l’avis de confidentialité (RGPD / POPIA) et partager votre retour.',
    beginSession: 'Commencer',
    changeStudy: 'Changer d’étude',
    stepConsent: 'Étape 1 sur 4 · Consentement Éclairé',
    dataController: 'Responsable du traitement',
    anonymization: 'Anonymisation',
    pseudonymized: 'Jeton pseudonymisé uniquement',
    identifiableOptional: 'Rôle professionnel / contact optionnel',
    retentionLimit: 'Durée de conservation',
    days: 'jours',
    consentCheckbox:
      'J’ai lu l’avis de confidentialité ci-dessus et je consens volontairement à participer à cette étude.',
    continueEligibility: 'Continuer vers l’éligibilité',
    stepScreening: 'Étape 2 sur 4 · Profil & Sélection',
    orgProfileTitle: 'Profil de l’Organisation',
    roleLabel: 'Votre Fonction',
    selectRole: 'Sélectionner...',
    companySizeLabel: 'Effectif de l’Entreprise',
    selectSize: 'Sélectionner...',
    industryLabel: 'Secteur d’Activité (Optionnel)',
    optionalEmailLabel: 'E-mail Professionnel (Optionnel)',
    back: 'Retour',
    continueSurvey: 'Continuer vers le questionnaire',
    thankYouTitle: 'Merci pour votre intérêt',
    disqualifiedBody:
      'Selon les critères de sélection de cette étude, votre profil ne correspond pas à l’échantillon ciblé. Aucune donnée n’a été enregistrée.',
    returnStudies: 'Retour aux études actives',
    stepSurvey: 'Étape 3 sur 4 · Questionnaire',
    surveyTitle: 'Évaluation de Marque & Expérience',
    openTextPlaceholder: 'Rédigez votre réponse ici...',
    continueQa: 'Continuer vers l’entretien guidé',
    submitSurvey: 'Envoyer le questionnaire',
    stepQa: 'Étape 4 sur 4 · Entretien Guidé',
    qualTitle: 'Perspective Qualitative',
    qualPlaceholder: 'Partagez des observations ou exemples concrets...',
    probeLabel: 'Question de Relance Contextuelle',
    probePlaceholder: 'Réponse complémentaire optionnelle...',
    skipAndSubmit: 'Passer et soumettre',
    preparingProbe: 'Préparation de la relance...',
    submitting: 'Envoi en cours...',
    continueBtn: 'Continuer',
    nextPrompt: 'Question suivante',
    completeSubmit: 'Terminer et envoyer',
    completeTitle: 'Merci pour votre contribution',
    completeBody: 'Votre consentement et vos réponses ont été enregistrés en toute sécurité.',
    tokenLabel: 'Jeton de Référence Participant (à conserver pour vos droits RGPD)',
    scheduledNotice: 'Cette étude ouvrira le',
    endedNotice: 'Cette étude s’est terminée le',
  },
  es: {
    portalTag: 'Portal de Participación',
    directoryTitle: 'Estudios de Investigación Activos',
    directorySubtitle:
      'Seleccione un estudio activo para revisar el aviso de privacidad (GDPR / POPIA) y compartir la perspectiva de su organización.',
    beginSession: 'Comenzar Sesión',
    changeStudy: 'Cambiar Estudio',
    stepConsent: 'Paso 1 de 4 · Consentimiento Informado',
    dataController: 'Responsable de Datos',
    anonymization: 'Anonimización',
    pseudonymized: 'Solo token seudonimizado',
    identifiableOptional: 'Rol corporativo / contacto opcional',
    retentionLimit: 'Plazo de Retención',
    days: 'días',
    consentCheckbox:
      'He leído el aviso de privacidad anterior y doy mi consentimiento voluntario para participar en este estudio.',
    continueEligibility: 'Continuar a Elegibilidad',
    stepScreening: 'Paso 2 de 4 · Contexto y Selección',
    orgProfileTitle: 'Perfil de Organización y Rol',
    roleLabel: 'Su Rol / Función',
    selectRole: 'Seleccionar rol...',
    companySizeLabel: 'Tamaño de la Empresa',
    selectSize: 'Seleccionar tamaño...',
    industryLabel: 'Sector Corporativo (Opcional)',
    optionalEmailLabel: 'Correo Laboral (Opcional)',
    back: 'Atrás',
    continueSurvey: 'Continuar a la Encuesta',
    thankYouTitle: 'Gracias por su interés',
    disqualifiedBody:
      'Según los criterios de selección, su rol actual está fuera de la muestra objetivo. No se registró ninguna respuesta personal.',
    returnStudies: 'Volver a Estudios Activos',
    stepSurvey: 'Paso 3 de 4 · Encuesta Cuantitativa',
    surveyTitle: 'Evaluación de Marca y Experiencia',
    openTextPlaceholder: 'Escriba su respuesta detallada aquí...',
    continueQa: 'Continuar a Preguntas Guiadas',
    submitSurvey: 'Enviar Encuesta',
    stepQa: 'Paso 4 de 4 · Entrevista Guiada',
    qualTitle: 'Perspectiva Cualitativa',
    qualPlaceholder: 'Comparta observaciones, ejemplos o motivos específicos...',
    probeLabel: 'Pregunta de Seguimiento',
    probePlaceholder: 'Respuesta adicional opcional...',
    skipAndSubmit: 'Omitir y enviar ahora',
    preparingProbe: 'Preparando seguimiento...',
    submitting: 'Enviando...',
    continueBtn: 'Continuar',
    nextPrompt: 'Siguiente Pregunta',
    completeSubmit: 'Completar y Enviar',
    completeTitle: 'Gracias por su contribución',
    completeBody: 'Su consentimiento y respuestas se han registrado de forma segura.',
    tokenLabel: 'Token de Referencia (guárdelo para solicitudes de acceso o eliminación)',
    scheduledNotice: 'Este estudio abrirá el',
    endedNotice: 'Este estudio cerró el',
  },
  zu: {
    portalTag: 'Isizinda Sokubamba Iqhaza',
    directoryTitle: 'Izifundo Zocwaningo Ezisebenzayo',
    directorySubtitle:
      'Khetha isifundo esisebenzayo ngezansi ukuze ubuke isaziso sobumfihlo (POPIA / GDPR) futhi wabelane ngemibono yenhlangano yakho.',
    beginSession: 'Qala Iseshini',
    changeStudy: 'Shintsha Isifundo',
    stepConsent: 'Isinyathelo 1 ku-4 · Imvume Enolwazi',
    dataController: 'Umphathi Wedatha',
    anonymization: 'Ukufihlwa Kwegama',
    pseudonymized: 'Ithokheni engadaluli igama kuphela',
    identifiableOptional: 'Indima yenkampani / imeyili ongayikhetha',
    retentionLimit: 'Isikhathi Sokugcinwa',
    days: 'izinsuku',
    consentCheckbox:
      'Ngisifundile isaziso sobumfihlo esingenhla futhi ngiyavuma ngokuzithandela ukubamba iqhaza kulolu cwaningo.',
    continueEligibility: 'Qhubeka Uye Ekuhlolweni',
    stepScreening: 'Isinyathelo 2 ku-4 · Umongo Wenhlangano',
    orgProfileTitle: 'Iphrofayela Yenhlangano',
    roleLabel: 'Indima Yakho',
    selectRole: 'Khetha indima...',
    companySizeLabel: 'Usayizi Wenkampani',
    selectSize: 'Khetha usayizi...',
    industryLabel: 'Umkhakha (Ongakhetha)',
    optionalEmailLabel: 'Imeyili Yomsebenzi (Ongayikhetha)',
    back: 'Emuva',
    continueSurvey: 'Qhubeka Uye Ocwanigweni',
    thankYouTitle: 'Siyabonga ngentshisekelo yakho',
    disqualifiedBody:
      'Ngokwemibandela yalolu cwaningo, indima yakho ayikho eqenjini elihlosiwe. Ayikho idatha yomuntu siqu egciniwe.',
    returnStudies: 'Buyela Ezifundweni Ezisebenzayo',
    stepSurvey: 'Isinyathelo 3 ku-4 · Imibuzo Yezibalo',
    surveyTitle: 'Ukuhlolwa Kwe-Brand',
    openTextPlaceholder: 'Bhala impendulo yakho lapha...',
    continueQa: 'Qhubeka Uye Emibuzweni Evulekile',
    submitSurvey: 'Thumela Ucwaningo',
    stepQa: 'Isinyathelo 4 ku-4 · Ingxoxo Eqondisiwe',
    qualTitle: 'Umbono Ojulile',
    qualPlaceholder: 'Yabelana ngezibonelo noma izizathu ezithile...',
    probeLabel: 'Umbuzo Olandelayo',
    probePlaceholder: 'Impendulo engeziwe (ongayikhetha)...',
    skipAndSubmit: 'Yeqa bese uthumela manje',
    preparingProbe: 'Ilungiselela umbuzo...',
    submitting: 'Iyathumela...',
    continueBtn: 'Qhubeka',
    nextPrompt: 'Umbuzo Olandelayo',
    completeSubmit: 'Qedela Bese Uthumela',
    completeTitle: 'Siyabonga ngomnikelo wakho',
    completeBody: 'Imvume yakho nezimpendulo zigcinwe ngokuphepha ngaphansi kwemithetho yobumfihlo.',
    tokenLabel: 'Ithokheni Yesithenjwa (yigcinele izicelo ze-POPIA)',
    scheduledNotice: 'Lolu cwaningo luzovulwa ngomhla ka-',
    endedNotice: 'Lolu cwaningo luvalwe ngomhla ka-',
  },
  af: {
    portalTag: 'Deelnemerportaal',
    directoryTitle: 'Aktiewe Korporatiewe Navorsingstudies',
    directorySubtitle:
      'Kies ’n aktiewe studie hieronder om die privaatheidskennisgewing (POPIA / GDPR) te lees en u organisasie se insigte te deel.',
    beginSession: 'Begin Sessie',
    changeStudy: 'Verander Studie',
    stepConsent: 'Stap 1 van 4 · Ingeligte Toestemming',
    dataController: 'Verantwoordelike Party',
    anonymization: 'Anonimisering',
    pseudonymized: 'Slegs gepseudonimiseerde teken',
    identifiableOptional: 'Korporatiewe rol / opsionele kontak',
    retentionLimit: 'Bewaartermyn',
    days: 'dae',
    consentCheckbox:
      'Ek het die privaatheidskennisgewing hierbo gelees en stem vrywillig in om aan hierdie studie deel te neem.',
    continueEligibility: 'Gaan voort na Keuring',
    stepScreening: 'Stap 2 van 4 · Organisasiekonteks',
    orgProfileTitle: 'Organisasie- en Rolprofiel',
    roleLabel: 'U Rol / Funksie',
    selectRole: 'Kies rol...',
    companySizeLabel: 'Maatskappygrootte',
    selectSize: 'Kies grootte...',
    industryLabel: 'Bedryfsektor (Opsioneel)',
    optionalEmailLabel: 'Werk-e-pos (Opsioneel)',
    back: 'Terug',
    continueSurvey: 'Gaan voort na Opname',
    thankYouTitle: 'Dankie vir u belangstelling',
    disqualifiedBody:
      'Volgens hierdie studie se keuringskriteria val u rol buite die teikengroep. Geen persoonlike data is gestoor nie.',
    returnStudies: 'Terug na Aktiewe Studies',
    stepSurvey: 'Stap 3 van 4 · Kwantitatiewe Opname',
    surveyTitle: 'Handelsmerk- & Ervaringsevaluering',
    openTextPlaceholder: 'Skryf u antwoord hier...',
    continueQa: 'Gaan voort na Begeleide V&A',
    submitSurvey: 'Dien Opname In',
    stepQa: 'Stap 4 van 4 · Begeleide Onderhoud',
    qualTitle: 'Kwalitatiewe Perspektief',
    qualPlaceholder: 'Deel spesifieke waarnemings of voorbeelde...',
    probeLabel: 'Kontekstuele Opvolgvraag',
    probePlaceholder: 'Opsionele opvolgantwoord...',
    skipAndSubmit: 'Slaan oor en dien in',
    preparingProbe: 'Berei opvolgvraag voor...',
    submitting: 'Dien in...',
    continueBtn: 'Gaan voort',
    nextPrompt: 'Volgende Vraag',
    completeSubmit: 'Voltooi en Dien In',
    completeTitle: 'Dankie vir u bydrae',
    completeBody: 'U toestemming en antwoorde is veilig gestoor onder privaatheidsbeskerming.',
    tokenLabel: 'Deelnemer-verwysingsteken (stoor vir POPIA-versoeke)',
    scheduledNotice: 'Hierdie studie open op',
    endedNotice: 'Hierdie studie het gesluit op',
  },
  de: {
    portalTag: 'Teilnehmerportal',
    directoryTitle: 'Aktive Unternehmensstudien',
    directorySubtitle:
      'Wählen Sie unten eine aktive Studie aus, um die Datenschutzhinweise (DSGVO / POPIA) zu prüfen und Ihre Perspektive zu teilen.',
    beginSession: 'Sitzung starten',
    changeStudy: 'Studie wechseln',
    stepConsent: 'Schritt 1 von 4 · Einwilligung',
    dataController: 'Verantwortliche Stelle',
    anonymization: 'Anonymisierung',
    pseudonymized: 'Nur pseudonymisiertes Token',
    identifiableOptional: 'Unternehmensrolle / optionaler Kontakt',
    retentionLimit: 'Speicherdauer',
    days: 'Tage',
    consentCheckbox:
      'Ich habe die obigen Datenschutzhinweise gelesen und willige freiwillig in die Teilnahme an dieser Studie ein.',
    continueEligibility: 'Weiter zur Eignung',
    stepScreening: 'Schritt 2 von 4 · Unternehmenskontext',
    orgProfileTitle: 'Organisations- und Rollenprofil',
    roleLabel: 'Ihre Rolle / Funktion',
    selectRole: 'Rolle wählen...',
    companySizeLabel: 'Unternehmensgröße',
    selectSize: 'Größe wählen...',
    industryLabel: 'Branche (Optional)',
    optionalEmailLabel: 'Geschäftliche E-Mail (Optional)',
    back: 'Zurück',
    continueSurvey: 'Weiter zur Umfrage',
    thankYouTitle: 'Vielen Dank für Ihr Interesse',
    disqualifiedBody:
      'Gemäß den Auswahlkriterien liegt Ihre aktuelle Rolle außerhalb der Zielgruppe. Es wurden keine Daten gespeichert.',
    returnStudies: 'Zurück zu aktiven Studien',
    stepSurvey: 'Schritt 3 von 4 · Quantitative Umfrage',
    surveyTitle: 'Marken- & Erfahrungsbewertung',
    openTextPlaceholder: 'Geben Sie hier Ihre Antwort ein...',
    continueQa: 'Weiter zum geführten Interview',
    submitSurvey: 'Umfrage absenden',
    stepQa: 'Schritt 4 von 4 · Geführtes Q&A',
    qualTitle: 'Qualitative Perspektive',
    qualPlaceholder: 'Teilen Sie konkrete Beobachtungen oder Beispiele...',
    probeLabel: 'Kontextbezogene Rückfrage',
    probePlaceholder: 'Optionale Anschlussantwort...',
    skipAndSubmit: 'Überspringen & absenden',
    preparingProbe: 'Rückfrage wird erstellt...',
    submitting: 'Wird gesendet...',
    continueBtn: 'Weiter',
    nextPrompt: 'Nächste Frage',
    completeSubmit: 'Abschließen & Senden',
    completeTitle: 'Vielen Dank für Ihren Beitrag',
    completeBody: 'Ihre Einwilligung und Antworten wurden sicher gespeichert.',
    tokenLabel: 'Teilnehmer-Referenztoken (für Auskunfts- oder Löschanfragen)',
    scheduledNotice: 'Diese Studie startet am',
    endedNotice: 'Diese Studie endete am',
  },
};

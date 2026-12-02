export type GlossaryCategory =
  | 'Everyday Metrics'
  | 'Study Design & Sampling'
  | 'Feedback & Themes'
  | 'Privacy & Your Rights';

export interface GlossaryTerm {
  id: string;
  term: string;
  alsoCalled?: string;
  category: GlossaryCategory;
  plainMeaning: string;
  example: string;
}

export const GLOSSARY_CATEGORIES: GlossaryCategory[] = [
  'Everyday Metrics',
  'Study Design & Sampling',
  'Feedback & Themes',
  'Privacy & Your Rights',
];

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  // Study Design & Sampling
  {
    id: 'non_probability_convenience_sample',
    term: 'Invited Contact Group (Non-Probability / Convenience Sample)',
    alsoCalled: 'Non-probability corporate convenience sample · Purposive sample',
    category: 'Study Design & Sampling',
    plainMeaning:
      'Instead of picking random people from the entire country or industry, you invited specific contacts who were reachable or relevant (like current clients or buyers you know).',
    example:
      'If 40 clients you emailed answer a survey, their views are very helpful for spotting patterns among your contacts, even though they may not speak for every business in the whole market.',
  },
  {
    id: 'directional_patterns',
    term: 'Helpful Signals (Directional Patterns)',
    alsoCalled: 'Directional patterns · Indicative findings',
    category: 'Study Design & Sampling',
    plainMeaning:
      'Results point you in the right direction and show what people tend to think, rather than giving you an exact, guaranteed percentage for the whole world.',
    example:
      '"Directional patterns among engaged stakeholders" simply means: the people who replied are pointing out clear trends, so use this to guide decisions rather than treating it like a national census.',
  },
  {
    id: 'universal_market_prevalence',
    term: 'Market-Wide Fact (Universal Market Prevalence)',
    alsoCalled: 'Universal prevalence · Generalizability',
    category: 'Study Design & Sampling',
    plainMeaning:
      'How common an opinion or behaviour is across every single company or customer in the whole market—not just the people who answered your survey.',
    example:
      'Saying findings show signals rather than "universal market prevalence" reminds readers not to claim "80% of all businesses in South Africa feel this way" from a small invited group.',
  },
  {
    id: 'stratified_sample',
    term: 'Balanced Group Sampling (Stratified Sample)',
    alsoCalled: 'Stratified outreach · Purposive stratified sampling',
    category: 'Study Design & Sampling',
    plainMeaning:
      'Making sure you collect answers from different types of people (for example, both small companies and large enterprises, or managers and buyers) so one group does not drown out the others.',
    example:
      'Inviting 30 mid-market managers and 30 enterprise executives gives you a balanced view of both groups.',
  },
  {
    id: 'screened_in',
    term: 'Qualified Respondent (Screened In / Out)',
    alsoCalled: 'Screened-in · Eligibility screening',
    category: 'Study Design & Sampling',
    plainMeaning:
      'At the start of a study, quick check questions confirm the person fits who you want to hear from. "Screened in" means they qualified; "screened out" means the survey ended politely because they were not in the target group.',
    example:
      'If a study is only for software buyers, someone who says "I am not involved in buying decisions" is screened out.',
  },
  {
    id: 'pilot_mode',
    term: 'Test Run (Pilot Mode)',
    alsoCalled: 'Pilot test · Pilot responses',
    category: 'Study Design & Sampling',
    plainMeaning:
      'A practice round with 3–5 friendly testers before sending your survey to everyone. It checks that questions make sense, skip rules work, and results stay separate from real live answers.',
    example:
      'Turn on Pilot Mode, send the link to two colleagues, fix any confusing wording, then switch to Live.',
  },
  {
    id: 'small_sample_caution',
    term: 'Small Sample Caution (n < 30)',
    alsoCalled: 'Sample size (n) · Target cap',
    category: 'Study Design & Sampling',
    plainMeaning:
      'The letter "n" stands for how many people answered. When fewer than 30 people have answered, a couple of strong opinions can swing the averages a lot, so treat numbers as early clues.',
    example:
      'With n = 12 responses, read the quotes closely and wait for more answers before making big budget calls.',
  },
  {
    id: 'mixed_methods',
    term: 'Numbers + Stories Together (Mixed Methods)',
    alsoCalled: 'QUAN + QUAL · Mixed-methods design',
    category: 'Study Design & Sampling',
    plainMeaning:
      'Combining hard numbers from rating questions (how many people feel X) with open-ended interview answers (why they feel X) in one study.',
    example:
      'A rating shows Trust dropped to 2.9/5, and the written answers explain it was because pricing felt unclear.',
  },
  {
    id: 'convergent_explanatory_exploratory',
    term: 'How Numbers & Stories Are Ordered',
    alsoCalled: 'Convergent Parallel · Explanatory Sequential · Exploratory Sequential',
    category: 'Study Design & Sampling',
    plainMeaning:
      'Three ways to combine surveys and interviews: Together at the same time (Convergent); Survey first then interviews to explain low scores (Explanatory); or Interviews first to discover topics then a survey to measure them (Exploratory).',
    example:
      'In a single 7-minute session where a buyer rates your brand and then answers 3 open questions, you are collecting both together (Convergent).',
  },
  {
    id: 'limitations_caveats',
    term: 'Important Things to Keep in Mind (Caveats)',
    alsoCalled: 'Generalization caveats · Methodological note · Limitations',
    category: 'Study Design & Sampling',
    plainMeaning:
      'Honest notes about what a study can and cannot prove—such as who might be missing from the responses or if the group size is still small.',
    example:
      'Noting that mostly loyal clients replied helps executives weigh the positive scores fairly.',
  },

  // Everyday Metrics
  {
    id: 'mean_average',
    term: 'Average (Mean)',
    alsoCalled: 'Mean score',
    category: 'Everyday Metrics',
    plainMeaning:
      'Add up all the scores and divide by how many people answered. Useful for getting a quick overall score, though a few very low or very high answers can pull it up or down.',
    example:
      'Scores of 2, 4, 4, 5, 5 add up to 20, divided by 5 people = an Average (Mean) of 4.00.',
  },
  {
    id: 'median_middle',
    term: 'Middle Score (Median)',
    alsoCalled: 'Median',
    category: 'Everyday Metrics',
    plainMeaning:
      'If you line up every answer from lowest to highest, this is the exact score sitting in the middle. Unlike the average, one extreme rating cannot skew it.',
    example:
      'For scores 1, 4, 4, 5, 5, the Middle Score (Median) is 4.',
  },
  {
    id: 'standard_deviation',
    term: 'Score Spread (Standard Deviation / SD)',
    alsoCalled: 'SD · Variance',
    category: 'Everyday Metrics',
    plainMeaning:
      'Shows how much people agreed or disagreed with each other. A small SD means most people picked similar ratings; a large SD means opinions were split between love it and hate it.',
    example:
      'Two questions can both average 3.0—one where everyone picked 3 (SD = 0.0) and one where half picked 1 and half picked 5 (SD = 2.0).',
  },
  {
    id: 'nps_score',
    term: 'Recommendation Score (NPS / eNPS)',
    alsoCalled: 'Net Promoter Score · Promoters · Passives · Detractors',
    category: 'Everyday Metrics',
    plainMeaning:
      'A 0–10 "how likely are you to recommend us?" score. People picking 9–10 are fans (Promoters), 7–8 are neutral (Passives), and 0–6 are unhappy (Detractors). NPS = % Fans minus % Unhappy, from -100 to +100.',
    example:
      'If 50% gave 9–10 and 20% gave 0–6, your NPS is +30. eNPS uses the same formula for employees.',
  },
  {
    id: 'likert_scale',
    term: '1-to-5 Rating Scale (Likert Scale)',
    alsoCalled: 'Likert 1–5 · Top-2-Box %',
    category: 'Everyday Metrics',
    plainMeaning:
      'A classic 5-point rating from 1 (Strongly disagree / Very difficult) through 3 (Neutral midpoint) to 5 (Strongly agree / Very easy). "Top-2-Box %" simply means the share of people who picked 4 or 5.',
    example:
      'If 18 out of 25 respondents chose 4 or 5, your Top-2-Box score is 72%.',
  },
  {
    id: 'missing_data',
    term: 'Skipped Answers (Missing Data)',
    alsoCalled: 'Missing count · Missing rate %',
    category: 'Everyday Metrics',
    plainMeaning:
      'How many qualified respondents left a question blank (either because it was optional or skipped by a rule). High skip rates can hint that a question is confusing or sensitive.',
    example:
      'If 20 people finished the survey and 15 answered an optional box, 5 are marked as Missing (25%).',
  },
  {
    id: 'cronbach_alpha',
    term: 'Question Consistency Check (Cronbach’s Alpha / α)',
    alsoCalled: 'Psychometric scale reliability · Internal consistency · Item-total correlation',
    category: 'Everyday Metrics',
    plainMeaning:
      'When you ask 2 or more rating questions about the same topic (like "Trust"), this checks whether people answer them consistently. Scores of 0.70 or higher mean the questions fit together well.',
    example:
      'If people who say "I trust this brand" also say "This brand keeps promises", Cronbach’s Alpha will be high (e.g., 0.82).',
  },
  {
    id: 'hypothesis_tests',
    term: 'Group Difference Checks (p-value & Significance Tests)',
    alsoCalled: 't-test · ANOVA · Mann–Whitney · Kruskal–Wallis · Chi-Square · Non-parametric',
    category: 'Everyday Metrics',
    plainMeaning:
      'Math checks that test whether a difference between two groups (like Enterprise vs. Mid-Market) is likely a real pattern or just random luck. A "p-value" below 0.05 means the difference is unlikely to be luck. When groups are small, Kendake automatically highlights safer "non-parametric" rank checks (Mann–Whitney or Kruskal–Wallis).',
    example:
      'If Enterprise buyers rate clarity 4.3 and Mid-Market rates it 3.1 with p = 0.012 (< 0.05), that gap is a real difference worth acting on.',
  },
  {
    id: 'margin_of_error',
    term: 'Confidence Level & Margin of Error',
    alsoCalled: '95% Confidence · ±5% Margin of Error',
    category: 'Everyday Metrics',
    plainMeaning:
      'Used to estimate how many responses you need. Margin of error (e.g., ±5%) is the plus-or-minus wiggle room around your percentages; Confidence (e.g., 95%) is how sure you want to be that the true answer falls inside that range.',
    example:
      'With 95% confidence and ±5% margin of error, a 60% result likely reflects 55%–65% in the wider group.',
  },
  {
    id: 'double_barreled',
    term: 'Two Questions in One (Double-Barreled Question)',
    alsoCalled: 'Leading wording · Question clarity audit',
    category: 'Everyday Metrics',
    plainMeaning:
      'Asking about two different things in a single rating question—like "Was onboarding fast AND friendly?"—so someone who thought it was slow but friendly does not know what number to pick.',
    example:
      'Split it into two separate questions: one for speed and one for friendliness.',
  },

  // Feedback & Themes
  {
    id: 'coding_and_codebook',
    term: 'Topic Tags & Summary Table (Coding & Codebook)',
    alsoCalled: 'Qualitative coding · Verbatim quotes · Frequency',
    category: 'Feedback & Themes',
    plainMeaning:
      'Reading written answers and tagging key ideas (like "PRICING_CONCERN" or "GREAT_SUPPORT"). A codebook is simply the list of those tags, what each tag means, how often it came up, and exact word-for-word quotes.',
    example:
      'Tagging 14 comments with ROI_PROOF lets you count how often buyers ask for proof and pull exact quotes.',
  },
  {
    id: 'themes_and_negative_cases',
    term: 'Main Themes & Different Opinions (Negative Cases)',
    alsoCalled: 'Thematic synthesis · Exceptions · Outliers',
    category: 'Feedback & Themes',
    plainMeaning:
      'A "Theme" is a bigger takeaway formed by grouping related topic tags together. "Negative cases" (or exceptions) are comments that disagree with the majority—recording them keeps the report honest and prevents blind spots.',
    example:
      'Theme: "Buyers want clear ROI". Exception: "Two long-term clients said personal trust mattered more than spreadsheets."',
  },
  {
    id: 'six_step_thematic',
    term: '6-Step Theme Guide (Braun & Clarke)',
    alsoCalled: 'Familiarization · Initial Coding · Theme Generation · Defining Themes',
    category: 'Feedback & Themes',
    plainMeaning:
      'A step-by-step checklist for turning messy written feedback into clear themes: (1) Read everything, (2) Tag key points, (3) Group tags into themes, (4) Double-check against quotes, (5) Name & define each theme, (6) Write the report.',
    example:
      'Use the Themes, Notes & Evidence tab to track each theme as it moves from draft to final report.',
  },
  {
    id: 'grounded_theory_coding',
    term: 'Step-by-Step Idea Building (Open, Axial & Selective Coding)',
    alsoCalled: 'Grounded Theory · Constant comparison · Analytical memos',
    category: 'Feedback & Themes',
    plainMeaning:
      'Letting insights emerge directly from what people say instead of guessing beforehand: Open = tag fresh ideas; Axial = connect causes and effects; Selective = pick the #1 core takeaway. "Constant comparison" just means comparing every new comment with earlier ones.',
    example:
      'Writing a quick memo noting that delays always happen during legal review connects two tags into one clear cause.',
  },
  {
    id: 'triangulation',
    term: 'Cross-Checking Multiple Sources (Triangulation)',
    alsoCalled: 'Joint Display · Meta-Inference',
    category: 'Feedback & Themes',
    plainMeaning:
      'Checking if different types of evidence tell the same story—for example, comparing survey scores, interview quotes, and internal documents side by side. "Meta-inference" is your overall takeaway from putting them together.',
    example:
      'If survey scores are low, interviews blame onboarding docs, and support tickets show the same spike, your finding is strongly confirmed.',
  },
  {
    id: 'saturation',
    term: 'Hearing the Same Points Repeatedly (Saturation)',
    alsoCalled: 'Qualitative saturation target',
    category: 'Feedback & Themes',
    plainMeaning:
      'The point in interviews where new people keep bringing up the same themes and nothing majorly new is appearing—meaning you have interviewed enough people.',
    example:
      'After 15 interviews, if the last 4 buyers only repeat existing feedback, you have likely reached saturation.',
  },
  {
    id: 'reflexivity_bracketing',
    term: 'Bias Check & Setting Assumptions Aside (Reflexivity & Bracketing)',
    alsoCalled: 'Phenomenology bracketing · Researcher bias check',
    category: 'Feedback & Themes',
    plainMeaning:
      'Writing down your own hunches or client expectations before reading answers so you listen to what respondents actually said rather than hearing only what you expected.',
    example:
      'Jotting down "I assume price is the main issue" helps you notice when respondents actually talk more about slow turnaround.',
  },
  {
    id: 'member_checking',
    term: 'Confirming Themes With Participants (Member Checking)',
    alsoCalled: 'Member-checking summary · Participant validation',
    category: 'Feedback & Themes',
    plainMeaning:
      'Sharing a short summary of your themes back with a few people you interviewed to ask, "Did we understand what you meant accurately?"',
    example:
      'Export the Member-Checking Summary file and share it with two interviewees to verify your summary rings true.',
  },
  {
    id: 'sentiment_score',
    term: 'Tone Score (Sentiment: -1 to +1)',
    alsoCalled: 'Positive · Neutral · Negative sentiment',
    category: 'Feedback & Themes',
    plainMeaning:
      'Measures the emotional tone of written answers on a scale from -1.0 (very negative/frustrated) through 0.0 (neutral/matter-of-fact) to +1.0 (very positive/enthusiastic).',
    example:
      '"Fast delivery and clear updates" scores near +0.8 (Positive), while "Confusing invoices" scores near -0.6 (Negative).',
  },

  // Privacy & Your Rights
  {
    id: 'popia_gdpr_ccpa',
    term: 'Privacy Laws (POPIA, GDPR, CCPA)',
    alsoCalled: 'Data Controller · Information Officer · Privacy Regime',
    category: 'Privacy & Your Rights',
    plainMeaning:
      'Regional laws that protect personal information: POPIA (South Africa), GDPR (Europe/UK), and CCPA (California). They require telling people why data is collected, getting clear permission, collecting only what is needed, and letting people delete their data.',
    example:
      'Every Kendake questionnaire shows a consent notice and contact email before any question appears.',
  },
  {
    id: 'pseudonymized_token',
    term: 'Anonymous ID Code (Pseudonymized KR- Token)',
    alsoCalled: 'Participant token · Anonymization',
    category: 'Privacy & Your Rights',
    plainMeaning:
      'Instead of attaching your name or email to your answers, the system gives your response a random code like KR-7F3A9C21. Reports and charts only show that random code.',
    example:
      'A researcher can quote "KR-7F3A9C21" in a report without knowing who wrote it.',
  },
  {
    id: 'small_group_suppression',
    term: 'Small-Group Protection (Fewer Than 5 Rule)',
    alsoCalled: 'Subgroup suppression (n < 5)',
    category: 'Privacy & Your Rights',
    plainMeaning:
      'If a job role or company size category has fewer than 5 answers, Kendake hides that group breakdown from client dashboards so nobody can guess who gave a specific answer.',
    example:
      'If only 2 CFOs answered, their separate bar is hidden and rolled into the overall total instead.',
  },
  {
    id: 'pii_redaction',
    term: 'Automatic Personal-Detail Scrubbing (PII Redaction)',
    alsoCalled: 'PII scrubbing · Personally Identifiable Information',
    category: 'Privacy & Your Rights',
    plainMeaning:
      'Before any open-ended answer is analyzed by AI or shared, Kendake automatically masks email addresses, phone numbers, website links, and ID numbers so personal details are not exposed.',
    example:
      '"Call me on 082 555 1234" becomes "Call me on [REDACTED PHONE]" before AI processing.',
  },
  {
    id: 'deletion_code_ai_opt_out',
    term: 'Deletion Code & AI Opt-Out',
    alsoCalled: 'Self-service erasure · AI processing consent',
    category: 'Privacy & Your Rights',
    plainMeaning:
      'Respondents can tick a box on the consent screen to keep their text out of external AI analysis. After submitting, they receive a private Deletion Code so they can erase their response anytime without emailing anyone.',
    example:
      'Save your sub_... Deletion Code on the thank-you screen to delete your answers instantly later.',
  },
  {
    id: 'data_minimization_retention',
    term: 'Keep Only What Is Needed & Auto-Expiry (Data Minimization & Retention)',
    alsoCalled: 'Retention limit (days)',
    category: 'Privacy & Your Rights',
    plainMeaning:
      'Only ask for details (like role or company size) if you truly need them for your research, and set a clear time limit (such as 365 days) after which old raw responses can be purged.',
    example:
      'For sensitive employee feedback, turn off email collection and keep the retention window short.',
  },
];

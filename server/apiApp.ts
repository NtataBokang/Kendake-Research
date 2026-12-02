import 'dotenv/config';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { scrubText } from '../src/utils/piiScrubber.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '24mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Generate structured mixed-methods study design & instruments from a brief
  app.post('/api/gemini/design-study', async (req, res) => {
    try {
      const {
        title,
        clientName,
        goal,
        decisionContext,
        targetPopulation,
        timelineBudget,
        balance,
        privacyRegime,
      } = req.body ?? {};

      if (!goal || typeof goal !== 'string' || goal.trim().length < 5) {
        res.status(400).json({ error: 'Please provide a clear research goal (at least 5 characters).' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = `You are an expert mixed-methods brand and corporate research methodologist.
Create a practical, rigorous mixed-methods research study design and instrument suite for a corporate brand/creative company.

Inputs provided:
- Study Title: ${String(title || 'Corporate Brand & Creative Study')}
- Client / Brand: ${String(clientName || 'Internal Brand Practice')}
- Research Goal: ${goal}
- Decision to Inform: ${String(decisionContext || 'Not specified')}
- Target Population / Sample: ${String(targetPopulation || 'Not specified')}
- Timeline & Budget Constraints: ${String(timelineBudget || 'Not specified')}
- Mixed-Methods Balance: ${String(balance || 'equal')}
- Privacy Regime: ${String(privacyRegime || 'POPIA')}

Rules:
1. Do not fabricate statistics or respondent results.
2. Separate facts from assumptions. Prefix every assumption with "ASSUMPTION:" and every missing brief detail with "MISSING DATA:".
3. Design 3 to 5 answerable Research Questions (RQs).
4. Recommend a specific mixed-methods design (e.g., Convergent Parallel, Explanatory Sequential, Exploratory Sequential) and justify it concisely.
5. Provide a sampling plan (target N, corporate segmentation, recruitment caveats in plain English).
6. Design 2 screening questions, 5 survey questions (including 1-5 rating, 0-10 recommendation, single-choice, multi-select, and open-text with plain routing and analysis notes), and 3 open-ended interview prompts with neutral follow-up probes. Avoid asking two things in one question or leading wording.
7. Include a practical collection plan (sequence, test run, quality checks) and analysis plan (grouping themes + simple average/spread/comparison checks).
8. Write every field in clear, everyday business English. Avoid dense academic or statistical jargon (for example, write "an invited group of contacts, not the entire market" instead of "non-probability convenience sample", and "helpful signals" instead of "directional patterns rather than universal market prevalence").`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              restatedGoal: { type: Type.STRING },
              researchQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              mixedMethodsDesign: { type: Type.STRING },
              samplingPlan: {
                type: Type.OBJECT,
                properties: {
                  targetPopulation: { type: Type.STRING },
                  quantTargetN: { type: Type.INTEGER },
                  qualTargetN: { type: Type.INTEGER },
                  strategy: { type: Type.STRING },
                  caveats: { type: Type.STRING },
                },
              },
              screeningQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    passOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              surveyQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    type: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    required: { type: Type.BOOLEAN },
                    routingNote: { type: Type.STRING },
                    analysisNote: { type: Type.STRING },
                  },
                },
              },
              interviewGuide: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    probe: { type: Type.STRING },
                    enableDynamicProbe: { type: Type.BOOLEAN },
                  },
                },
              },
              collectionPlan: {
                type: Type.OBJECT,
                properties: {
                  sequence: { type: Type.STRING },
                  timeline: { type: Type.STRING },
                  pilotTest: { type: Type.STRING },
                  qualityChecks: { type: Type.STRING },
                },
              },
              analysisPlan: {
                type: Type.OBJECT,
                properties: {
                  qualitativeApproach: { type: Type.STRING },
                  quantitativeApproach: { type: Type.STRING },
                  biasChecks: { type: Type.STRING },
                },
              },
              assumptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              missingDataNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/gemini/design-study:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate study design.';
      res.status(500).json({ error: message });
    }
  });

  // Generate 1 neutral, non-leading contextual probe during online respondent Q&A
  app.post('/api/gemini/probe', async (req, res) => {
    try {
      const { studyTitle, questionPrompt, baseProbe, respondentAnswer, candidateAnswer } = req.body ?? {};
      const answer = typeof respondentAnswer === 'string' ? respondentAnswer : candidateAnswer;
      if (!questionPrompt || !answer || typeof answer !== 'string') {
        res.status(400).json({ error: 'questionPrompt and respondentAnswer are required.' });
        return;
      }
      if (answer.trim().length < 10) {
        res.json({ followUpQuestion: String(baseProbe || 'Could you share a brief example from your organization?') });
        return;
      }

      const ai = getGeminiClient();
      const sanitizedAnswer = scrubText(answer).slice(0, 1500);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Study: ${String(studyTitle || 'Corporate Brand Research')}
Interview Question: ${String(questionPrompt)}
Planned Fallback Probe: ${String(baseProbe || '')}
Respondent's Initial Answer (PII-scrubbed): "${sanitizedAnswer}"

Write ONE concise, neutral, non-leading follow-up interview probe (max 28 words) that asks the participant to clarify, give a concrete example, or explain the business impact of something they mentioned. Do not praise, flatter, or inject assumptions.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              followUpQuestion: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        followUpQuestion:
          parsed.followUpQuestion || String(baseProbe || 'Could you walk through a concrete example of that?'),
      });
    } catch (error) {
      console.error('Error in /api/gemini/probe:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate contextual probe.';
      res.status(500).json({ error: message });
    }
  });

  // Transcribe uploaded interview audio using Gemini 3.5 Transcribe
  app.post('/api/gemini/transcribe', async (req, res) => {
    try {
      const { mimeType, base64Audio, fileName } = req.body ?? {};
      if (!base64Audio || typeof base64Audio !== 'string') {
        res.status(400).json({ error: 'Audio payload (base64Audio) is required.' });
        return;
      }

      const allowedMime =
        typeof mimeType === 'string' && mimeType.startsWith('audio/')
          ? mimeType
          : 'audio/mp3';

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: allowedMime,
                data: base64Audio,
              },
            },
            {
              text: `Transcribe this corporate research interview recording (${String(fileName || 'interview audio')}) verbatim. Preserve exact wording and indicate speaker changes where clear.`,
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(500).json({ error: 'Transcription returned empty output.' });
        return;
      }

      res.json({ transcript });
    } catch (error) {
      console.error('Error in /api/gemini/transcribe:', error);
      const message = error instanceof Error ? error.message : 'Failed to transcribe interview audio.';
      res.status(500).json({ error: message });
    }
  });

  // Automated Sentiment Analysis across open-ended answers & transcripts
  app.post('/api/gemini/sentiment', async (req, res) => {
    try {
      const { studyTitle, records } = req.body ?? {};
      if (!Array.isArray(records) || records.length === 0) {
        res.status(400).json({ error: 'At least one participant open-ended record is required for sentiment analysis.' });
        return;
      }

      const sanitizedRecords = records.slice(0, 120).map((rec: any) => ({
        submissionId: String(rec?.submissionId || ''),
        participantToken: String(rec?.participantToken || ''),
        role: String(rec?.role || 'Unspecified'),
        companySize: String(rec?.companySize || 'Unspecified'),
        responses: Array.isArray(rec?.responses)
          ? rec.responses.map((r: any) => ({
              prompt: String(r?.prompt || ''),
              answer: scrubText(String(r?.answer || '')).slice(0, 1500),
              ...(r?.followUpQuestion ? { followUpQuestion: String(r.followUpQuestion) } : {}),
              ...(r?.followUpAnswer
                ? { followUpAnswer: scrubText(String(r.followUpAnswer)).slice(0, 1000) }
                : {}),
            }))
          : [],
      }));

      const ai = getGeminiClient();
      const prompt = `You are a qualitative research sentiment classifier.
Analyze ONLY the real, PII-scrubbed participant text provided below for study "${String(studyTitle || 'Research Study')}".

Rules:
1. For each record, classify overall sentimentLabel strictly as "positive", "neutral", or "negative".
2. Assign sentimentScore from -1.0 (strongly negative) to 1.0 (strongly positive), with 0.0 as neutral.
3. Provide a 1-sentence sentimentSummary citing the participant's actual wording (never invent quotes).
4. Compute an aggregate summary across ONLY the provided records.

Records:
${JSON.stringify(sanitizedRecords, null, 2)}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              results: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    submissionId: { type: Type.STRING },
                    participantToken: { type: Type.STRING },
                    sentimentLabel: { type: Type.STRING },
                    sentimentScore: { type: Type.NUMBER },
                    sentimentSummary: { type: Type.STRING },
                  },
                },
              },
              overallSummary: {
                type: Type.OBJECT,
                properties: {
                  positiveCount: { type: Type.INTEGER },
                  neutralCount: { type: Type.INTEGER },
                  negativeCount: { type: Type.INTEGER },
                  averageScore: { type: Type.NUMBER },
                  keyDrivers: { type: Type.STRING },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/gemini/sentiment:', error);
      const message = error instanceof Error ? error.message : 'Failed to run sentiment analysis.';
      res.status(500).json({ error: message });
    }
  });

  // Grounded mixed-methods analysis of REAL collected/uploaded submissions
  app.post('/api/gemini/analyze', async (req, res) => {
    try {
      const { study, quantSummary, qualRecords } = req.body ?? {};
      if (!study || !Array.isArray(qualRecords)) {
        res.status(400).json({ error: 'study and qualRecords array are required.' });
        return;
      }

      const totalResponses = Array.isArray(qualRecords) ? qualRecords.length : 0;
      if (totalResponses === 0 && (!quantSummary || quantSummary.screenedInCount === 0)) {
        res.status(400).json({
          error: 'No real submissions or imported records are available to analyze yet. Collect respondent responses or upload a CSV/transcript first.',
        });
        return;
      }

      const cappedQualRecords = qualRecords.slice(0, 250).map((rec: any) => ({
        submissionId: String(rec?.submissionId || ''),
        participantToken: String(rec?.participantToken || ''),
        role: String(rec?.role || 'Unspecified'),
        companySize: String(rec?.companySize || 'Unspecified'),
        manualCodes: Array.isArray(rec?.manualCodes) ? rec.manualCodes : [],
        responses: Array.isArray(rec?.responses)
          ? rec.responses.map((r: any) => ({
              prompt: String(r?.prompt || ''),
              answer: scrubText(String(r?.answer || '')).slice(0, 1500),
              ...(r?.followUpQuestion ? { followUpQuestion: String(r.followUpQuestion) } : {}),
              ...(r?.followUpAnswer
                ? { followUpAnswer: scrubText(String(r.followUpAnswer)).slice(0, 1000) }
                : {}),
            }))
          : [],
      }));

      const validTokens = new Set<string>(
        cappedQualRecords.map((r) => r.participantToken).filter(Boolean)
      );
      const validQuestionIds = new Set<string>(
        Array.isArray(quantSummary?.questionStats)
          ? quantSummary.questionStats.map((q: any) => String(q?.questionId || '')).filter(Boolean)
          : []
      );

      const ai = getGeminiClient();
      const prompt = `You are a rigorous mixed-methods research analyst. Analyze ONLY the real, PII-scrubbed participant data provided below.

CRITICAL RULES:
1. NEVER fabricate quotes, respondent tokens, counts, or statistics.
2. Every quote in the codebook and evidence citation in the insight table MUST come verbatim from the provided participant records or match the exact numbers in the provided quantitative summary.
3. For EVERY insight row, populate "sourceTokens" with the exact matching participantToken strings from Qualitative Participant Records (e.g. "KR-XXXXXXXX") and "sourceQuestionIds" with the exact matching questionId strings from Quantitative Summary (e.g. "q_nps").
4. Explicitly flag small sample sizes (e.g., n < 30), missing data, and non-causal limits.
5. Clearly separate facts/evidence from assumptions (prefix with "ASSUMPTION:") and missing information (prefix with "MISSING DATA:").
6. Identify at least one differing opinion or exception if present in the qualitative responses, or note clearly if none appeared due to small sample size.
7. Write in clear, everyday business English that any client or stakeholder can understand without a statistics degree—avoid dense academic jargon.

Study Context:
- Title: ${String(study.title || '')}
- Tradition: ${String(study.researchTradition || study.mixedMethodsDesign || 'Mixed-Methods')}
- Goal: ${String(study.goal || '')}
- Decision Context: ${String(study.decisionContext || '')}
- Research Questions: ${JSON.stringify(study.researchQuestions || [])}
- Privacy Regime: ${String(study.privacyConfig?.regime || 'POPIA')}
- Records Included in AI Qualitative Synthesis: ${cappedQualRecords.length} of ${qualRecords.length}

Quantitative Summary (Computed deterministically from real records):
${JSON.stringify(quantSummary || {}, null, 2)}

Qualitative Participant Records (Real verbatim PII-scrubbed answers & transcripts):
${JSON.stringify(cappedQualRecords, null, 2)}

Produce a structured JSON analysis report.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              codebook: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    definition: { type: Type.STRING },
                    frequency: { type: Type.INTEGER },
                    exampleQuotes: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          participantToken: { type: Type.STRING },
                          quote: { type: Type.STRING },
                        },
                      },
                    },
                  },
                },
              },
              themes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    theme: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    supportingCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    negativeCases: { type: Type.STRING },
                  },
                },
              },
              insights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    insight: { type: Type.STRING },
                    evidence: { type: Type.STRING },
                    confidence: { type: Type.STRING },
                    implication: { type: Type.STRING },
                    recommendedAction: { type: Type.STRING },
                    sourceTokens: { type: Type.ARRAY, items: { type: Type.STRING } },
                    sourceQuestionIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
              },
              assumptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              missingDataNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              limitations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              nextSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());

      // Programmatic grounding check: keep only verified respondent tokens & question IDs
      const verifiedCodebook = Array.isArray(parsed.codebook)
        ? parsed.codebook.map((entry: any) => ({
            ...entry,
            exampleQuotes: Array.isArray(entry.exampleQuotes)
              ? entry.exampleQuotes.filter(
                  (q: any) =>
                    typeof q?.participantToken === 'string' &&
                    validTokens.has(q.participantToken)
                )
              : [],
          }))
        : [];

      const verifiedInsights = Array.isArray(parsed.insights)
        ? parsed.insights.map((row: any) => {
            const matchedTokens = Array.isArray(row?.sourceTokens)
              ? row.sourceTokens.filter(
                  (tok: unknown) => typeof tok === 'string' && validTokens.has(tok)
                )
              : [];
            const matchedQuestions = Array.isArray(row?.sourceQuestionIds)
              ? row.sourceQuestionIds.filter(
                  (qid: unknown) => typeof qid === 'string' && validQuestionIds.has(qid)
                )
              : [];
            return {
              ...row,
              sourceTokens: Array.from(new Set(matchedTokens)),
              sourceQuestionIds: Array.from(new Set(matchedQuestions)),
              verified: matchedTokens.length > 0 || matchedQuestions.length > 0,
            };
          })
        : [];

      res.json({
        ...parsed,
        codebook: verifiedCodebook,
        insights: verifiedInsights,
        meta: {
          totalQualRecords: qualRecords.length,
          analyzedQualRecords: cappedQualRecords.length,
        },
      });
    } catch (error) {
      console.error('Error in /api/gemini/analyze:', error);
      const message = error instanceof Error ? error.message : 'Failed to run mixed-methods synthesis.';
      res.status(500).json({ error: message });
    }
  });

  // AI-driven Executive Summary for PDF Report generation
  app.post('/api/gemini/executive-report', async (req, res) => {
    try {
      const { study, quantSummary, sentimentSummary, latestReport, qualSample } = req.body ?? {};
      if (!study || !quantSummary) {
        res.status(400).json({ error: 'study and quantSummary are required.' });
        return;
      }

      const scrubbedSample = (Array.isArray(qualSample) ? qualSample : [])
        .slice(0, 40)
        .map((item: any) => ({
          ...item,
          responses: Array.isArray(item?.responses)
            ? item.responses.map((r: any) => ({
                ...r,
                answer: scrubText(String(r?.answer || '')).slice(0, 1200),
                ...(r?.followUpAnswer
                  ? { followUpAnswer: scrubText(String(r.followUpAnswer)).slice(0, 800) }
                  : {}),
              }))
            : [],
        }));

      const ai = getGeminiClient();
      const prompt = `You are a senior corporate brand research director preparing an executive PDF readout.
Synthesize ONLY the verified study data below into an executive brief. NEVER invent statistics, percentages, or respondent quotes.

Study: ${String(study.title || '')} (Client: ${String(study.clientName || '')})
Goal: ${String(study.goal || '')}
Decision Context: ${String(study.decisionContext || '')}
Privacy Regime: ${String(study.privacyConfig?.regime || 'POPIA')}

Quantitative Summary:
${JSON.stringify(quantSummary, null, 2)}

Sentiment Summary:
${JSON.stringify(sentimentSummary || {}, null, 2)}

Existing Synthesis Report (if available):
${JSON.stringify(latestReport || {}, null, 2)}

Qualitative Sample (PII-scrubbed):
${JSON.stringify(scrubbedSample, null, 2)}

Generate crisp, plain-English executive prose grounded strictly in the numbers and quotes above. Keep methodology and limitations notes easy for non-researchers to understand (avoid academic jargon like "non-probability convenience sample" or "universal prevalence").`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveHeadline: { type: Type.STRING },
              executiveSummary: { type: Type.STRING },
              keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
              strategicRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
              methodologyAndComplianceNote: { type: Type.STRING },
              limitationsNote: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/gemini/executive-report:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate executive report.';
      res.status(500).json({ error: message });
    }
  });

  return app;
}

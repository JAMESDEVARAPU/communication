import { Router, type IRouter } from "express";
import { SENTENCES, TOPICS, GRAMMAR_QUESTIONS, getRandomItems } from "./data";
import { openai } from "@workspace/integrations-openai-ai-server";
import { textToSpeech, speechToText } from "@workspace/integrations-openai-ai-server/audio";
import {
  GetPracticeSentencesQueryParams,
  GetPracticeTopicsQueryParams,
  GetPracticeGrammarQueryParams,
  TextToSpeechBody,
  TranscribeSpeechBody,
  EvaluateListenSpeakBody,
  EvaluateTopicSpeechBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function safeParseJSON(text: string | null | undefined, fallback: Record<string, unknown> = {}): Record<string, unknown> {
  if (!text) return fallback;
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {}
    }
    return fallback;
  }
}

router.get("/practice/sentences", async (req, res): Promise<void> => {
  const parsed = GetPracticeSentencesQueryParams.safeParse(req.query);
  const count = parsed.success && parsed.data.count ? parsed.data.count : 5;
  const difficulty = parsed.success ? parsed.data.difficulty : undefined;

  let pool = SENTENCES;
  if (difficulty) {
    pool = SENTENCES.filter((s) => s.difficulty === difficulty);
  }

  const sentences = getRandomItems(pool, count);
  res.json(sentences);
});

router.get("/practice/topics", async (req, res): Promise<void> => {
  const parsed = GetPracticeTopicsQueryParams.safeParse(req.query);
  const count = parsed.success && parsed.data.count ? parsed.data.count : 5;
  const topics = getRandomItems(TOPICS, count);
  res.json(topics);
});

router.get("/practice/grammar", async (req, res): Promise<void> => {
  const parsed = GetPracticeGrammarQueryParams.safeParse(req.query);
  const count = parsed.success && parsed.data.count ? parsed.data.count : 12;
  const questions = getRandomItems(GRAMMAR_QUESTIONS, count);
  res.json(questions);
});

router.post("/practice/tts", async (req, res): Promise<void> => {
  const parsed = TextToSpeechBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { text, voice } = parsed.data;
  const audioBuffer = await textToSpeech(text, (voice as "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer") ?? "nova", "mp3");
  const base64Audio = audioBuffer.toString("base64");
  res.json({ audio: base64Audio });
});

router.post("/practice/transcribe", async (req, res): Promise<void> => {
  const parsed = TranscribeSpeechBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const audioBuffer = Buffer.from(parsed.data.audio, "base64");
  const transcript = await speechToText(audioBuffer, "webm");
  res.json({ transcript });
});

router.post("/practice/evaluate-listen", async (req, res): Promise<void> => {
  const parsed = EvaluateListenSpeakBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { original, transcript, mode } = parsed.data;

  const originalWords = original.toLowerCase().replace(/[^\w\s]/g, "").split(/\s+/);
  const transcriptWords = transcript.toLowerCase().replace(/[^\w\s]/g, "").split(/\s+/);

  const originalSet = new Set(originalWords);
  const transcriptSet = new Set(transcriptWords);

  const missingWords = originalWords.filter((w) => !transcriptSet.has(w));
  const extraWords = transcriptWords.filter((w) => !originalSet.has(w));

  const matchedCount = originalWords.filter((w) => transcriptSet.has(w)).length;
  const accuracy = Math.round((matchedCount / Math.max(originalWords.length, 1)) * 100);

  const incorrectWords: string[] = [];
  for (let i = 0; i < Math.min(originalWords.length, transcriptWords.length); i++) {
    if (originalWords[i] !== transcriptWords[i] && transcriptSet.has(originalWords[i])) {
      incorrectWords.push(transcriptWords[i] ?? "");
    }
  }

  const modeLabel = mode === "read-aloud" ? "read aloud" : "listen and repeat";

  const completion = await openai.chat.completions.create({
    model: "gpt-5-mini",
    max_completion_tokens: 500,
    messages: [
      {
        role: "system",
        content: "You are a professional spoken English coach evaluating a student's pronunciation and speech accuracy for the Cognizant communication assessment. Be constructive and specific.",
      },
      {
        role: "user",
        content: `Original sentence: "${original}"
Student's transcription: "${transcript}"
Mode: ${modeLabel}
Accuracy: ${accuracy}%
Missing words: ${missingWords.join(", ") || "none"}
Extra words: ${extraWords.join(", ") || "none"}

Please provide:
1. A brief feedback (2-3 sentences) on the student's performance
2. Specific pronunciation tips for any challenging words in the original sentence

Format your response as JSON with keys "feedback" and "pronunciationTips".`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const aiResponse = safeParseJSON(completion.choices[0]?.message?.content);

  const score = Math.max(0, Math.min(100, accuracy - missingWords.length * 2 - extraWords.length));

  res.json({
    score,
    accuracy,
    missingWords,
    extraWords,
    incorrectWords,
    feedback: aiResponse.feedback ?? "Keep practicing for better accuracy.",
    pronunciationTips: aiResponse.pronunciationTips ?? "Focus on clear enunciation of each word.",
  });
});

router.post("/practice/evaluate-topic", async (req, res): Promise<void> => {
  const parsed = EvaluateTopicSpeechBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { topic, transcript, durationSeconds } = parsed.data;

  if (!transcript || transcript.trim().length < 5) {
    res.json({
      overallScore: 0,
      fluencyScore: 0,
      grammarScore: 0,
      vocabularyScore: 0,
      coherenceScore: 0,
      fillerWordCount: 0,
      fillerWords: [],
      feedback: "No speech was detected. Please try again and speak clearly.",
      grammarCorrections: [],
      betterWordSuggestions: [],
      modelAnswer: "",
    });
    return;
  }

  const fillerWordPatterns = ["um", "uh", "like", "you know", "basically", "literally", "actually", "so", "right", "okay", "hmm"];
  const words = transcript.toLowerCase().split(/\s+/);
  const foundFillers = fillerWordPatterns.filter((f) => words.includes(f));
  const fillerCount = words.filter((w) => fillerWordPatterns.includes(w)).length;

  const completion = await openai.chat.completions.create({
    model: "gpt-5-mini",
    max_completion_tokens: 2000,
    messages: [
      {
        role: "system",
        content: "You are a professional English communication coach evaluating a student's speaking ability for the Cognizant placement assessment. Score strictly but fairly.",
      },
      {
        role: "user",
        content: `Topic: "${topic}"
Student's speech (${durationSeconds} seconds): "${transcript}"
Filler words detected: ${foundFillers.join(", ") || "none"} (count: ${fillerCount})

Evaluate the speech and respond with JSON containing:
- fluencyScore (0-100): smoothness, pace, no long pauses
- grammarScore (0-100): grammatical correctness
- vocabularyScore (0-100): word variety and appropriateness
- coherenceScore (0-100): logical flow, structure, relevance to topic
- feedback: 3-4 sentences of constructive feedback
- grammarCorrections: array of up to 3 specific grammar corrections (e.g. "You said X, should be Y")
- betterWordSuggestions: array of up to 3 vocabulary improvements (e.g. "Instead of X, use Y")
- modelAnswer: A 60-second model answer for this topic (150-200 words)`,
      },
    ],
    response_format: { type: "json_object" },
  });

  const ai = safeParseJSON(completion.choices[0]?.message?.content);

  const fluency = Math.max(0, Math.min(100, ai.fluencyScore ?? 60));
  const grammar = Math.max(0, Math.min(100, ai.grammarScore ?? 60));
  const vocabulary = Math.max(0, Math.min(100, ai.vocabularyScore ?? 60));
  const coherence = Math.max(0, Math.min(100, ai.coherenceScore ?? 60));
  const overall = Math.round((fluency + grammar + vocabulary + coherence) / 4);

  res.json({
    overallScore: overall,
    fluencyScore: fluency,
    grammarScore: grammar,
    vocabularyScore: vocabulary,
    coherenceScore: coherence,
    fillerWordCount: fillerCount,
    fillerWords: foundFillers,
    feedback: ai.feedback ?? "Good effort! Keep practicing to improve.",
    grammarCorrections: ai.grammarCorrections ?? [],
    betterWordSuggestions: ai.betterWordSuggestions ?? [],
    modelAnswer: ai.modelAnswer ?? "",
  });
});

export default router;

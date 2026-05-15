import { useState } from "react";
import {
  useGetPracticeTopics,
  useTranscribeSpeech,
  useEvaluateTopicSpeech,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Mic, Square, RefreshCcw, ArrowRight, Lightbulb, CheckCircle2, XCircle, BookOpen } from "lucide-react";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { useCountdown } from "@/hooks/use-countdown";

function ScoreBar({ label, score }: { label: string; score: number }) {
  const color = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm font-bold" style={{ color }}>{score}/100</span>
      </div>
      <div className="h-3 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function CircleTimer({ seconds, total }: { seconds: number; total: number }) {
  const r = 56;
  const circ = 2 * Math.PI * r;
  const offset = circ - (seconds / total) * circ;
  const danger = seconds <= 10;
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
        <circle
          cx="70" cy="70" r={r} fill="none"
          stroke={danger ? "#ef4444" : "#6366f1"}
          strokeWidth="10"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 70 70)"
          style={{ transition: "stroke-dashoffset 1s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-4xl font-black font-mono ${danger ? "text-destructive" : "text-foreground"}`}>{seconds}</span>
        <span className="text-xs text-muted-foreground">sec</span>
      </div>
    </div>
  );
}

export default function SpeakTopic() {
  const { data: topics, isLoading, refetch } = useGetPracticeTopics({ count: 5 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [state, setState] = useState<"idle" | "prep" | "recording" | "evaluating" | "results">("idle");
  const [result, setResult] = useState<any>(null);
  const [spokenSeconds, setSpokenSeconds] = useState(0);

  const transcribeMutation = useTranscribeSpeech();
  const evaluateMutation = useEvaluateTopicSpeech();
  const { startRecording, stopRecording } = useAudioRecorder();
  const prepTimer = useCountdown(90);
  const recordTimer = useCountdown(60);

  const currentTopic = topics?.[currentIndex];

  const handleStartPrep = () => {
    setState("prep");
    prepTimer.start(() => handleStartRecording());
  };

  const handleSkipPrep = () => {
    prepTimer.stop();
    handleStartRecording();
  };

  const handleStartRecording = () => {
    setState("recording");
    startRecording();
    recordTimer.start(async () => {
      await handleStopRecording();
    });
  };

  const handleStopRecording = async () => {
    const elapsed = 60 - recordTimer.secondsRemaining;
    setSpokenSeconds(elapsed);
    recordTimer.stop();
    setState("evaluating");
    try {
      const audioBase64 = await stopRecording();
      const { transcript } = await transcribeMutation.mutateAsync({ data: { audio: audioBase64 } });
      const evalResult = await evaluateMutation.mutateAsync({
        data: { topic: currentTopic!.topic, transcript, durationSeconds: elapsed },
      });
      setResult({ ...evalResult, transcript });
      setState("results");
    } catch {
      setState("idle");
    }
  };

  const handleNext = () => {
    setResult(null);
    setState("idle");
    if (currentIndex < (topics?.length || 0) - 1) {
      setCurrentIndex((p) => p + 1);
    } else {
      refetch();
      setCurrentIndex(0);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground animate-pulse">Loading topics...</p>
      </div>
    );
  }

  if (!topics || topics.length === 0) return null;

  const grade = result
    ? result.overallScore >= 85 ? { label: "Excellent", color: "text-emerald-600", border: "border-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/20" }
    : result.overallScore >= 70 ? { label: "Good", color: "text-blue-600", border: "border-blue-500", bg: "bg-blue-50 dark:bg-blue-950/20" }
    : result.overallScore >= 55 ? { label: "Average", color: "text-amber-600", border: "border-amber-500", bg: "bg-amber-50 dark:bg-amber-950/20" }
    : { label: "Needs Practice", color: "text-destructive", border: "border-destructive", bg: "bg-destructive/5" }
    : null;

  return (
    <div className="max-w-4xl mx-auto w-full pt-8 space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Speak on Topic</h1>
          <p className="text-muted-foreground mt-1">90s to prepare · 60s to speak · AI evaluates instantly</p>
        </div>
        <div className="text-sm font-semibold px-3 py-1.5 bg-indigo-100 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400 rounded-full">
          {currentIndex + 1} / {topics.length}
        </div>
      </div>

      {/* Topic card - always visible */}
      <Card className="shadow-lg border-primary/10 overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-indigo-500 to-purple-500" />
        <CardContent className="p-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Your Topic</p>
          <h2 className="text-2xl md:text-3xl font-bold text-foreground leading-snug">
            "{currentTopic.topic}"
          </h2>
          <span className="inline-block mt-3 px-2 py-1 bg-muted/50 rounded-full text-xs text-muted-foreground">{currentTopic.category}</span>
        </CardContent>
      </Card>

      {state === "idle" && (
        <Card>
          <CardContent className="p-8 text-center space-y-5">
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              You will get <strong>90 seconds</strong> to prepare your thoughts with hints, then <strong>60 seconds</strong> to speak. AI will evaluate your fluency, grammar, vocabulary, and coherence.
            </p>
            <Button onClick={handleStartPrep} size="lg" className="w-full max-w-sm bg-indigo-600 hover:bg-indigo-700 text-lg py-6">
              Start Preparation (90s)
            </Button>
          </CardContent>
        </Card>
      )}

      {state === "prep" && (
        <Card>
          <CardContent className="p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Preparation Time</p>
                <div className="text-5xl font-black font-mono text-indigo-600">
                  {Math.floor(prepTimer.secondsRemaining / 60)}:{(prepTimer.secondsRemaining % 60).toString().padStart(2, "0")}
                </div>
              </div>
              <Button onClick={handleSkipPrep} variant="outline" size="sm">
                Skip to Speaking
              </Button>
            </div>

            <div className="p-5 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900 rounded-xl">
              <h4 className="flex items-center gap-2 font-semibold text-indigo-700 dark:text-indigo-300 mb-3">
                <Lightbulb className="w-4 h-4" /> Speaking Hints
              </h4>
              <ul className="space-y-2">
                {currentTopic.hints.map((hint, i) => (
                  <li key={i} className="flex gap-3 text-sm text-indigo-900/80 dark:text-indigo-200/80">
                    <span className="shrink-0 w-5 h-5 rounded-full bg-indigo-200 dark:bg-indigo-800 flex items-center justify-center text-xs font-bold">{i + 1}</span>
                    {hint}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {state === "recording" && (
        <Card className="border-destructive/30">
          <CardContent className="p-8 flex flex-col items-center space-y-6">
            <CircleTimer seconds={recordTimer.secondsRemaining} total={60} />
            <div className="flex items-center gap-2 text-destructive font-semibold">
              <span className="w-3 h-3 rounded-full bg-destructive animate-pulse" />
              Recording Live — speak clearly
            </div>
            <Button onClick={handleStopRecording} variant="destructive" size="lg" className="w-full max-w-sm py-5 text-lg">
              <Square className="w-5 h-5 mr-2" /> Finish Speaking
            </Button>
          </CardContent>
        </Card>
      )}

      {state === "evaluating" && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 space-y-4">
            <RefreshCcw className="w-12 h-12 text-primary animate-spin" />
            <p className="font-semibold text-xl">Analyzing your speech...</p>
            <p className="text-muted-foreground text-sm">Evaluating fluency, grammar, vocabulary, and coherence</p>
          </CardContent>
        </Card>
      )}

      {state === "results" && result && grade && (
        <div className="space-y-4 animate-in slide-in-from-bottom-4 duration-500">
          {/* Overall score */}
          <Card className={`border-2 ${grade.border} ${grade.bg}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-xl font-bold">Overall Score</h2>
                  <p className="text-sm text-muted-foreground">{spokenSeconds}s of speech analyzed</p>
                </div>
                <div className="text-right">
                  <div className={`text-5xl font-black ${grade.color}`}>{result.overallScore}</div>
                  <div className="text-sm text-muted-foreground">/100</div>
                  <div className={`text-sm font-bold ${grade.color}`}>{grade.label}</div>
                </div>
              </div>
              <div className="space-y-3">
                <ScoreBar label="Fluency" score={result.fluencyScore} />
                <ScoreBar label="Grammar" score={result.grammarScore} />
                <ScoreBar label="Vocabulary" score={result.vocabularyScore} />
                <ScoreBar label="Coherence" score={result.coherenceScore} />
              </div>
            </CardContent>
          </Card>

          {/* Your speech */}
          {result.transcript && (
            <Card>
              <CardContent className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">What You Said</p>
                <p className="text-sm italic text-foreground/80 bg-muted/30 rounded-lg p-3 leading-relaxed">"{result.transcript}"</p>
              </CardContent>
            </Card>
          )}

          {/* Filler words */}
          {result.fillerWordCount > 0 && (
            <Card className="border-amber-300/50 bg-amber-50 dark:bg-amber-950/10">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  <h4 className="font-semibold text-sm text-amber-700 dark:text-amber-400">
                    Filler Words Detected: {result.fillerWordCount}
                  </h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.fillerWords.map((w: string, i: number) => (
                    <span key={i} className="px-2.5 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-full text-xs font-semibold">"{w}"</span>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {/* Grammar corrections */}
            {result.grammarCorrections?.length > 0 && (
              <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950/10">
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <XCircle className="w-4 h-4 text-orange-600" />
                    <h4 className="font-semibold text-sm text-orange-700 dark:text-orange-400">Grammar Corrections</h4>
                  </div>
                  <ul className="space-y-2">
                    {result.grammarCorrections.map((c: string, i: number) => (
                      <li key={i} className="text-sm text-orange-900/80 dark:text-orange-200/80 flex gap-2">
                        <span className="text-orange-400 font-bold shrink-0">{i + 1}.</span>{c}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Vocabulary */}
            {result.betterWordSuggestions?.length > 0 && (
              <Card className="border-emerald-200 bg-emerald-50 dark:bg-emerald-950/10">
                <CardContent className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <h4 className="font-semibold text-sm text-emerald-700 dark:text-emerald-400">Better Word Choices</h4>
                  </div>
                  <ul className="space-y-2">
                    {result.betterWordSuggestions.map((s: string, i: number) => (
                      <li key={i} className="text-sm text-emerald-900/80 dark:text-emerald-200/80 flex gap-2">
                        <span className="text-emerald-500 font-bold shrink-0">{i + 1}.</span>{s}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Feedback */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <h4 className="font-semibold text-sm text-primary">Coach Feedback</h4>
              </div>
              <p className="text-sm leading-relaxed">{result.feedback}</p>
            </CardContent>
          </Card>

          {/* Model answer */}
          {result.modelAnswer && (
            <Card className="border-muted">
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="w-4 h-4 text-muted-foreground" />
                  <h4 className="font-semibold text-sm text-foreground">Model Answer</h4>
                  <span className="text-xs text-muted-foreground">(60s example)</span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed italic">"{result.modelAnswer}"</p>
              </CardContent>
            </Card>
          )}

          <Button onClick={handleNext} size="lg" className="w-full bg-indigo-600 hover:bg-indigo-700">
            Next Topic <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      )}
    </div>
  );
}

function AlertCircle({ className }: { className?: string }) {
  return (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

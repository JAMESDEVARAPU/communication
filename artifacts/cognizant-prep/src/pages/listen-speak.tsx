import { useState } from "react";
import {
  useGetPracticeSentences,
  useTextToSpeech,
  useTranscribeSpeech,
  useEvaluateListenSpeak,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Volume2, Mic, Square, RefreshCcw, ArrowRight, Play, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { useCountdown } from "@/hooks/use-countdown";
import { useAudioPlayback } from "@/hooks/use-audio-playback";

function ScoreRing({ score, label, color }: { score: number; label: string; color: string }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="100" height="100" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
        <circle
          cx="50" cy="50" r={r} fill="none"
          stroke={color} strokeWidth="8"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontSize="18" fontWeight="bold" fill="currentColor">
          {score}
        </text>
      </svg>
      <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</span>
    </div>
  );
}

function WordHighlight({ original, missingWords, extraWords, incorrectWords }: {
  original: string;
  missingWords: string[];
  extraWords: string[];
  incorrectWords: string[];
}) {
  const words = original.split(" ");
  const missing = new Set(missingWords.map(w => w.toLowerCase()));
  const incorrect = new Set(incorrectWords.map(w => w.toLowerCase()));

  return (
    <div className="flex flex-wrap gap-x-2 gap-y-1 justify-center">
      {words.map((word, i) => {
        const clean = word.toLowerCase().replace(/[^\w]/g, "");
        const isMissing = missing.has(clean);
        const isIncorrect = incorrect.has(clean);
        return (
          <span
            key={i}
            className={`px-2 py-0.5 rounded text-sm font-medium ${
              isMissing
                ? "bg-destructive/15 text-destructive border border-destructive/30"
                : isIncorrect
                ? "bg-orange-100 text-orange-700 border border-orange-300 dark:bg-orange-950/20 dark:text-orange-400"
                : "bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/20 dark:text-emerald-400"
            }`}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
}

export default function ListenSpeak() {
  const { data: sentences, isLoading, refetch } = useGetPracticeSentences({ count: 5 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [state, setState] = useState<"idle" | "playing" | "recording" | "evaluating" | "results">("idle");
  const [result, setResult] = useState<any>(null);
  const [audioPlayed, setAudioPlayed] = useState(false);

  const ttsMutation = useTextToSpeech();
  const transcribeMutation = useTranscribeSpeech();
  const evaluateMutation = useEvaluateListenSpeak();

  const { startRecording, stopRecording } = useAudioRecorder();
  const { isPlaying, playBase64 } = useAudioPlayback();
  const recordTimer = useCountdown(14);

  const currentSentence = sentences?.[currentIndex];

  const handlePlayAudio = async () => {
    if (!currentSentence) return;
    setState("playing");
    try {
      const { audio } = await ttsMutation.mutateAsync({ data: { text: currentSentence.text } });
      playBase64(audio, () => {
        setState("idle");
        setAudioPlayed(true);
      });
    } catch {
      setState("idle");
    }
  };

  const handleStartRecording = () => {
    setState("recording");
    startRecording();
    recordTimer.start(async () => {
      await handleStopRecording();
    });
  };

  const handleStopRecording = async () => {
    recordTimer.stop();
    setState("evaluating");
    try {
      const audioBase64 = await stopRecording();
      const { transcript } = await transcribeMutation.mutateAsync({ data: { audio: audioBase64 } });
      const evalResult = await evaluateMutation.mutateAsync({
        data: { original: currentSentence!.text, transcript, mode: "listen-speak" },
      });
      setResult({ ...evalResult, transcript });
      setState("results");
    } catch {
      setState("idle");
    }
  };

  const handleNext = () => {
    setResult(null);
    setAudioPlayed(false);
    setState("idle");
    if (currentIndex < (sentences?.length || 0) - 1) {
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
        <p className="text-muted-foreground animate-pulse">Loading exercises...</p>
      </div>
    );
  }

  if (!sentences || sentences.length === 0) return null;

  return (
    <div className="max-w-3xl mx-auto w-full pt-8 space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Listen &amp; Speak</h1>
          <p className="text-muted-foreground mt-1">Listen carefully, then repeat exactly what you heard.</p>
        </div>
        <div className="text-sm font-semibold px-3 py-1.5 bg-primary/10 text-primary rounded-full">
          {currentIndex + 1} / {sentences.length}
        </div>
      </div>

      {state === "results" && result ? (
        <div className="space-y-4 animate-in slide-in-from-bottom-4 duration-500">
          {/* Score banner */}
          <Card className={`border-2 ${result.score >= 80 ? "border-emerald-500" : result.score >= 60 ? "border-amber-500" : "border-destructive"}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">Your Result</h2>
                <span className={`text-3xl font-black ${result.score >= 80 ? "text-emerald-600" : result.score >= 60 ? "text-amber-600" : "text-destructive"}`}>
                  {result.score >= 80 ? "Excellent" : result.score >= 60 ? "Good" : "Needs Work"}
                </span>
              </div>
              <div className="flex justify-around">
                <ScoreRing score={result.score} label="Score" color={result.score >= 80 ? "#10b981" : result.score >= 60 ? "#f59e0b" : "#ef4444"} />
                <ScoreRing score={result.accuracy} label="Accuracy" color="#6366f1" />
              </div>
            </CardContent>
          </Card>

          {/* Word analysis */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Word-by-Word Analysis</h3>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Original sentence:</p>
                <WordHighlight
                  original={currentSentence!.text}
                  missingWords={result.missingWords}
                  extraWords={result.extraWords}
                  incorrectWords={result.incorrectWords}
                />
              </div>
              {result.transcript && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">What you said:</p>
                  <p className="text-sm italic text-foreground/80 bg-muted/30 rounded-lg px-3 py-2">"{result.transcript}"</p>
                </div>
              )}
              <div className="flex flex-wrap gap-3 text-xs pt-1">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-200 border border-emerald-400 inline-block" /> Correct</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-destructive/15 border border-destructive/30 inline-block" /> Missing</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-orange-100 border border-orange-300 inline-block" /> Incorrect</span>
              </div>
            </CardContent>
          </Card>

          {/* Detailed word lists */}
          {(result.missingWords.length > 0 || result.extraWords.length > 0) && (
            <div className="grid grid-cols-2 gap-4">
              {result.missingWords.length > 0 && (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <XCircle className="w-4 h-4 text-destructive" />
                      <h4 className="font-semibold text-sm text-destructive">Missing Words ({result.missingWords.length})</h4>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.missingWords.map((w: string, i: number) => (
                        <span key={i} className="px-2 py-0.5 bg-destructive/15 text-destructive rounded text-xs font-medium">{w}</span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {result.extraWords.length > 0 && (
                <Card className="border-amber-300/50 bg-amber-50 dark:bg-amber-950/10">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <h4 className="font-semibold text-sm text-amber-700 dark:text-amber-400">Extra Words ({result.extraWords.length})</h4>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.extraWords.map((w: string, i: number) => (
                        <span key={i} className="px-2 py-0.5 bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400 rounded text-xs font-medium">{w}</span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* AI Feedback */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <h4 className="font-semibold text-sm text-primary">AI Coach Feedback</h4>
              </div>
              <p className="text-sm leading-relaxed">{result.feedback}</p>
              {result.pronunciationTips && (
                <div className="pt-2 border-t border-primary/20">
                  <p className="text-xs font-semibold text-primary mb-1">Pronunciation Tips:</p>
                  <p className="text-sm text-muted-foreground">{result.pronunciationTips}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Button onClick={handleNext} className="w-full" size="lg">
            Next Sentence <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      ) : (
        <Card className="shadow-md border-primary/10">
          <CardContent className="p-8 flex flex-col items-center text-center space-y-8">
            <div className={`p-8 rounded-full ${state === "playing" ? "bg-primary/10" : "bg-muted/30"}`}>
              <Volume2 className={`w-16 h-16 ${state === "playing" ? "text-primary animate-pulse" : "text-muted-foreground"}`} />
            </div>

            <div className="space-y-3 w-full max-w-sm">
              {state === "idle" && (
                <>
                  <Button
                    onClick={handlePlayAudio}
                    className="w-full" size="lg"
                    disabled={ttsMutation.isPending || isPlaying}
                  >
                    {ttsMutation.isPending ? "Loading Audio..." : "Play Sentence"} <Play className="w-4 h-4 ml-2" />
                  </Button>
                  <Button
                    onClick={handleStartRecording}
                    variant="outline" className="w-full" size="lg"
                    disabled={!audioPlayed}
                  >
                    <Mic className="w-4 h-4 mr-2" />
                    {audioPlayed ? "Start Recording (14s)" : "Play audio first"}
                  </Button>
                  {!audioPlayed && (
                    <p className="text-xs text-muted-foreground">Listen to the sentence before recording your answer</p>
                  )}
                </>
              )}

              {state === "playing" && (
                <p className="text-primary font-semibold animate-pulse text-lg">Listen carefully...</p>
              )}

              {state === "recording" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-2 text-destructive font-bold text-xl">
                    <span className="w-3 h-3 rounded-full bg-destructive animate-pulse" />
                    Recording — {recordTimer.secondsRemaining}s left
                  </div>
                  <Progress value={((14 - recordTimer.secondsRemaining) / 14) * 100} className="h-3" />
                  <Button onClick={handleStopRecording} variant="destructive" className="w-full" size="lg">
                    <Square className="w-4 h-4 mr-2" /> Stop Recording
                  </Button>
                </div>
              )}

              {state === "evaluating" && (
                <div className="flex flex-col items-center text-primary space-y-3 py-4">
                  <RefreshCcw className="w-10 h-10 animate-spin" />
                  <span className="font-semibold text-lg">Evaluating your response...</span>
                  <span className="text-sm text-muted-foreground">AI is comparing your speech to the original</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

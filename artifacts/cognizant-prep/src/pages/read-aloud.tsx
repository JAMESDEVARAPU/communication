import { useState } from "react";
import {
  useGetPracticeSentences,
  useTranscribeSpeech,
  useEvaluateListenSpeak,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Mic, Square, RefreshCcw, ArrowRight, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { useCountdown } from "@/hooks/use-countdown";

function ScoreBar({ label, score, color }: { label: string; score: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-bold" style={{ color }}>{score}%</span>
      </div>
      <div className="h-2.5 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function WordHighlight({ original, missingWords, incorrectWords }: {
  original: string;
  missingWords: string[];
  incorrectWords: string[];
}) {
  const missing = new Set(missingWords.map(w => w.toLowerCase()));
  const incorrect = new Set(incorrectWords.map(w => w.toLowerCase()));
  const words = original.split(" ");

  return (
    <div className="flex flex-wrap gap-x-2 gap-y-1.5">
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

export default function ReadAloud() {
  const { data: sentences, isLoading, refetch } = useGetPracticeSentences({ count: 5 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [state, setState] = useState<"idle" | "recording" | "evaluating" | "results">("idle");
  const [result, setResult] = useState<any>(null);

  const transcribeMutation = useTranscribeSpeech();
  const evaluateMutation = useEvaluateListenSpeak();
  const { startRecording, stopRecording } = useAudioRecorder();
  const recordTimer = useCountdown(15);

  const currentSentence = sentences?.[currentIndex];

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
        data: { original: currentSentence!.text, transcript, mode: "read-aloud" },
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

  const grade = result
    ? result.score >= 90 ? { label: "Excellent", color: "text-emerald-600", border: "border-emerald-500" }
    : result.score >= 75 ? { label: "Good", color: "text-blue-600", border: "border-blue-500" }
    : result.score >= 55 ? { label: "Average", color: "text-amber-600", border: "border-amber-500" }
    : { label: "Needs Practice", color: "text-destructive", border: "border-destructive" }
    : null;

  return (
    <div className="max-w-4xl mx-auto w-full pt-8 space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Read Aloud</h1>
          <p className="text-muted-foreground mt-1">Read the sentence below clearly and confidently in 15 seconds.</p>
        </div>
        <div className="text-sm font-semibold px-3 py-1.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 rounded-full">
          {currentIndex + 1} / {sentences.length}
        </div>
      </div>

      {/* Sentence display - always visible */}
      <Card className="shadow-lg border-primary/10 overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-400 to-teal-500" />
        <CardContent className="p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Read this sentence aloud:</p>
          <h2 className="text-2xl md:text-3xl font-serif leading-relaxed font-medium text-center">
            "{currentSentence.text}"
          </h2>
          <div className="flex justify-center gap-4 mt-4 text-xs text-muted-foreground">
            <span className="px-2 py-1 bg-muted/50 rounded-full">{currentSentence.category}</span>
            <span className="px-2 py-1 bg-muted/50 rounded-full capitalize">{currentSentence.difficulty}</span>
          </div>
        </CardContent>
      </Card>

      {state === "results" && result && grade ? (
        <div className="space-y-4 animate-in slide-in-from-bottom-4 duration-500">
          {/* Grade card */}
          <Card className={`border-2 ${grade.border}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-bold">Evaluation Result</h2>
                <span className={`text-2xl font-black ${grade.color}`}>{grade.label}</span>
              </div>
              <div className="space-y-4">
                <ScoreBar label="Overall Score" score={result.score} color={result.score >= 80 ? "#10b981" : result.score >= 60 ? "#f59e0b" : "#ef4444"} />
                <ScoreBar label="Word Accuracy" score={result.accuracy} color="#6366f1" />
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="bg-muted/30 rounded-lg p-3">
                  <div className="text-2xl font-bold text-emerald-600">
                    {currentSentence.text.split(" ").length - result.missingWords.length}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">Words Correct</div>
                </div>
                <div className="bg-destructive/5 rounded-lg p-3">
                  <div className="text-2xl font-bold text-destructive">{result.missingWords.length}</div>
                  <div className="text-xs text-muted-foreground mt-1">Words Missed</div>
                </div>
                <div className="bg-amber-50 dark:bg-amber-950/10 rounded-lg p-3">
                  <div className="text-2xl font-bold text-amber-600">{result.extraWords.length}</div>
                  <div className="text-xs text-muted-foreground mt-1">Extra Words</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Word analysis */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Word-by-Word Breakdown</h3>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Original (highlighted by accuracy):</p>
                <WordHighlight
                  original={currentSentence.text}
                  missingWords={result.missingWords}
                  incorrectWords={result.incorrectWords}
                />
              </div>
              {result.transcript && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">What you said:</p>
                  <p className="text-sm italic bg-muted/30 rounded-lg px-3 py-2">"{result.transcript}"</p>
                </div>
              )}
              <div className="flex flex-wrap gap-3 text-xs border-t pt-3">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-200 border border-emerald-400" /> Correct</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-destructive/15 border border-destructive/30" /> Missed/Wrong</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-orange-100 border border-orange-300" /> Mispronounced</span>
              </div>
            </CardContent>
          </Card>

          {/* Word lists */}
          {(result.missingWords.length > 0 || result.extraWords.length > 0) && (
            <div className="grid grid-cols-2 gap-4">
              {result.missingWords.length > 0 && (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <XCircle className="w-4 h-4 text-destructive" />
                      <span className="text-sm font-semibold text-destructive">Missed ({result.missingWords.length})</span>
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
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <span className="text-sm font-semibold text-amber-600">Extra ({result.extraWords.length})</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.extraWords.map((w: string, i: number) => (
                        <span key={i} className="px-2 py-0.5 bg-amber-100 text-amber-700 dark:bg-amber-900/20 rounded text-xs font-medium">{w}</span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Feedback */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-5 space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <span className="font-semibold text-sm text-primary">Coach Feedback</span>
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

          <Button onClick={handleNext} className="w-full bg-emerald-600 hover:bg-emerald-700" size="lg">
            Next Sentence <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      ) : (
        <Card className="border-primary/10">
          <CardContent className="p-8">
            <div className="flex flex-col items-center space-y-6">
              {state === "idle" && (
                <Button onClick={handleStartRecording} className="w-full max-w-sm py-8 text-lg bg-emerald-600 hover:bg-emerald-700" size="lg">
                  <Mic className="w-6 h-6 mr-3" /> Start Recording (15s)
                </Button>
              )}

              {state === "recording" && (
                <div className="w-full max-w-md space-y-5">
                  <div className="text-center">
                    <div className="text-6xl font-black font-mono text-destructive">{recordTimer.secondsRemaining}</div>
                    <p className="text-sm text-muted-foreground mt-1">seconds remaining</p>
                  </div>
                  <Progress value={((15 - recordTimer.secondsRemaining) / 15) * 100} className="h-4 bg-secondary" />
                  <div className="flex items-center justify-center gap-2 text-destructive font-semibold">
                    <span className="w-3 h-3 rounded-full bg-destructive animate-pulse" />
                    Recording in progress
                  </div>
                  <Button onClick={handleStopRecording} variant="destructive" className="w-full py-6 text-lg">
                    <Square className="w-5 h-5 mr-2" /> Stop &amp; Submit
                  </Button>
                </div>
              )}

              {state === "evaluating" && (
                <div className="flex flex-col items-center text-primary space-y-4 py-8">
                  <RefreshCcw className="w-12 h-12 animate-spin" />
                  <div className="text-center">
                    <p className="font-semibold text-lg">Analyzing your reading...</p>
                    <p className="text-sm text-muted-foreground mt-1">Checking pronunciation and word accuracy</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

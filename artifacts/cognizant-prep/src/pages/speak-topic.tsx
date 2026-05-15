import { useState } from "react";
import { 
  useGetPracticeTopics, 
  useTranscribeSpeech, 
  useEvaluateTopicSpeech 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Mic, Square, RefreshCcw, ArrowRight, Lightbulb } from "lucide-react";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { useCountdown } from "@/hooks/use-countdown";

export default function SpeakTopic() {
  const { data: topics, isLoading, refetch } = useGetPracticeTopics({ count: 5 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [state, setState] = useState<"idle" | "prep" | "recording" | "evaluating" | "results">("idle");
  const [result, setResult] = useState<any>(null);

  const transcribeMutation = useTranscribeSpeech();
  const evaluateMutation = useEvaluateTopicSpeech();

  const { startRecording, stopRecording } = useAudioRecorder();
  const prepTimer = useCountdown(90);
  const recordTimer = useCountdown(60);

  const currentTopic = topics?.[currentIndex];

  const handleStartPrep = () => {
    setState("prep");
    prepTimer.start(() => {
      handleStartRecording();
    });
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
    recordTimer.stop();
    setState("evaluating");
    try {
      const audioBase64 = await stopRecording();
      const { transcript } = await transcribeMutation.mutateAsync({ data: { audio: audioBase64 } });
      const evalResult = await evaluateMutation.mutateAsync({ 
        data: { topic: currentTopic!.topic, transcript, durationSeconds: 60 - recordTimer.secondsRemaining } 
      });
      setResult(evalResult);
      setState("results");
    } catch (err) {
      console.error(err);
      setState("idle");
    }
  };

  const handleNext = () => {
    setResult(null);
    setState("idle");
    if (currentIndex < (topics?.length || 0) - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      refetch();
      setCurrentIndex(0);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground animate-pulse">Loading topics...</p>
      </div>
    );
  }

  if (!topics || topics.length === 0) return null;

  return (
    <div className="max-w-4xl mx-auto w-full pt-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Speak on Topic</h1>
          <p className="text-muted-foreground mt-1">90s to prepare, 60s to speak.</p>
        </div>
        <div className="text-sm font-medium px-3 py-1 bg-secondary rounded-full">
          {currentIndex + 1} / {topics.length}
        </div>
      </div>

      <Card className="shadow-lg border-primary/10 overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500"></div>
        <CardContent className="p-8 lg:p-12">
          
          <div className="mb-10 text-center">
            <h2 className="text-sm font-semibold text-primary uppercase tracking-widest mb-4">Topic</h2>
            <h3 className="text-3xl lg:text-4xl font-bold text-foreground leading-tight">
              "{currentTopic.topic}"
            </h3>
          </div>

          {state === "idle" && (
            <div className="max-w-sm mx-auto text-center space-y-6">
              <div className="text-sm text-muted-foreground p-4 bg-muted/30 rounded-lg">
                You will have exactly 90 seconds to prepare your thoughts, followed by 60 seconds to speak.
              </div>
              <Button onClick={handleStartPrep} size="lg" className="w-full text-lg py-6 bg-indigo-600 hover:bg-indigo-700">
                Start Preparation (90s)
              </Button>
            </div>
          )}

          {state === "prep" && (
            <div className="max-w-xl mx-auto space-y-8">
              <div className="text-center space-y-2">
                <div className="text-5xl font-bold text-indigo-600 font-mono tracking-tighter">
                  {Math.floor(prepTimer.secondsRemaining / 60)}:{(prepTimer.secondsRemaining % 60).toString().padStart(2, '0')}
                </div>
                <p className="text-sm text-muted-foreground uppercase tracking-widest">Preparation Time</p>
              </div>
              
              <div className="p-6 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900 rounded-xl">
                <h4 className="flex items-center gap-2 font-semibold text-indigo-800 dark:text-indigo-300 mb-4">
                  <Lightbulb className="w-5 h-5" /> Helpful Hints
                </h4>
                <ul className="space-y-3">
                  {currentTopic.hints.map((hint, i) => (
                    <li key={i} className="flex gap-3 text-sm text-indigo-900/80 dark:text-indigo-200/80">
                      <span className="shrink-0 w-5 h-5 rounded-full bg-indigo-200 dark:bg-indigo-800 flex items-center justify-center text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {i + 1}
                      </span>
                      {hint}
                    </li>
                  ))}
                </ul>
              </div>

              <Button onClick={handleSkipPrep} variant="outline" className="w-full">
                Skip Prep & Start Speaking
              </Button>
            </div>
          )}

          {state === "recording" && (
            <div className="max-w-sm mx-auto space-y-8 text-center py-8">
              <div className="space-y-4">
                <div className="flex justify-center">
                  <div className="relative">
                    <div className="w-32 h-32 rounded-full border-8 border-muted flex items-center justify-center">
                      <div className="text-4xl font-bold text-destructive">
                        {recordTimer.secondsRemaining}
                      </div>
                    </div>
                    <svg className="absolute top-0 left-0 w-full h-full -rotate-90">
                      <circle
                        cx="64"
                        cy="64"
                        r="56"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="8"
                        className="text-destructive transition-all duration-1000 ease-linear"
                        strokeDasharray="352"
                        strokeDashoffset={352 - (recordTimer.secondsRemaining / 60) * 352}
                      />
                    </svg>
                  </div>
                </div>
                <div className="flex items-center justify-center gap-2 text-destructive font-semibold">
                  <span className="w-3 h-3 rounded-full bg-destructive animate-pulse"></span>
                  Recording live
                </div>
              </div>
              <Button onClick={handleStopRecording} variant="destructive" size="lg" className="w-full py-6 text-lg">
                <Square className="w-5 h-5 mr-2" /> Finish Early
              </Button>
            </div>
          )}

          {state === "evaluating" && (
            <div className="flex flex-col items-center justify-center py-12 text-primary space-y-6">
              <RefreshCcw className="w-12 h-12 animate-spin" />
              <div className="text-center">
                <span className="font-semibold text-xl block">Analyzing speech patterns...</span>
                <span className="text-muted-foreground text-sm">Evaluating fluency, vocabulary, and grammar.</span>
              </div>
            </div>
          )}

          {state === "results" && (
            <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="col-span-2 md:col-span-1 p-4 bg-primary/10 rounded-xl border border-primary/20 text-center">
                  <div className="text-3xl font-bold text-primary mb-1">{result.overallScore}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Overall</div>
                </div>
                <div className="p-4 bg-muted/30 rounded-xl border text-center">
                  <div className="text-2xl font-bold mb-1">{result.fluencyScore}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider">Fluency</div>
                </div>
                <div className="p-4 bg-muted/30 rounded-xl border text-center">
                  <div className="text-2xl font-bold mb-1">{result.grammarScore}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider">Grammar</div>
                </div>
                <div className="p-4 bg-muted/30 rounded-xl border text-center">
                  <div className="text-2xl font-bold mb-1">{result.vocabularyScore}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider">Vocab</div>
                </div>
                <div className="p-4 bg-muted/30 rounded-xl border text-center">
                  <div className="text-2xl font-bold mb-1">{result.coherenceScore}</div>
                  <div className="text-xs text-muted-foreground uppercase tracking-wider">Coherence</div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-6">
                  <div className="p-5 bg-background border rounded-xl shadow-sm">
                    <h4 className="font-semibold text-sm mb-3 text-foreground uppercase tracking-wider">Feedback</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">{result.feedback}</p>
                  </div>
                  
                  {result.fillerWordCount > 0 && (
                    <div className="p-5 bg-destructive/5 border border-destructive/20 rounded-xl">
                      <h4 className="font-semibold text-sm mb-2 text-destructive uppercase tracking-wider">Filler Words</h4>
                      <p className="text-sm text-muted-foreground mb-3">You used {result.fillerWordCount} filler words.</p>
                      <div className="flex flex-wrap gap-2">
                        {result.fillerWords.map((w: string, i: number) => (
                          <span key={i} className="px-2 py-1 bg-destructive/10 text-destructive text-xs rounded-md font-medium">
                            {w}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-6">
                  {result.grammarCorrections?.length > 0 && (
                    <div className="p-5 bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900 rounded-xl">
                      <h4 className="font-semibold text-sm mb-3 text-orange-800 dark:text-orange-400 uppercase tracking-wider">Grammar Corrections</h4>
                      <ul className="space-y-2 text-sm text-orange-900/80 dark:text-orange-200/80 list-disc list-inside pl-4">
                        {result.grammarCorrections.map((c: string, i: number) => <li key={i}>{c}</li>)}
                      </ul>
                    </div>
                  )}
                  
                  {result.betterWordSuggestions?.length > 0 && (
                    <div className="p-5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 rounded-xl">
                      <h4 className="font-semibold text-sm mb-3 text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">Vocabulary Upgrades</h4>
                      <ul className="space-y-2 text-sm text-emerald-900/80 dark:text-emerald-200/80 list-disc list-inside pl-4">
                        {result.betterWordSuggestions.map((s: string, i: number) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 bg-muted/20 border rounded-xl">
                <h4 className="font-semibold text-sm mb-4 text-foreground uppercase tracking-wider flex items-center gap-2">
                  <Lightbulb className="w-4 h-4" /> Model Answer
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed italic">"{result.modelAnswer}"</p>
              </div>
              
              <div className="pt-4 flex justify-end">
                <Button onClick={handleNext} size="lg" className="w-full md:w-auto">
                  Next Topic <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </div>
          )}

        </CardContent>
      </Card>
    </div>
  );
}

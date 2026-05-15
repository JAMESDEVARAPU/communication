import { useState } from "react";
import { 
  useGetPracticeSentences, 
  useTranscribeSpeech, 
  useEvaluateListenSpeak 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Mic, Square, RefreshCcw, ArrowRight } from "lucide-react";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { useCountdown } from "@/hooks/use-countdown";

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
        data: { original: currentSentence!.text, transcript, mode: "read-aloud" } 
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
    if (currentIndex < (sentences?.length || 0) - 1) {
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
        <p className="text-muted-foreground animate-pulse">Loading exercises...</p>
      </div>
    );
  }

  if (!sentences || sentences.length === 0) return null;

  return (
    <div className="max-w-4xl mx-auto w-full pt-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Read Aloud</h1>
          <p className="text-muted-foreground mt-1">Read the sentence clearly and confidently.</p>
        </div>
        <div className="text-sm font-medium px-3 py-1 bg-secondary rounded-full">
          {currentIndex + 1} / {sentences.length}
        </div>
      </div>

      <Card className="shadow-lg border-primary/10 overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-emerald-600"></div>
        <CardContent className="p-10 flex flex-col items-center space-y-8">
          
          <div className="w-full bg-muted/20 p-8 rounded-xl border border-border/50 min-h-[160px] flex items-center justify-center">
            <h2 className="text-2xl md:text-3xl font-serif text-center leading-relaxed font-medium">
              "{currentSentence.text}"
            </h2>
          </div>

          {state === "results" ? (
            <div className="w-full space-y-6 animate-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 bg-background rounded-xl border">
                <div className="flex items-center justify-center gap-8 mb-6">
                  <div className="text-center">
                    <div className="text-4xl font-bold text-primary">{result.score}%</div>
                    <div className="text-sm text-muted-foreground">Score</div>
                  </div>
                  <div className="w-px h-12 bg-border"></div>
                  <div className="text-center">
                    <div className="text-4xl font-bold text-emerald-500">{result.accuracy}%</div>
                    <div className="text-sm text-muted-foreground">Accuracy</div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="p-4 bg-muted/30 rounded-lg border">
                    <h4 className="font-semibold text-sm mb-2 text-foreground">Feedback:</h4>
                    <p className="text-sm text-muted-foreground">{result.feedback}</p>
                  </div>
                  {result.pronunciationTips && (
                    <div className="p-4 bg-primary/5 text-primary-foreground rounded-lg border border-primary/20">
                      <h4 className="font-semibold text-sm mb-2 text-primary">Tips:</h4>
                      <p className="text-sm text-primary/80">{result.pronunciationTips}</p>
                    </div>
                  )}
                </div>
              </div>
              
              <Button onClick={handleNext} className="w-full" size="lg">
                Next Sentence <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          ) : (
            <div className="space-y-6 w-full max-w-md mx-auto">
              {state === "idle" && (
                <Button 
                  onClick={handleStartRecording} 
                  className="w-full py-8 text-lg bg-emerald-600 hover:bg-emerald-700"
                >
                  <Mic className="w-6 h-6 mr-3" /> Start Recording (15s)
                </Button>
              )}

              {state === "recording" && (
                <div className="space-y-4 bg-muted/30 p-6 rounded-2xl border">
                  <div className="flex items-center justify-center gap-3 text-destructive font-semibold text-xl">
                    <span className="w-4 h-4 rounded-full bg-destructive animate-pulse"></span>
                    {recordTimer.secondsRemaining}s remaining
                  </div>
                  <Progress value={(15 - recordTimer.secondsRemaining) / 15 * 100} className="h-3 bg-secondary" />
                  <Button onClick={handleStopRecording} variant="destructive" className="w-full py-6 text-lg mt-4">
                    <Square className="w-5 h-5 mr-3" /> Finish Recording
                  </Button>
                </div>
              )}

              {state === "evaluating" && (
                <div className="flex flex-col items-center text-primary space-y-4 p-8">
                  <RefreshCcw className="w-10 h-10 animate-spin" />
                  <span className="font-medium text-lg">Analyzing pronunciation...</span>
                </div>
              )}
            </div>
          )}

        </CardContent>
      </Card>
    </div>
  );
}

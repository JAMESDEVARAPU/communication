import { useState, useEffect, useRef } from "react";
import { 
  useGetPracticeSentences, 
  useTextToSpeech, 
  useTranscribeSpeech, 
  useEvaluateListenSpeak 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Volume2, Mic, Square, RefreshCcw, ArrowRight, Play } from "lucide-react";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";
import { useCountdown } from "@/hooks/use-countdown";
import { useAudioPlayback } from "@/hooks/use-audio-playback";

export default function ListenSpeak() {
  const { data: sentences, isLoading: isSentencesLoading, refetch } = useGetPracticeSentences({ count: 5 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [state, setState] = useState<"idle" | "playing" | "recording" | "evaluating" | "results">("idle");
  const [result, setResult] = useState<any>(null);

  const ttsMutation = useTextToSpeech();
  const transcribeMutation = useTranscribeSpeech();
  const evaluateMutation = useEvaluateListenSpeak();

  const { isRecording, startRecording, stopRecording } = useAudioRecorder();
  const { isPlaying, playBase64, stop: stopAudio } = useAudioPlayback();
  const recordTimer = useCountdown(14);

  const currentSentence = sentences?.[currentIndex];

  const handlePlayAudio = async () => {
    if (!currentSentence) return;
    setState("playing");
    try {
      const { audio } = await ttsMutation.mutateAsync({ data: { text: currentSentence.text } });
      playBase64(audio, () => {
        setState("idle");
      });
    } catch (err) {
      console.error(err);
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
        data: { original: currentSentence!.text, transcript, mode: "listen-speak" } 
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

  if (isSentencesLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground animate-pulse">Loading exercises...</p>
      </div>
    );
  }

  if (!sentences || sentences.length === 0) {
    return <div className="text-center p-8">No sentences found.</div>;
  }

  return (
    <div className="max-w-3xl mx-auto w-full pt-8 space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Listen & Speak</h1>
          <p className="text-muted-foreground mt-1">Listen to the audio, then repeat exactly what you heard.</p>
        </div>
        <div className="text-sm font-medium px-3 py-1 bg-secondary rounded-full">
          {currentIndex + 1} / {sentences.length}
        </div>
      </div>

      <Card className="shadow-md border-primary/10">
        <CardContent className="p-8 flex flex-col items-center text-center space-y-8">
          
          {state === "results" ? (
            <div className="w-full space-y-6">
              <div className="p-6 bg-muted/30 rounded-xl border border-border">
                <h3 className="text-sm font-medium text-muted-foreground mb-4 uppercase tracking-wider">Evaluation</h3>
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
                
                <div className="text-left space-y-4">
                  <div>
                    <h4 className="font-semibold text-sm mb-2">Original Text:</h4>
                    <p className="text-lg">{currentSentence.text}</p>
                  </div>
                  
                  <div className="p-4 bg-background rounded-lg border">
                    <h4 className="font-semibold text-sm mb-2">Feedback:</h4>
                    <p className="text-sm text-muted-foreground mb-4">{result.feedback}</p>
                    
                    {result.pronunciationTips && (
                      <>
                        <h4 className="font-semibold text-sm mb-2">Tips:</h4>
                        <p className="text-sm text-muted-foreground">{result.pronunciationTips}</p>
                      </>
                    )}
                  </div>
                </div>
              </div>
              
              <Button onClick={handleNext} className="w-full" size="lg">
                Next Sentence <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          ) : (
            <>
              <div className="p-8 rounded-full bg-primary/5 mb-4">
                <Volume2 className={`w-16 h-16 text-primary ${state === "playing" ? "animate-pulse" : ""}`} />
              </div>

              <div className="space-y-4 w-full max-w-sm">
                {state === "idle" && (
                  <Button 
                    onClick={handlePlayAudio} 
                    className="w-full" 
                    size="lg"
                    disabled={ttsMutation.isPending}
                  >
                    {ttsMutation.isPending ? "Loading Audio..." : "Play Audio"} <Play className="w-4 h-4 ml-2" />
                  </Button>
                )}

                {state === "idle" && !ttsMutation.isPending && (
                  <Button 
                    onClick={handleStartRecording} 
                    variant="outline" 
                    className="w-full" 
                    size="lg"
                  >
                    Start Recording <Mic className="w-4 h-4 ml-2" />
                  </Button>
                )}

                {state === "playing" && (
                  <div className="text-center text-primary font-medium animate-pulse">
                    Listen carefully...
                  </div>
                )}

                {state === "recording" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-center gap-3 text-destructive font-semibold">
                      <span className="w-3 h-3 rounded-full bg-destructive animate-pulse"></span>
                      Recording... {recordTimer.secondsRemaining}s
                    </div>
                    <Progress value={(14 - recordTimer.secondsRemaining) / 14 * 100} className="h-2" />
                    <Button onClick={handleStopRecording} variant="destructive" className="w-full" size="lg">
                      Stop Recording <Square className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                )}

                {state === "evaluating" && (
                  <div className="flex flex-col items-center text-primary space-y-4">
                    <RefreshCcw className="w-8 h-8 animate-spin" />
                    <span className="font-medium">Evaluating your speech...</span>
                  </div>
                )}
              </div>
            </>
          )}

        </CardContent>
      </Card>
    </div>
  );
}

import { useState } from "react";
import { useGetPracticeGrammar } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, XCircle, ArrowRight, RefreshCcw } from "lucide-react";

export default function GrammarPractice() {
  const { data: questions, isLoading, isError, refetch } = useGetPracticeGrammar({ count: 10 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-muted-foreground animate-pulse">Loading questions...</p>
      </div>
    );
  }

  if (isError || !questions || questions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4 text-center">
        <p className="text-destructive">Failed to load questions. Please try again.</p>
        <Button onClick={() => refetch()}>Retry</Button>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const progress = ((currentIndex) / questions.length) * 100;
  const isLastQuestion = currentIndex === questions.length - 1;
  const hasAnsweredCurrent = !!answers[currentQuestion.id];

  const handleNext = () => {
    if (isLastQuestion) {
      setShowResults(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setAnswers({});
    setShowResults(false);
    refetch();
  };

  if (showResults) {
    let score = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.answer) score++;
    });

    return (
      <div className="space-y-8 max-w-3xl mx-auto animate-in fade-in zoom-in duration-500">
        <Card className="bg-primary/5 border-primary/20 text-center py-8">
          <CardHeader>
            <CardTitle className="text-3xl text-primary">Score: {score}/{questions.length}</CardTitle>
            <p className="text-muted-foreground mt-2">
              {score === questions.length ? "Perfect! Excellent grammar skills." : "Keep practicing to improve your accuracy."}
            </p>
          </CardHeader>
          <CardContent>
            <Button onClick={handleRestart} size="lg" className="mt-4 gap-2">
              <RefreshCcw className="w-4 h-4" /> Practice Again
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {questions.map((q, i) => {
            const isCorrect = answers[q.id] === q.answer;
            return (
              <Card key={q.id} className={isCorrect ? "border-emerald-500/50 bg-emerald-500/5" : "border-destructive/50 bg-destructive/5"}>
                <CardContent className="pt-6">
                  <div className="flex gap-4">
                    <div className="shrink-0 mt-1">
                      {isCorrect ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                      ) : (
                        <XCircle className="w-6 h-6 text-destructive" />
                      )}
                    </div>
                    <div className="space-y-4">
                      <p className="text-lg font-medium">
                        {i + 1}. {q.sentence.replace('___', `[${answers[q.id] || 'unanswered'}]`)}
                      </p>
                      
                      {!isCorrect && (
                        <div className="text-sm bg-background/50 p-3 rounded-md">
                          <span className="font-semibold text-destructive">Your answer:</span> {answers[q.id] || "None"} <br/>
                          <span className="font-semibold text-emerald-600">Correct answer:</span> {q.answer}
                        </div>
                      )}
                      
                      <div className="text-sm text-muted-foreground border-l-2 border-primary/30 pl-3">
                        <span className="font-semibold text-foreground">Explanation:</span> {q.explanation}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto w-full pt-8">
      <div className="mb-8">
        <div className="flex justify-between text-sm text-muted-foreground mb-2">
          <span>Question {currentIndex + 1} of {questions.length}</span>
          <span>{Math.round(progress)}% Complete</span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      <Card className="shadow-lg border-primary/10 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-primary/50"></div>
        <CardHeader className="pb-6">
          <div className="inline-flex px-2 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-medium mb-4 w-fit">
            {currentQuestion.category}
          </div>
          <CardTitle className="text-2xl leading-relaxed font-serif">
            {currentQuestion.sentence.split('___').map((part, i, arr) => (
              <span key={i}>
                {part}
                {i < arr.length - 1 && (
                  <span className="inline-block border-b-2 border-primary w-16 mx-2 translate-y-1"></span>
                )}
              </span>
            ))}
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-8">
          <RadioGroup 
            value={answers[currentQuestion.id] || ""} 
            onValueChange={(val) => setAnswers(prev => ({ ...prev, [currentQuestion.id]: val }))}
            className="space-y-3"
          >
            {currentQuestion.options.map((option, idx) => (
              <div key={idx} className="flex items-center space-x-2 border rounded-lg p-4 hover:bg-muted/50 transition-colors cursor-pointer [&:has([data-state=checked])]:border-primary [&:has([data-state=checked])]:bg-primary/5">
                <RadioGroupItem value={option} id={`option-${idx}`} />
                <Label htmlFor={`option-${idx}`} className="flex-1 cursor-pointer text-base">
                  {option}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </CardContent>
        <CardFooter className="bg-muted/30 pt-6 justify-end">
          <Button 
            onClick={handleNext} 
            disabled={!hasAnsweredCurrent}
            size="lg"
            className="gap-2"
          >
            {isLastQuestion ? "Submit Answers" : "Next Question"} <ArrowRight className="w-4 h-4" />
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

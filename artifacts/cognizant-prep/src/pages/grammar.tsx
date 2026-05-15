import { useState } from "react";
import { useGetPracticeGrammar } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, XCircle, ArrowRight, RefreshCcw, BookOpen } from "lucide-react";

function ScoreCircle({ score, total }: { score: number; total: number }) {
  const pct = Math.round((score / total) * 100);
  const r = 52;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color = pct >= 80 ? "#10b981" : pct >= 60 ? "#f59e0b" : "#ef4444";
  const grade = pct >= 90 ? "Excellent" : pct >= 75 ? "Good" : pct >= 60 ? "Average" : "Needs Practice";
  return (
    <div className="flex flex-col items-center gap-3">
      <svg width="130" height="130" viewBox="0 0 130 130">
        <circle cx="65" cy="65" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
        <circle
          cx="65" cy="65" r={r} fill="none"
          stroke={color} strokeWidth="10"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 65 65)"
          style={{ transition: "stroke-dashoffset 1.2s ease" }}
        />
        <text x="65" y="60" textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="bold" fill="currentColor">{score}/{total}</text>
        <text x="65" y="80" textAnchor="middle" dominantBaseline="central" fontSize="11" fill="gray">{pct}%</text>
      </svg>
      <span className="text-xl font-bold" style={{ color }}>{grade}</span>
    </div>
  );
}

export default function GrammarPractice() {
  const { data: questions, isLoading, isError, refetch } = useGetPracticeGrammar({ count: 12 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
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
  const isLastQuestion = currentIndex === questions.length - 1;
  const hasAnsweredCurrent = !!answers[currentQuestion.id];
  const isRevealedCurrent = revealed[currentQuestion.id];
  const selectedIsCorrect = answers[currentQuestion.id] === currentQuestion.answer;

  const handleAnswer = (val: string) => {
    if (isRevealedCurrent) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: val }));
  };

  const handleReveal = () => {
    setRevealed((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  const handleNext = () => {
    if (isLastQuestion) {
      setShowResults(true);
    } else {
      setCurrentIndex((p) => p + 1);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setAnswers({});
    setShowResults(false);
    setRevealed({});
    refetch();
  };

  if (showResults) {
    let score = 0;
    questions.forEach((q) => { if (answers[q.id] === q.answer) score++; });
    const pct = Math.round((score / questions.length) * 100);
    const categoryMap: Record<string, { correct: number; total: number }> = {};
    questions.forEach((q) => {
      if (!categoryMap[q.category]) categoryMap[q.category] = { correct: 0, total: 0 };
      categoryMap[q.category].total++;
      if (answers[q.id] === q.answer) categoryMap[q.category].correct++;
    });

    return (
      <div className="space-y-6 max-w-3xl mx-auto animate-in fade-in zoom-in duration-500">
        {/* Score header */}
        <Card className="overflow-hidden">
          <div className={`h-2 w-full ${pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-destructive"}`} />
          <CardContent className="p-8">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <ScoreCircle score={score} total={questions.length} />
              <div className="flex-1 space-y-4">
                <h2 className="text-2xl font-bold">Grammar Assessment Complete</h2>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold text-emerald-600">{score}</div>
                    <div className="text-xs text-muted-foreground">Correct</div>
                  </div>
                  <div className="bg-destructive/5 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold text-destructive">{questions.length - score}</div>
                    <div className="text-xs text-muted-foreground">Wrong</div>
                  </div>
                  <div className="bg-primary/5 rounded-lg p-3 text-center">
                    <div className="text-2xl font-bold text-primary">{pct}%</div>
                    <div className="text-xs text-muted-foreground">Accuracy</div>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category Breakdown</p>
                  {Object.entries(categoryMap).map(([cat, val]) => (
                    <div key={cat} className="space-y-0.5">
                      <div className="flex justify-between text-xs">
                        <span className="capitalize font-medium">{cat.replace(/-/g, " ")}</span>
                        <span className="text-muted-foreground">{val.correct}/{val.total}</span>
                      </div>
                      <Progress value={(val.correct / val.total) * 100} className="h-1.5" />
                    </div>
                  ))}
                </div>
                <Button onClick={handleRestart} className="w-full gap-2">
                  <RefreshCcw className="w-4 h-4" /> Try Again
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Per-question review */}
        <div className="space-y-4">
          <h3 className="font-bold text-lg">Question Review</h3>
          {questions.map((q, i) => {
            const isCorrect = answers[q.id] === q.answer;
            return (
              <Card key={q.id} className={`border-l-4 ${isCorrect ? "border-l-emerald-500" : "border-l-destructive"}`}>
                <CardContent className="pt-5 pb-5">
                  <div className="flex gap-4">
                    <div className="shrink-0 mt-0.5">
                      {isCorrect
                        ? <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        : <XCircle className="w-5 h-5 text-destructive" />
                      }
                    </div>
                    <div className="space-y-3 flex-1">
                      <p className="font-medium">
                        <span className="text-muted-foreground text-sm mr-2">Q{i + 1}.</span>
                        {q.sentence.split("___").map((part, idx, arr) => (
                          <span key={idx}>
                            {part}
                            {idx < arr.length - 1 && (
                              <span className={`mx-1 px-2 py-0.5 rounded font-bold text-sm ${
                                isCorrect
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                                  : "bg-destructive/15 text-destructive"
                              }`}>
                                {answers[q.id] || "—"}
                              </span>
                            )}
                          </span>
                        ))}
                      </p>

                      {!isCorrect && (
                        <div className="flex gap-4 text-sm">
                          <span><span className="font-semibold text-destructive">You chose:</span> <span className="bg-destructive/10 px-1.5 py-0.5 rounded text-destructive">{answers[q.id] || "No answer"}</span></span>
                          <span><span className="font-semibold text-emerald-600">Correct:</span> <span className="bg-emerald-100 dark:bg-emerald-950/20 px-1.5 py-0.5 rounded text-emerald-700 dark:text-emerald-400">{q.answer}</span></span>
                        </div>
                      )}

                      <div className="flex gap-2 items-start text-sm text-muted-foreground bg-muted/30 rounded-lg p-3">
                        <BookOpen className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                        <span><span className="font-semibold text-foreground">Explanation:</span> {q.explanation}</span>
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

  const progress = (currentIndex / questions.length) * 100;
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="max-w-2xl mx-auto w-full pt-8 space-y-5">
      {/* Progress header */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm font-medium">
          <span className="text-muted-foreground">Question {currentIndex + 1} of {questions.length}</span>
          <span className="text-muted-foreground">{answeredCount} answered</span>
        </div>
        <Progress value={progress} className="h-2.5" />
      </div>

      <Card className="shadow-lg border-primary/10 overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-primary to-primary/40" />

        <CardHeader className="pb-4 pt-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="px-2.5 py-1 bg-secondary text-secondary-foreground rounded-full text-xs font-semibold capitalize">
              {currentQuestion.category.replace(/-/g, " ")}
            </span>
            <span className="text-xs text-muted-foreground">Fill in the blank</span>
          </div>
          <CardTitle className="text-xl md:text-2xl leading-relaxed font-serif">
            {currentQuestion.sentence.split("___").map((part, i, arr) => (
              <span key={i}>
                {part}
                {i < arr.length - 1 && (
                  <span className={`inline-block border-b-2 mx-2 w-20 translate-y-1 ${
                    isRevealedCurrent
                      ? selectedIsCorrect
                        ? "border-emerald-500"
                        : "border-destructive"
                      : "border-primary"
                  }`} />
                )}
              </span>
            ))}
          </CardTitle>
        </CardHeader>

        <CardContent className="pb-4">
          <RadioGroup
            value={answers[currentQuestion.id] || ""}
            onValueChange={handleAnswer}
            className="space-y-2.5"
          >
            {currentQuestion.options.map((option, idx) => {
              const isSelected = answers[currentQuestion.id] === option;
              const isCorrectOption = option === currentQuestion.answer;
              let optionClass = "border rounded-xl p-4 cursor-pointer transition-all hover:bg-muted/40";
              if (isRevealedCurrent) {
                if (isCorrectOption) optionClass += " border-emerald-500 bg-emerald-50 dark:bg-emerald-950/20";
                else if (isSelected && !isCorrectOption) optionClass += " border-destructive bg-destructive/5";
                else optionClass += " opacity-50";
              } else if (isSelected) {
                optionClass += " border-primary bg-primary/5";
              }
              return (
                <div key={idx} className={optionClass}>
                  <div className="flex items-center gap-3">
                    <RadioGroupItem value={option} id={`opt-${idx}`} disabled={isRevealedCurrent} />
                    <Label htmlFor={`opt-${idx}`} className={`flex-1 text-base cursor-pointer ${isRevealedCurrent ? "cursor-default" : ""}`}>
                      {option}
                    </Label>
                    {isRevealedCurrent && isCorrectOption && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                    {isRevealedCurrent && isSelected && !isCorrectOption && <XCircle className="w-5 h-5 text-destructive shrink-0" />}
                  </div>
                </div>
              );
            })}
          </RadioGroup>

          {isRevealedCurrent && (
            <div className="mt-4 p-4 bg-muted/30 rounded-xl border border-border flex gap-3 animate-in slide-in-from-bottom-2 duration-300">
              <BookOpen className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-primary mb-1 uppercase tracking-wider">Explanation</p>
                <p className="text-sm text-foreground leading-relaxed">{currentQuestion.explanation}</p>
                {!selectedIsCorrect && (
                  <p className="text-sm mt-2">
                    <span className="font-semibold text-emerald-600">Correct answer: </span>
                    <span className="bg-emerald-100 dark:bg-emerald-950/20 px-1.5 py-0.5 rounded text-emerald-700 dark:text-emerald-400 font-medium">{currentQuestion.answer}</span>
                  </p>
                )}
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="bg-muted/20 pt-4 pb-5 flex gap-3 justify-between">
          {hasAnsweredCurrent && !isRevealedCurrent && (
            <Button variant="outline" onClick={handleReveal} className="gap-2">
              <BookOpen className="w-4 h-4" /> Check Answer
            </Button>
          )}
          <Button
            onClick={handleNext}
            disabled={!hasAnsweredCurrent}
            size="lg"
            className={`gap-2 ${hasAnsweredCurrent ? "ml-auto" : "w-full"}`}
          >
            {isLastQuestion ? "See Results" : "Next Question"} <ArrowRight className="w-4 h-4" />
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

import { Link } from "wouter";
import { Headphones, BookOpen, Mic, PenTool, CheckCircle, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Dashboard() {
  const modes = [
    {
      title: "Listen & Speak",
      description: "Listen to a sentence and repeat it exactly. Tests listening comprehension and pronunciation.",
      icon: Headphones,
      href: "/listen-speak",
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
      duration: "14s per sentence"
    },
    {
      title: "Read Aloud",
      description: "Read the sentence displayed on the screen clearly and confidently.",
      icon: BookOpen,
      href: "/read-aloud",
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
      duration: "15s per sentence"
    },
    {
      title: "Speak on Topic",
      description: "Prepare for 90s, speak for 60s on a given topic. Tests fluency, grammar, and coherence.",
      icon: Mic,
      href: "/speak-topic",
      color: "text-indigo-500",
      bgColor: "bg-indigo-500/10",
      duration: "2.5m per topic"
    },
    {
      title: "Grammar Practice",
      description: "Fill-in-the-blank questions focusing on tenses, prepositions, and vocabulary.",
      icon: PenTool,
      href: "/grammar",
      color: "text-purple-500",
      bgColor: "bg-purple-500/10",
      duration: "Untimed"
    }
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Welcome back!</h1>
        <p className="text-muted-foreground mt-2 text-lg">
          Ready for your Cognizant communication round? Let's get some practice in.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-primary text-primary-foreground border-none">
          <CardHeader className="pb-2">
            <CardDescription className="text-primary-foreground/80">Sentences Practiced</CardDescription>
            <CardTitle className="text-4xl">0</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Accuracy</CardDescription>
            <CardTitle className="text-4xl">--%</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Topics Spoken</CardDescription>
            <CardTitle className="text-4xl">0</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Grammar Score</CardDescription>
            <CardTitle className="text-4xl">--</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-4">Practice Modes</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {modes.map((mode) => {
            const Icon = mode.icon;
            return (
              <Link key={mode.href} href={mode.href}>
                <Card className="hover:border-primary/50 hover:shadow-md transition-all cursor-pointer group h-full flex flex-col">
                  <CardHeader>
                    <div className="flex items-center gap-4 mb-2">
                      <div className={`p-3 rounded-xl ${mode.bgColor}`}>
                        <Icon className={`w-6 h-6 ${mode.color}`} />
                      </div>
                      <CardTitle className="group-hover:text-primary transition-colors">{mode.title}</CardTitle>
                    </div>
                    <CardDescription className="text-sm leading-relaxed">
                      {mode.description}
                    </CardDescription>
                  </CardHeader>
                  <div className="mt-auto p-6 pt-0 flex items-center text-xs text-muted-foreground gap-2">
                    <Clock className="w-4 h-4" />
                    <span>{mode.duration}</span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

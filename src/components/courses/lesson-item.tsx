"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { celebrateCompletion } from "@/lib/celebrate";
import { useCompleteLesson, type Lesson } from "@/hooks/use-courses";

const TYPE_ICON: Record<string, string> = {
  TEXT: "FileText",
  VIDEO: "PlayCircle",
  QUIZ: "CircleHelp",
  EXERCISE: "PenLine",
  HABIT_ASSIGNMENT: "ListChecks",
};

export function LessonItem({ courseId, lesson, completed }: { courseId: string; lesson: Lesson; completed: boolean }) {
  const [open, setOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const completeLesson = useCompleteLesson(courseId);
  const content = lesson.content as { body?: string; question?: string; options?: string[]; correctIndex?: number; suggestedCategory?: string };

  async function handleComplete() {
    try {
      const result = await completeLesson.mutateAsync(lesson.id);
      celebrateCompletion(result as never);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  const quizAnswered = selectedOption !== null;
  const quizCorrect = quizAnswered && content.correctIndex === selectedOption;

  return (
    <div className="rounded-xl border border-border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 p-3.5 text-left"
      >
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", completed ? "bg-success/15 text-success" : "bg-muted text-muted-foreground")}>
          <DynamicIcon name={completed ? "Check" : TYPE_ICON[lesson.type]} className="h-4 w-4" />
        </div>
        <span className={cn("flex-1 text-sm font-medium", completed && "text-muted-foreground")}>{lesson.title}</span>
        {lesson.xpReward > 0 && <span className="text-xs text-xp">+{lesson.xpReward} XP</span>}
        <DynamicIcon name={open ? "ChevronUp" : "ChevronDown"} className="h-4 w-4 text-muted-foreground" />
      </button>

      {open && (
        <div className="space-y-3 border-t border-border p-4 text-sm">
          {lesson.type === "VIDEO" && (
            <div className="flex h-32 items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
              Video placeholder
            </div>
          )}

          {content.body && <p className="text-muted-foreground">{content.body}</p>}

          {lesson.type === "QUIZ" && content.question && content.options && (
            <div className="space-y-2">
              <p className="font-medium">{content.question}</p>
              <div className="space-y-1.5">
                {content.options.map((opt, i) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedOption(i)}
                    className={cn(
                      "block w-full rounded-lg border px-3 py-2 text-left text-sm",
                      selectedOption === i
                        ? i === content.correctIndex
                          ? "border-success bg-success/10"
                          : "border-destructive bg-destructive/10"
                        : "border-border hover:bg-muted"
                    )}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {quizAnswered && (
                <p className={cn("text-xs", quizCorrect ? "text-success" : "text-destructive")}>
                  {quizCorrect ? "Correct." : "Not quite — try another option."}
                </p>
              )}
            </div>
          )}

          {lesson.type === "HABIT_ASSIGNMENT" && (
            <Button variant="outline" size="sm" render={<Link href="/habits">Create this habit</Link>} />
          )}

          {!completed && (
            <Button
              size="sm"
              onClick={handleComplete}
              disabled={completeLesson.isPending || (lesson.type === "QUIZ" && !quizCorrect)}
            >
              Mark complete
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

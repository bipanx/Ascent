"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { DynamicIcon } from "@/components/dynamic-icon";
import { cn } from "@/lib/utils";
import { HABIT_CATEGORIES } from "@/lib/validations/habits";
import { TIME_COMMITMENT_LABELS } from "@/lib/validations/onboarding";
import { api } from "@/lib/api-client";

type TimeCommitment = keyof typeof TIME_COMMITMENT_LABELS;

interface DraftHabit {
  name: string;
  category: string;
}

const STEP_TITLES = [
  "What's your main goal?",
  "What areas do you want to improve?",
  "How much time can you dedicate?",
  "What habits do you want to build?",
  "What usually gets in your way?",
  "Your plan is ready",
];

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [mainGoal, setMainGoal] = useState("");
  const [focusAreas, setFocusAreas] = useState<string[]>([]);
  const [timeCommitment, setTimeCommitment] = useState<TimeCommitment | null>(null);
  const [habits, setHabits] = useState<DraftHabit[]>([{ name: "", category: "" }]);
  const [obstacles, setObstacles] = useState("");

  const totalSteps = STEP_TITLES.length;
  const progressPercent = Math.round((step / (totalSteps - 1)) * 100);

  function toggleFocusArea(category: string) {
    setFocusAreas((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : prev.length < 5 ? [...prev, category] : prev
    );
  }

  function updateHabit(index: number, patch: Partial<DraftHabit>) {
    setHabits((prev) => prev.map((h, i) => (i === index ? { ...h, ...patch } : h)));
  }

  function addHabit() {
    if (habits.length >= 5) return;
    setHabits((prev) => [...prev, { name: "", category: focusAreas[0] ?? "" }]);
  }

  function removeHabit(index: number) {
    setHabits((prev) => prev.filter((_, i) => i !== index));
  }

  function canAdvance() {
    switch (step) {
      case 0:
        return mainGoal.trim().length >= 3;
      case 1:
        return focusAreas.length >= 1;
      case 2:
        return !!timeCommitment;
      case 3:
        return habits.some((h) => h.name.trim().length >= 2 && h.category);
      default:
        return true;
    }
  }

  async function handleFinish() {
    setSubmitting(true);
    try {
      await api.post("/api/onboarding", {
        mainGoal,
        focusAreas,
        timeCommitment,
        obstacles: obstacles || undefined,
        habits: habits
          .filter((h) => h.name.trim().length >= 2 && h.category)
          .map((h) => ({ name: h.name.trim(), category: h.category, frequencyType: "DAILY", difficulty: "EASY" })),
      });
      setStep(totalSteps - 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-8">
        <Progress value={progressPercent} className="h-1.5" />
        <p className="mt-2 text-xs text-muted-foreground">
          Step {Math.min(step + 1, totalSteps - 1)} of {totalSteps - 1}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{STEP_TITLES[step]}</CardTitle>
          {step === 0 && <CardDescription>One sentence is plenty — you can refine it later.</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-6">
          {step === 0 && (
            <div className="space-y-2">
              <Label htmlFor="mainGoal">Main goal</Label>
              <Input
                id="mainGoal"
                placeholder="e.g. Build a consistent morning routine"
                value={mainGoal}
                onChange={(e) => setMainGoal(e.target.value)}
                autoFocus
              />
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-wrap gap-2">
              {HABIT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleFocusArea(cat)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
                    focusAreas.includes(cat)
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-3">
              {(Object.keys(TIME_COMMITMENT_LABELS) as TimeCommitment[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTimeCommitment(key)}
                  className={cn(
                    "flex items-center justify-between rounded-xl border p-4 text-left text-sm font-medium transition-colors",
                    timeCommitment === key ? "border-primary bg-primary/5" : "border-border hover:bg-muted"
                  )}
                >
                  {TIME_COMMITMENT_LABELS[key]}
                  {timeCommitment === key && <DynamicIcon name="Check" className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              {habits.map((h, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    placeholder="Habit name, e.g. Read 20 pages"
                    value={h.name}
                    onChange={(e) => updateHabit(i, { name: e.target.value })}
                  />
                  <select
                    value={h.category}
                    onChange={(e) => updateHabit(i, { category: e.target.value })}
                    className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
                  >
                    <option value="">Category</option>
                    {(focusAreas.length ? focusAreas : HABIT_CATEGORIES).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {habits.length > 1 && (
                    <Button variant="ghost" size="icon-sm" onClick={() => removeHabit(i)} aria-label="Remove habit">
                      <DynamicIcon name="X" className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              {habits.length < 5 && (
                <Button variant="outline" size="sm" onClick={addHabit}>
                  <DynamicIcon name="Plus" className="h-4 w-4" /> Add another habit
                </Button>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-2">
              <Label htmlFor="obstacles">What usually gets in your way? (optional)</Label>
              <Textarea
                id="obstacles"
                placeholder="e.g. I lose motivation after a few days, or work gets unpredictable"
                value={obstacles}
                onChange={(e) => setObstacles(e.target.value)}
                rows={4}
              />
            </div>
          )}

          {step === 5 && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/15">
                <DynamicIcon name="CircleCheckBig" className="h-8 w-8 text-success" />
              </div>
              <p className="font-heading text-lg font-semibold">Your personal growth system is ready.</p>
              <p className="text-sm text-muted-foreground">
                We&apos;ve created your goal and {habits.filter((h) => h.name.trim()).length || 1} starter habit
                {habits.filter((h) => h.name.trim()).length === 1 ? "" : "s"}. You can adjust anything from the Habits
                tab.
              </p>
              <Button className="mt-2 w-full" onClick={() => router.push("/dashboard")}>
                Go to my dashboard
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {step < totalSteps - 1 && (
        <div className="mt-6 flex justify-between">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
          {step === 4 ? (
            <Button onClick={handleFinish} disabled={submitting}>
              {submitting ? "Setting things up..." : "Create my plan"}
            </Button>
          ) : (
            <Button disabled={!canAdvance()} onClick={() => setStep((s) => s + 1)}>
              Continue
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

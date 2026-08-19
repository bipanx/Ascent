import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface CourseSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  level: string;
  coverColor: string;
  isPremium: boolean;
  xpReward: number;
  moduleCount: number;
  myProgress: { status: string; progressPercent: number } | null;
}

export interface Lesson {
  id: string;
  title: string;
  type: string;
  content: Record<string, unknown>;
  xpReward: number;
  order: number;
}

export interface Module {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
}

export interface CourseDetail {
  course: {
    id: string;
    title: string;
    description: string;
    category: string;
    level: string;
    xpReward: number;
    modules: Module[];
  };
  myProgress: { status: string; progressPercent: number } | null;
  completedLessonIds: string[];
}

export function useCourses() {
  return useQuery({ queryKey: ["courses"], queryFn: () => api.get<{ courses: CourseSummary[] }>("/api/courses") });
}

export function useCourse(id: string) {
  return useQuery({ queryKey: ["course", id], queryFn: () => api.get<CourseDetail>(`/api/courses/${id}`), enabled: !!id });
}

export function useEnrollCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/api/courses/${id}/enroll`),
    onSuccess: (_d, id) => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["course", id] });
    },
  });
}

export interface LessonCompleteResult {
  xpEarned: number;
  coinsEarned: number;
  progressPercent: number;
  isCourseComplete: boolean;
  leveledUp: boolean;
  newLevel: number;
}

export function useCompleteLesson(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lessonId: string) => api.post<LessonCompleteResult>(`/api/courses/${courseId}/lessons/${lessonId}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["course", courseId] });
    },
  });
}

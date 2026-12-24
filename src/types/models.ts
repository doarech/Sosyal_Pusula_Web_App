export type BrandToneKey = 'olive' | 'bronze' | 'obsidian' | 'navy';

export interface DynamicQuestion {
  id: number;
  text: string;
  isPositive: boolean;
  options: string[];
  theme: string;
}

export interface QuestionResponse {
  question: DynamicQuestion;
  selectedOptionIndex: number | null;
  answerText: string;
  customNote: string;
}

export interface GeneratedTask {
  title: string;
  category: string; // "Sosyal" | "Dijital Detoks" | "Aktivite" | "İlk Adım"
}

export interface AiAnalysisResult {
  score: number;
  levelLabel: string;
  summary: string;
  motivationQuote: string;
  motivationAuthor: string;
  tasks: GeneratedTask[];
}

export interface GeneratedWeeklyTask {
  dayNumber: number;
  dayLabel: string;
  title: string;
  description: string;
  category: string;
}

export interface GeneratedWeeklyPlan {
  mainGoal: string;
  focusArea: string;
  tasks: GeneratedWeeklyTask[];
}

export interface GeneratedReviewSummary {
  summary: string;
  adviceForNextWeek: string;
  encouragement: string;
}

export interface CheckInEntity {
  id: number;
  weekString: string;
  timestamp: number;
  score: number;
  screenHours: number;
  aiSummary: string;
  levelLabel: string;
  motivationQuote: string;
  motivationAuthor: string;
  isDemo?: boolean;
}

export interface DailyTaskEntity {
  id: number;
  checkInId: number;
  title: string;
  category: string;
  isCompleted: boolean;
  dateString: string;
  userReflection: string;
}

export interface WeeklyPlanEntity {
  id: number;
  weekString: string;
  startDate: number;
  endDate: number;
  mainGoal: string;
  focusArea: string;
  status: 'ACTIVE' | 'COMPLETED';
  isDemo?: boolean;
  createdAt: number;
}

export interface WeeklyTaskEntity {
  id: number;
  planId: number;
  dayNumber: number;
  dayLabel: string;
  title: string;
  description: string;
  category: string;
  isCompleted: boolean;
  completedAt: number | null;
  userReflection: string;
}

export interface WeeklyReviewEntity {
  id: number;
  planId: number;
  weekString: string;
  emotionalRating: number;
  helpfulTasksSummary: string;
  challengingTasksSummary: string;
  challengeReasons: string;
  socialChangeLabel: string;
  socialChangeNote: string;
  nextWeekGoal: string;
  avoidTopics?: string;
  screenTimeGoalHours?: number | null;
  digitalBalanceFocus?: string;
  aiReviewSummary: string;
  isDemo?: boolean;
  createdAt: number;
}

export interface AiLearnedProfile {
  personaSummary: string;
  preferredRhythm: string;
  adaptationRule: string;
  effectiveStrategies: string[];
  watchouts: string[];
  updatedAtMs: number;
  dataPointsUsed: number;
}


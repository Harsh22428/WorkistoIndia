import type { ScreeningQuestion } from "./schemas";

export type ScreeningDraft = Record<string, { prompt: string; answer: string }>;

export function currentScreeningAnswer(question: ScreeningQuestion, draft: ScreeningDraft) {
  const entry = draft[question.id];
  return entry?.prompt === question.prompt ? entry.answer : "";
}

export function prepareScreeningAnswers(questions: ScreeningQuestion[], draft: ScreeningDraft) {
  const entries = questions.map((question) => ({ question, answer: currentScreeningAnswer(question, draft).trim() }));
  return {
    incomplete: entries.some(({ question, answer }) => question.required && !answer),
    answers: entries.flatMap(({ question, answer }) => answer ? [{ question_id: question.id, answer }] : []),
  };
}

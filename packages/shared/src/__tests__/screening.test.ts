import { describe, expect, it } from "vitest";
import { prepareScreeningAnswers } from "../screening";

describe("prepareScreeningAnswers", () => {
  const questions = [
    { id: "first", prompt: "Can you work weekends?", required: true },
    { id: "second", prompt: "When can you start?", required: false },
  ];

  it("keeps unchanged answers and discards changed or removed questions", () => {
    const draft = {
      first: { prompt: questions[0].prompt, answer: "  Yes  " },
      second: { prompt: "What shift do you prefer?", answer: "Morning" },
      removed: { prompt: "Old question", answer: "Old response" },
    };
    expect(prepareScreeningAnswers(questions, draft)).toEqual({
      incomplete: false, answers: [{ question_id: "first", answer: "Yes" }],
    });
  });

  it("requires a new answer when a required prompt has changed", () => {
    expect(prepareScreeningAnswers(questions, { first: { prompt: "Can you work nights?", answer: "Yes" } })).toEqual({
      incomplete: true, answers: [],
    });
  });
});

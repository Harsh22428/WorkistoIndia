import type { ScreeningQuestion } from "@workisto/shared";
import { Button } from "@/components/ui/Button";

export function ScreeningQuestionsEditor({ questions, onChange }: { questions: ScreeningQuestion[]; onChange: (questions: ScreeningQuestion[]) => void }) {
  function update(id: string, change: Partial<Pick<ScreeningQuestion, "prompt" | "required">>) {
    onChange(questions.map((question) => question.id === id ? { ...question, ...change } : question));
  }

  return <fieldset className="space-y-3">
    <legend className="label">Application screening questions</legend>
    {questions.map((question, index) => <div key={question.id} className="space-y-2 rounded-lg border border-ink-200 p-3">
      <label className="block">
        <span className="label">Question {index + 1}</span>
        <input className="input" value={question.prompt} required minLength={3} maxLength={240} onChange={(event) => update(question.id, { prompt: event.target.value })} />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={question.required} onChange={(event) => update(question.id, { required: event.target.checked })} /> Required answer
        </label>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange(questions.filter((item) => item.id !== question.id))}>Remove question</Button>
      </div>
    </div>)}
    {questions.length < 8 && <Button type="button" variant="outline" onClick={() => onChange([...questions, { id: crypto.randomUUID(), prompt: "", required: true }])}>Add screening question</Button>}
  </fieldset>;
}

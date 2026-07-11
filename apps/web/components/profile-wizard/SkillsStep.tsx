"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

// Step 4 — Skills. Chip-tag input, extracted from the old flat profile page.
export function SkillsStep({
  skills,
  onChange,
}: {
  skills: string[];
  onChange: (skills: string[]) => void;
}) {
  const [skillInput, setSkillInput] = useState("");

  function addSkill() {
    const v = skillInput.trim();
    if (!v) return;
    onChange(Array.from(new Set([...skills, v])));
    setSkillInput("");
  }
  function removeSkill(s: string) {
    onChange(skills.filter((x) => x !== s));
  }

  return (
    <div>
      <p className="help mb-3">Add 3–8 skills. Press Enter to add.</p>
      <div className="flex gap-2">
        <input
          className="input flex-1"
          placeholder="e.g. Sales, Negotiation"
          value={skillInput}
          onChange={(e) => setSkillInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
        />
        <Button type="button" onClick={addSkill} leftIcon={<Icon.Plus size={14} />}>Add</Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {skills.map((s) => (
          <span key={s} className="chip">
            {s}
            <button type="button" onClick={() => removeSkill(s)} className="ml-1 text-ink-400 hover:text-danger-600" aria-label={`Remove ${s}`}><Icon.X size={12} /></button>
          </span>
        ))}
        {skills.length === 0 && <p className="text-sm text-ink-500">No skills yet — add a few above.</p>}
      </div>
    </div>
  );
}

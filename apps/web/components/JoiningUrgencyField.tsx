import { JOINING_URGENCIES, joiningLabels, type JoiningUrgency } from "@workisto/shared";

export function JoiningUrgencyField({ value, onChange, emptyLabel = "Unspecified" }: {
  value?: JoiningUrgency | ""; onChange: (value: JoiningUrgency | "") => void; emptyLabel?: string;
}) {
  return <label className="block">Joining urgency<select className="input" value={value ?? ""} onChange={e => onChange(e.target.value as JoiningUrgency | "")}>
    <option value="">{emptyLabel}</option>
    {JOINING_URGENCIES.map(key => <option key={key} value={key}>{joiningLabels[key].en}</option>)}
  </select></label>;
}

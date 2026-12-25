import { remoteFields, type RemoteJob } from "@workisto/shared";

export function RemoteJobFields({ value = {}, onChange }: { value?: Partial<RemoteJob>; onChange: (v: Partial<RemoteJob>) => void }) {
  return <fieldset className="space-y-3 rounded-xl border p-4">
    <legend className="font-semibold">Work from home requirements</legend>
    {remoteFields(value).map(({ key, label, options }) => {
      function change(raw: string) {
        const next = { ...value, [key]: key === "training_days" ? Number(raw) || undefined : raw };
        if (next.training === "No training") delete next.training_days;
        if (next.visits === "No office visits") delete next.visit_frequency;
        onChange(next);
      }
      return <label key={key} className="block"><span className="label">{label}</span>
        {options ? <select className="select" required value={value[key] ?? ""} onChange={e => change(e.target.value)}>
          <option value="">Select an option</option>{options.map(v => <option key={v}>{v}</option>)}
        </select> : <input className="input" required maxLength={240} type={key === "training_days" ? "number" : "text"} min={1}
          pattern={key === "training_days" ? undefined : ".*\\S.*"} value={value[key] ?? ""} onChange={e => change(e.target.value)} />}
      </label>;
    })}
  </fieldset>;
}

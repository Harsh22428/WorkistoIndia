"use client";
import { INDIAN_STATES } from "@/lib/india";
import { DISTRICTS_BY_STATE } from "@/lib/india-districts";

// State → city cascade extracted from the employer post-job form so the same
// picker can be reused (candidate preferred locations, job posts, ...).
// State is a strict dropdown; the city field suggests that state's districts
// via a <datalist> but still accepts a free-typed town.
//
// `datalistId` must be unique per instance on the page — HTML datalist ids
// are document-scoped, and the candidate wizard renders up to 3 of these.
export function StateCityFields({
  state,
  city,
  onChange,
  datalistId,
  stateLabel = "State",
  cityLabel = "City / District",
  required = false,
}: {
  state: string;
  city: string;
  onChange: (next: { state: string; city: string }) => void;
  datalistId: string;
  stateLabel?: string;
  cityLabel?: string;
  required?: boolean;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="field">
        <label className="label">{stateLabel} {required && <span className="text-danger-600">*</span>}</label>
        <select className="select" value={state} onChange={(e) => onChange({ state: e.target.value, city: "" })} required={required}>
          <option value="">— Select state —</option>
          {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="field">
        <label className="label">{cityLabel} {required && <span className="text-danger-600">*</span>}</label>
        <input
          className="input"
          list={datalistId}
          value={city}
          onChange={(e) => onChange({ state, city: e.target.value })}
          placeholder={state ? "Pick a district or type your city" : "Select a state first"}
          disabled={!state}
          required={required}
        />
        <datalist id={datalistId}>
          {(state ? (DISTRICTS_BY_STATE[state] ?? []) : []).map((c) => <option key={c} value={c} />)}
        </datalist>
        {state && <p className="help">Districts of {state} are listed — or type any specific town/city.</p>}
      </div>
    </div>
  );
}

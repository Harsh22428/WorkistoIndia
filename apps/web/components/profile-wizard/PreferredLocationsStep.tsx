"use client";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { StateCityFields } from "@/components/StateCityFields";

export interface PreferredLocation {
  state: string;
  city: string;
}

const MAX_LOCATIONS = 3;
const EMPTY_ROW: PreferredLocation = { state: "", city: "" };

// Step 6 — Preferred work locations. Up to 3 state → city picks (same
// cascade as employer job posts). Optional step: an empty list is valid and
// means "flexible"; incomplete rows (state without city) are rejected by the
// wizard's validateStep before save.
export function PreferredLocationsStep({
  locations,
  onChange,
}: {
  locations: PreferredLocation[];
  onChange: (locations: PreferredLocation[]) => void;
}) {
  // Always show at least one row so the control is discoverable; a fully
  // blank row is filtered out of the save payload, keeping the step optional.
  const rows = locations.length ? locations : [EMPTY_ROW];

  function updateRow(i: number, next: PreferredLocation) {
    onChange(rows.map((r, j) => (j === i ? next : r)));
  }
  function removeRow(i: number) {
    onChange(rows.filter((_, j) => j !== i));
  }
  function addRow() {
    onChange([...rows, { ...EMPTY_ROW }]);
  }

  return (
    <div className="space-y-4">
      <p className="help">Add up to {MAX_LOCATIONS} places you'd like to work. Pick a state, then pick a district or type your city. We match you with jobs in these locations.</p>

      <div className="space-y-3">
        {rows.map((loc, i) => (
          <div key={i} className="rounded-2xl border border-ink-100 bg-ink-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">Location {i + 1}</span>
              <button type="button" onClick={() => removeRow(i)} className="btn-icon btn-outline" aria-label={`Remove location ${i + 1}`}><Icon.X size={14} /></button>
            </div>
            <StateCityFields
              state={loc.state}
              city={loc.city}
              onChange={(next) => updateRow(i, next)}
              datalistId={`pref-districts-${i}`}
            />
          </div>
        ))}
      </div>

      {rows.length < MAX_LOCATIONS && (
        <Button type="button" variant="ghost" size="sm" onClick={addRow} leftIcon={<Icon.Plus size={14} />}>Add location</Button>
      )}
    </div>
  );
}

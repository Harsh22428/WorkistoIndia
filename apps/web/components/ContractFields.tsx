import type { ContractTerms } from "@workisto/shared";

export function ContractFields({ terms = {}, onChange }: { terms?: Partial<ContractTerms>; onChange: (terms: Partial<ContractTerms>) => void }) {
  return <fieldset className="space-y-3 rounded-xl border p-4">
    <legend className="font-semibold">Contract terms</legend>
    <p>The employer issues this contract directly to the candidate.</p>
    <label className="block">Duration in months (1–12)<input className="input" type="number" min="1" max="12" required value={terms.months ?? ""} onChange={e => onChange({ ...terms, months: e.target.value ? Number(e.target.value) : undefined })} /></label>
    <label className="block">Start date<input className="input" type="date" required value={terms.start_date ?? ""} onChange={e => onChange({ ...terms, start_date: e.target.value })} /></label>
    <label className="block">Can the contract be extended?<select className="input" required value={terms.extension ?? ""} onChange={e => onChange({ ...terms, extension: e.target.value as ContractTerms["extension"] })}><option value="">Select</option><option value="yes">Yes</option><option value="no">No</option><option value="performance">Based on performance</option></select></label>
    <label className="block">Benefits (PF, ESI, leave, or “None”)<input className="input" required maxLength={500} value={terms.benefits ?? ""} onChange={e => onChange({ ...terms, benefits: e.target.value })} /></label>
    <label className="block">Permanent opportunity (optional)<select className="input" value={terms.permanent ?? ""} onChange={e => onChange({ ...terms, permanent: (e.target.value || undefined) as ContractTerms["permanent"] })}><option value="">Unspecified</option><option value="yes">Yes</option><option value="no">No</option></select></label>
  </fieldset>;
}

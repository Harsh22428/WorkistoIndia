// Resume / finish partner KYC.
//
// Registration creates the account first and stores KYC second, so a partner
// can end up signed up with paperwork still outstanding — a failed document
// write, a dropped connection, or simply choosing to come back later. This page
// is where they pick up: it loads whatever is already on file, marks documents
// we already hold as uploaded, and lets them save progress as many times as
// they need. Nothing here asks them to register again.
"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { PhotoField, readPhotoFile } from "@/components/ui/PhotoField";

type KycResponse = {
  role: "registration_partner" | "bd_partner";
  complete: boolean;
  missing: string[];
  profile_missing: boolean;
  editable: boolean;
  kyc: Record<string, any> | null;
};

// Photos are never sent back down (they're large and sensitive) — the server
// reports presence as has_<field>, which is enough to render "already uploaded".
type PhotoState = { data: string; name: string };
const EMPTY_PHOTO: PhotoState = { data: "", name: "" };

export default function CompleteKyc() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery<KycResponse>({
    queryKey: ["partner-kyc"],
    queryFn: () => api("/api/partner/kyc"),
  });

  const [text, setText] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, PhotoState>>({});
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<null | { complete: boolean; missing: string[] }>(null);
  const [saving, setSaving] = useState(false);

  const aadharFrontRef = useRef<HTMLInputElement>(null!);
  const aadharBackRef = useRef<HTMLInputElement>(null!);
  const panRef = useRef<HTMLInputElement>(null!);
  const bizRef = useRef<HTMLInputElement>(null!);

  const isArc = data?.role === "registration_partner";
  const kyc = data?.kyc;

  // Seed the form from what's already stored, once, so a partner sees their own
  // earlier answers rather than blank fields.
  useEffect(() => {
    if (!kyc) return;
    setText((prev) => (Object.keys(prev).length ? prev : {
      center_name: kyc.center_name ?? "",
      address: kyc.address ?? "",
      center_reg_number: kyc.center_reg_number ?? "",
      area_of_operation: kyc.area_of_operation ?? "",
      aadhar_number: kyc.aadhar_number ?? "",
      pan_number: kyc.pan_number ?? "",
      gst_number: kyc.gst_number ?? "",
      company_name: kyc.company_name ?? "",
      bank_account_name: kyc.bank_account_name ?? "",
      bank_account_number: kyc.bank_account_number ?? "",
      bank_ifsc: kyc.bank_ifsc ?? "",
    }));
  }, [kyc]);

  function set(field: string, v: string) { setText((t) => ({ ...t, [field]: v })); }
  function pick(field: string) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) readPhotoFile(file, (d, n) => setPhotos((p) => ({ ...p, [field]: { data: d, name: n } })), setErr);
    };
  }
  const photo = (f: string) => photos[f] ?? EMPTY_PHOTO;

  async function save() {
    setErr(""); setSaving(true);
    try {
      // Send only what the partner actually filled in. Omitted fields keep
      // their stored value server-side, which is what makes this resumable.
      const body: Record<string, string> = {};
      for (const [k, v] of Object.entries(text)) if (v?.trim()) body[k] = v.trim();
      for (const [k, v] of Object.entries(photos)) if (v.data) body[k] = v.data;

      const out = await api<{ complete: boolean; missing: string[] }>("/api/partner/kyc", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setSaved(out);
      setPhotos({}); // stored now — fall back to the "already uploaded" state
      await qc.invalidateQueries({ queryKey: ["partner-kyc"] });
      await qc.invalidateQueries({ queryKey: ["partner-dash"] });
      if (out.complete) setTimeout(() => router.push("/partner"), 1800);
    } catch (e: any) {
      setErr(apiErrorMessage(e));
    } finally { setSaving(false); }
  }

  if (isLoading) return <div className="text-sm text-ink-500">Loading your details…</div>;

  if (data && !data.editable) {
    return (
      <Card>
        <CardHeader title="KYC verified" description="Your documents have been approved. Contact support if anything needs changing." />
        <Button href="/partner">Back to dashboard</Button>
      </Card>
    );
  }

  const complete = saved?.complete ?? data?.complete ?? false;
  const missing = saved?.missing ?? data?.missing ?? [];

  return (
    <div className="space-y-5">
      <div>
        <Badge tone={complete ? "success" : "warning"} className="mb-2">
          {complete ? "KYC complete" : "KYC pending"}
        </Badge>
        <h1 className="font-display text-xl">Finish your KYC</h1>
        <p className="mt-1 text-sm text-ink-500">
          Your account is active — only these documents are left. You can save part-way and come back at any time.
        </p>
      </div>

      {!complete && missing.length > 0 && (
        <div className="rounded-xl border border-warning-200 bg-warning-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-warning-800">
            <Icon.Document size={16} /> Still needed
          </div>
          <ul className="mt-2 list-disc pl-5 text-sm text-warning-800">
            {missing.map((m) => <li key={m}>{m}</li>)}
          </ul>
        </div>
      )}

      {complete && (
        <div className="rounded-xl border border-success-200 bg-success-50 p-4 text-sm text-success-800">
          <div className="flex items-center gap-2 font-semibold"><Icon.Check size={16} /> All documents received</div>
          <p className="mt-1">Your account will be reviewed within 12–24 hours. You&apos;ll get a message once approved.</p>
        </div>
      )}

      {err && <div className="rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

      <Card>
        <CardHeader title={isArc ? "Centre details" : "Partner details"} />
        <div className="space-y-4">
          {isArc ? (
            <>
              <div className="field">
                <label className="label">Centre name <span className="text-danger-600">*</span></label>
                <input className="input" value={text.center_name ?? ""} onChange={(e) => set("center_name", e.target.value)} placeholder="e.g. Sharma Jan Seva Kendra" />
              </div>
              <div className="field">
                <label className="label">Centre address <span className="text-danger-600">*</span></label>
                <textarea className="input" rows={3} value={text.address ?? ""} onChange={(e) => set("address", e.target.value)} placeholder="Shop no., street, area, city, state, PIN" />
              </div>
              <div className="field">
                <label className="label">Centre registration no. <span className="text-ink-400 font-normal">(optional)</span></label>
                <input className="input" value={text.center_reg_number ?? ""} onChange={(e) => set("center_reg_number", e.target.value)} placeholder="CSC, Jan Seva Kendra, or Shops &amp; Estab. number" />
              </div>
            </>
          ) : (
            <>
              <div className="field">
                <label className="label">Area of operation <span className="text-danger-600">*</span></label>
                <input className="input" value={text.area_of_operation ?? ""} onChange={(e) => set("area_of_operation", e.target.value)} placeholder="City or region you cover" />
              </div>
              <div className="field">
                <label className="label">Company name <span className="text-ink-400 font-normal">(optional)</span></label>
                <input className="input" value={text.company_name ?? ""} onChange={(e) => set("company_name", e.target.value)} />
              </div>
            </>
          )}
          <div className="field">
            <label className="label">GSTIN <span className="text-ink-400 font-normal">(optional)</span></label>
            <input className="input font-mono uppercase" maxLength={15} value={text.gst_number ?? ""} onChange={(e) => set("gst_number", e.target.value.toUpperCase())} placeholder="22AAAAA0000A1Z5" />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Identity documents" description="Aadhaar and PAN, as printed on the cards." />
        <div className="space-y-4">
          <div className="field">
            <label className="label">Aadhaar number <span className="text-danger-600">*</span></label>
            <input className="input font-mono" inputMode="numeric" maxLength={12}
              value={text.aadhar_number ?? ""}
              onChange={(e) => set("aadhar_number", e.target.value.replace(/\D/g, "").slice(0, 12))}
              placeholder="12 digits" />
          </div>
          {/* Aadhaar is two images. `has_aadhar_photo` is the legacy single
              scan — a partner who submitted before the split already satisfies
              both slots, so neither side is demanded from them again. */}
          <PhotoField label="Aadhaar front side" dataUrl={photo("aadhar_front_photo").data} name={photo("aadhar_front_photo").name}
            inputRef={aadharFrontRef} onPick={pick("aadhar_front_photo")}
            onClear={() => setPhotos((p) => ({ ...p, aadhar_front_photo: EMPTY_PHOTO }))}
            alreadyUploaded={Boolean(kyc?.has_aadhar_front_photo || kyc?.has_aadhar_photo)}
            hint="Upload your Aadhaar card front side image" />
          {/* Optional: a single image of the whole card uploaded above is
              enough, so a second file is never demanded. */}
          <PhotoField label="Aadhaar back side" optional dataUrl={photo("aadhar_back_photo").data} name={photo("aadhar_back_photo").name}
            inputRef={aadharBackRef} onPick={pick("aadhar_back_photo")}
            onClear={() => setPhotos((p) => ({ ...p, aadhar_back_photo: EMPTY_PHOTO }))}
            alreadyUploaded={Boolean(kyc?.has_aadhar_back_photo || kyc?.has_aadhar_photo)}
            hint="Upload your Back side Aadhaar image" />

          <div className="field">
            <label className="label">PAN number <span className="text-danger-600">*</span></label>
            <input className="input font-mono uppercase" maxLength={10}
              value={text.pan_number ?? ""}
              onChange={(e) => set("pan_number", e.target.value.toUpperCase().slice(0, 10))}
              placeholder="ABCDE1234F" />
          </div>
          <PhotoField label="PAN card photo" dataUrl={photo("pan_photo").data} name={photo("pan_photo").name}
            inputRef={panRef} onPick={pick("pan_photo")}
            onClear={() => setPhotos((p) => ({ ...p, pan_photo: EMPTY_PHOTO }))}
            alreadyUploaded={Boolean(kyc?.has_pan_photo)} />

          {isArc && (
            <PhotoField label="Business registration document" dataUrl={photo("business_reg_photo").data} name={photo("business_reg_photo").name}
              inputRef={bizRef} onPick={pick("business_reg_photo")}
              onClear={() => setPhotos((p) => ({ ...p, business_reg_photo: EMPTY_PHOTO }))}
              alreadyUploaded={Boolean(kyc?.has_business_reg_photo)}
              hint="CSC certificate, Shops &amp; Estab. licence, etc." />
          )}
        </div>
      </Card>

      {!isArc && (
        <Card>
          <CardHeader title="Bank details" description="Where your payouts go. Optional — you can add these later." />
          <div className="space-y-4">
            <div className="field">
              <label className="label">Account holder name</label>
              <input className="input" value={text.bank_account_name ?? ""} onChange={(e) => set("bank_account_name", e.target.value)} />
            </div>
            <div className="field">
              <label className="label">Account number</label>
              <input className="input font-mono" value={text.bank_account_number ?? ""} onChange={(e) => set("bank_account_number", e.target.value)} />
            </div>
            <div className="field">
              <label className="label">IFSC</label>
              <input className="input font-mono uppercase" maxLength={11} value={text.bank_ifsc ?? ""} onChange={(e) => set("bank_ifsc", e.target.value.toUpperCase())} placeholder="HDFC0001234" />
            </div>
          </div>
        </Card>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button onClick={save} loading={saving} className="sm:flex-1">
          {complete ? "Save changes" : "Save and continue"}
        </Button>
        <Button href="/partner" variant="outline">Back to dashboard</Button>
      </div>
      <p className="text-xs text-ink-400">
        Saving keeps whatever you&apos;ve entered so far — you don&apos;t have to finish in one sitting.
      </p>
    </div>
  );
}

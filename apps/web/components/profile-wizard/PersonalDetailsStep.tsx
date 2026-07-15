"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiForm } from "@/lib/api";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

export interface PersonalDetailsForm {
  name: string;
  email: string;
  mobile: string;
  dob: string;
  gender: string;
  current_location: string;
  photo_url: string | null;
}

// Step 1 — Personal Details. name/email/mobile are prefilled read-only from
// registration (email/mobile changes need their own OTP flows, out of scope
// here); dob/gender/location/photo are collected fresh by the wizard.
export function PersonalDetailsStep({
  form,
  onChange,
  onPhotoUploaded,
}: {
  form: PersonalDetailsForm;
  onChange: (patch: Partial<PersonalDetailsForm>) => void;
  onPhotoUploaded: (photoUrl: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const MAX_SIZE = 3 * 1024 * 1024;
  // Local object-URL preview: shows the picked image immediately and keeps
  // showing it even if the server round-trip fails to return a usable URL.
  const [preview, setPreview] = useState<string | null>(null);
  const [photoErr, setPhotoErr] = useState("");

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const uploadPhoto = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return apiForm<{ photo_url: string }>("/api/candidate/photo-upload", fd);
    },
    onSuccess: (res) => { if (res.photo_url) onPhotoUploaded(res.photo_url); },
    onError: (e: any) => {
      setPreview(null);
      setPhotoErr(e?.message === "image_required" ? "Please choose a JPG, PNG or WEBP image." : "Photo upload failed. Please try again.");
    },
  });

  function pickPhoto(file?: File | null) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoErr("Only JPG, PNG or WEBP images are allowed.");
      return;
    }
    if (file.size > MAX_SIZE) {
      setPhotoErr("Image is too large. Maximum size is 3MB.");
      return;
    }
    setPhotoErr("");
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(file);
    });
    uploadPhoto.mutate(file);
  }

  const shownPhoto = preview ?? form.photo_url;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-ink-100 bg-ink-50">
          {shownPhoto ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={shownPhoto} alt="Profile" className="h-full w-full object-cover" />
          ) : (
            <Icon.Users size={28} className="text-ink-300" />
          )}
        </div>
        <div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} loading={uploadPhoto.isPending} leftIcon={<Icon.Upload size={14} />}>
            {shownPhoto ? "Change photo" : "Upload photo"}
          </Button>
          <p className="help mt-1">JPG, PNG or WEBP, up to 3MB. Optional.</p>
          {photoErr && <p className="mt-1 text-xs font-medium text-danger-600">{photoErr}</p>}
        </div>
      </div>

      <div className="field">
        <label className="label">Full name</label>
        <input className="input" value={form.name} onChange={(e) => onChange({ name: e.target.value })} required />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label className="label">Email address</label>
          <input className="input" value={form.email} disabled />
          <p className="help">Set at registration.</p>
        </div>
        <div className="field">
          <label className="label">Mobile number</label>
          <input className="input" value={form.mobile} disabled />
          <p className="help">Set at registration.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label className="label">Date of birth</label>
          <input className="input" type="date" max={new Date().toISOString().slice(0, 10)} value={form.dob ?? ""} onChange={(e) => onChange({ dob: e.target.value })} required />
        </div>
        <div className="field">
          <label className="label">Gender</label>
          <select className="input" value={form.gender ?? ""} onChange={(e) => onChange({ gender: e.target.value })} required>
            <option value="">— Select —</option>
            {GENDER_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </div>
      </div>

      <div className="field">
        <label className="label">Current location</label>
        <div className="relative">
          <Icon.MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
          <input className="input pl-10" value={form.current_location ?? ""} onChange={(e) => onChange({ current_location: e.target.value })} required />
        </div>
      </div>
    </div>
  );
}

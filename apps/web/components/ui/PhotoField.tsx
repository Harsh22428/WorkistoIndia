"use client";
import { Icon } from "@/components/ui/Icon";

/** Max size for a KYC document image. Photos are stored as base64 data-URLs,
 *  so this cap is what keeps a signup request from being rejected outright. */
export const MAX_PHOTO_BYTES = 600_000; // 600 KB

/** Read a picked file as a data-URL, enforcing the size cap. Calls `onError`
 *  with a ready-to-show message when the file is too large. */
export function readPhotoFile(
  file: File,
  onDone: (dataUrl: string, name: string) => void,
  onError: (message: string) => void,
) {
  if (file.size > MAX_PHOTO_BYTES) {
    onError("Photo must be under 600 KB. Resize or compress it first.");
    return;
  }
  onError("");
  const reader = new FileReader();
  reader.onload = () => onDone(reader.result as string, file.name);
  reader.readAsDataURL(file);
}

/** Reusable 600 KB image picker with preview + clear, shared by ARC/BD
 *  registration and the resume-KYC page.
 *
 *  `alreadyUploaded` covers the resume case: the server holds the document but
 *  deliberately doesn't send the base64 back, so there is nothing to preview —
 *  the field still has to read as done, not as an empty required field. */
export function PhotoField({
  label, optional, dataUrl, name, inputRef, onPick, onClear, hint, alreadyUploaded,
}: {
  label: string;
  optional?: boolean;
  dataUrl: string;
  name: string;
  inputRef: React.RefObject<HTMLInputElement>;
  onPick: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
  hint?: string;
  alreadyUploaded?: boolean;
}) {
  return (
    <div className="field">
      <label className="label">{label}{" "}
        {optional
          ? <span className="text-ink-400 font-normal">(optional — max 600 KB)</span>
          : <><span className="text-danger-600">*</span> <span className="text-ink-400 font-normal">(max 600 KB)</span></>}
      </label>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPick} />
      {dataUrl ? (
        <div className="flex items-center gap-3 rounded-xl border border-success-200 bg-success-50 p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dataUrl} alt={label} className="h-14 w-14 rounded-lg object-cover" />
          <div className="flex-1 min-w-0">
            <div className="truncate text-sm font-medium text-ink-900">{name}</div>
            <div className="text-xs text-success-700 flex items-center gap-1 mt-0.5">
              <Icon.Check size={12} /> Photo uploaded
            </div>
          </div>
          <button type="button" onClick={onClear}
            className="rounded-lg p-1.5 text-ink-400 hover:bg-danger-50 hover:text-danger-600">
            <Icon.X size={16} />
          </button>
        </div>
      ) : alreadyUploaded ? (
        <div className="flex items-center gap-3 rounded-xl border border-success-200 bg-success-50 p-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-success-100 text-success-700">
            <Icon.Check size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-ink-900">Already uploaded</div>
            <div className="text-xs text-ink-500">We have this on file. Upload again only to replace it.</div>
          </div>
          <button type="button" onClick={() => inputRef.current?.click()}
            className="rounded-lg px-2 py-1 text-xs font-semibold text-success-700 hover:bg-success-100">
            Replace
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => inputRef.current?.click()}
          className="flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-ink-200 p-4 text-left hover:border-success-400 hover:bg-success-50 transition-colors">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-100 text-ink-400">
            <Icon.Upload size={20} />
          </div>
          <div>
            <div className="text-sm font-medium text-ink-700">{hint ?? `Upload your ${label.toLowerCase()}`}</div>
            <div className="text-xs text-ink-400">JPG, PNG or WebP · Max 600 KB</div>
          </div>
        </button>
      )}
    </div>
  );
}

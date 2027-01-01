import qrCode from "qrcode-generator";

type PosterJob = {
  id: number; job_title: string; location?: string; salary_min?: number; salary_max?: number;
  salary_period?: string; employers?: { company_name?: string; company_logo?: string; verification_status?: string };
};

export async function downloadJobPoster(job: PosterJob) {
  const url = new URL(`/jobs/${job.id}`, location.origin);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image generation unavailable");
  const line = (value: string, x: number, y: number, size: number, color: string, width = 944) => {
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, width);
  };
  ctx.fillStyle = "#faf8f1";
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = "#173c34";
  ctx.fillRect(0, 0, 1080, 190);
  line("Jobodaya", 68, 120, 76, "#ffffff");
  const logo = job.employers?.company_logo;
  if (logo && /^https?:\/\//i.test(logo)) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = logo;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([img.decode(), new Promise((_, reject) => { timer = setTimeout(reject, 2500); })]);
      const scale = Math.min(136 / img.width, 128 / img.height);
      ctx.drawImage(img, 875, 30, img.width * scale, img.height * scale);
    } catch { /* Company name remains readable when the logo cannot load. */ }
    finally { clearTimeout(timer); }
  }
  line(job.employers?.company_name || "Hiring on Jobodaya", 68, 286, 46, "#344f49");
  if (job.employers?.verification_status === "verified") line("Verified employer", 68, 337, 31, "#146848");
  line(job.job_title, 68, 457, 78, "#142f29");
  line(job.location || "", 68, 539, 46, "#344f49");
  const money = (v: number) => "₹" + v.toLocaleString("en-IN");
  const min = job.salary_min, max = job.salary_max;
  const pay = min != null && max != null ? `${money(min)} – ${money(max)}` : min != null ? `From ${money(min)}` : max != null ? `Up to ${money(max)}` : "";
  if (pay) line([pay, job.salary_period].filter(Boolean).join(" · "), 68, 630, 48, "#142f29");
  line("No registration or joining fees", 68, 705, 34, "#146848");
  line("Scan to apply", 68, 878, 54, "#142f29", 590);
  line(url.host + url.pathname, 68, 946, 32, "#344f49", 590);
  const qr = qrCode(0, "M");
  qr.addData(url.href);
  qr.make();
  const count = qr.getModuleCount(), unit = Math.floor(304 / (count + 8));
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(704, 738, 304, 304);
  const inset = Math.floor((304 - count * unit) / 2);
  ctx.fillStyle = "#102a24";
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    if (qr.isDark(y, x)) ctx.fillRect(704 + inset + x * unit, 738 + inset + y * unit, unit, unit);
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Image export failed")), "image/png"));
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = `Jobodaya-job-${job.id}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
}

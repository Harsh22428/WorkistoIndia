// PII masking for the /superadmin console (decision Q2: mask by default, an
// explicit ?reveal=1 unmasks AND is audited by the caller).

export function maskEmail(email?: string | null): string | null {
  if (!email) return email ?? null;
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  const head = user.slice(0, 2);
  return `${head}${"*".repeat(Math.max(1, user.length - 2))}@${domain}`;
}

export function maskPhone(phone?: string | null): string | null {
  if (!phone) return phone ?? null;
  const last = phone.slice(-3);
  return `${"*".repeat(Math.max(1, phone.length - 3))}${last}`;
}

// Mask the PII fields of an enriched user-ish object unless reveal is true.
export function maskUser<T extends { email?: string | null; mobile?: string | null }>(
  row: T,
  reveal: boolean,
): T {
  if (reveal || !row) return row;
  return { ...row, email: maskEmail(row.email), mobile: maskPhone(row.mobile) };
}

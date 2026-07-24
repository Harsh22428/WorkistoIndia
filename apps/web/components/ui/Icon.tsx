import * as React from "react";

type Props = React.SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 20, p: React.SVGProps<SVGSVGElement>) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none",
  stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
  ...p,
});

export const Icon = {
  Search: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
  ),
  MapPin: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M12 22s-7-7.58-7-12a7 7 0 1 1 14 0c0 4.42-7 12-7 12Z"/><circle cx="12" cy="10" r="3"/></svg>
  ),
  Home: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/></svg>
  ),
  Briefcase: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>
  ),
  Building: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h.01M12 7h.01M16 7h.01M8 11h.01M12 11h.01M16 11h.01M10 21v-4h4v4"/></svg>
  ),
  Coins: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18M7 6h1v4M16.71 13.88l.71.71-2.83 2.83"/></svg>
  ),
  Bell: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>
  ),
  Sparkles: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>
  ),
  Check: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="m5 12 5 5L20 7"/></svg>
  ),
  ChevronDown: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="m6 9 6 6 6-6"/></svg>
  ),
  ChevronRight: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="m9 6 6 6-6 6"/></svg>
  ),
  Menu: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M4 6h16M4 12h16M4 18h16"/></svg>
  ),
  X: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M6 6l12 12M18 6 6 18"/></svg>
  ),
  Filter: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M3 5h18M6 12h12M10 19h4"/></svg>
  ),
  Upload: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M12 3v12m-5-7 5-5 5 5M5 21h14"/></svg>
  ),
  Download: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/></svg>
  ),
  Bookmark: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M6 3h12v18l-6-4-6 4Z"/></svg>
  ),
  Globe: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>
  ),
  Phone: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M22 16.92V21a1 1 0 0 1-1.09 1A19 19 0 0 1 2 4.09 1 1 0 0 1 3 3h4.09a1 1 0 0 1 1 .75l1 4a1 1 0 0 1-.29 1L7.21 10.21a16 16 0 0 0 6.58 6.58l1.46-1.46a1 1 0 0 1 1-.29l4 1a1 1 0 0 1 .75 1Z"/></svg>
  ),
  Mail: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
  ),
  ShieldCheck: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/><path d="m9 12 2 2 4-4"/></svg>
  ),
  Rocket: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M5 19s-1-4 3-8c4-4 9-3 9-3s1 5-3 9c-4 4-9 2-9 2Z"/><path d="m9 15-3 3M14 9a2 2 0 1 1-2 2"/></svg>
  ),
  Users: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 3a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6"/></svg>
  ),
  TrendingUp: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>
  ),
  Settings: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3 1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8c.2.6.7 1 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>
  ),
  LogOut: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>
  ),
  Star: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="m12 3 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9Z"/></svg>
  ),
  Plus: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M12 5v14M5 12h14"/></svg>
  ),
  Document: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M9 13h6M9 17h4"/></svg>
  ),
  ArrowRight: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M5 12h14M13 5l7 7-7 7"/></svg>
  ),
  Copy: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><rect x="9" y="9" width="10" height="10" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
  ),
  Wallet: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M21 7H5a2 2 0 0 0 0 4h16a1 1 0 0 1 1 1v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a4 4 0 0 1 4-4h12"/><circle cx="17" cy="14" r="1.2"/></svg>
  ),
  Eye: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
  ),
  Calendar: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>
  ),
  Edit: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
  ),
  Lock: ({ size, ...p }: Props) => (
    <svg {...base(size, p)}><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
  ),
};

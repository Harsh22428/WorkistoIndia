import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1rem", sm: "1.5rem", lg: "2rem" },
      screens: { sm: "640px", md: "768px", lg: "1024px", xl: "1200px", "2xl": "1320px" },
    },
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#dbe6ff",
          200: "#bcd0ff",
          300: "#8eb1ff",
          400: "#5e87ff",
          500: "#3a63ff",
          600: "#1f43f0",
          DEFAULT: "#1f43f0",
          700: "#1933c5",
          800: "#172d9b",
          900: "#172a7a",
          dark: "#0846bf",
        },
        accent: {
          50: "#fff7ed",
          100: "#ffedd5",
          400: "#fb923c",
          500: "#f97316",
          600: "#ea580c",
          DEFAULT: "#f97316",
          700: "#c2410c",
        },
        ink: {
          50: "#f8fafc",
          100: "#f1f5f9",
          200: "#e2e8f0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748b",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#0f172a",
        },
        success: { 50: "#ecfdf5", 100: "#d1fae5", 500: "#10b981", 600: "#059669", 700: "#047857" },
        warning: { 50: "#fffbeb", 100: "#fef3c7", 500: "#f59e0b", 600: "#d97706" },
        danger: { 50: "#fef2f2", 100: "#fee2e2", 500: "#ef4444", 600: "#dc2626", 700: "#b91c1c" },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "var(--font-deva)",
          "ui-sans-serif",
          "system-ui",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        display: [
          "var(--font-display)",
          "var(--font-sans)",
          "var(--font-deva)",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
        ],
      },
      fontSize: {
        // Bumped up the small sizes a notch for a more legible, professional
        // read (captions, helper text, chips, table cells). Headings unchanged.
        "2xs": ["0.75rem", { lineHeight: "1.05rem" }],   // was 0.6875rem
        "xs": ["0.8125rem", { lineHeight: "1.15rem" }],  // was 0.75rem
        "sm": ["0.9375rem", { lineHeight: "1.4rem" }],   // was 0.875rem
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.125rem",
        "3xl": "1.5rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,23,42,0.04), 0 4px 12px rgba(15,23,42,0.04)",
        card: "0 1px 3px rgba(15,23,42,0.06), 0 8px 24px -8px rgba(15,23,42,0.10)",
        pop: "0 8px 24px -4px rgba(31,67,240,0.30)",
        ring: "0 0 0 4px rgba(31,67,240,0.15)",
      },
      backgroundImage: {
        "grid-faint":
          "linear-gradient(to right, rgba(15,23,42,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.04) 1px, transparent 1px)",
        "hero-glow":
          "radial-gradient(70% 55% at 50% 0%, rgba(31,67,240,0.13) 0%, rgba(31,67,240,0) 75%)",
        "hero-base":
          "linear-gradient(180deg, #eef4ff 0%, #f8fafc 55%, #ffffff 100%)",
        "brand-gradient": "linear-gradient(135deg, #1f43f0 0%, #5e87ff 60%, #f97316 130%)",
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        "logo-pulse": {
          "0%, 100%": { transform: "scale(1)", opacity: "0.9" },
          "50%": { transform: "scale(1.03)", opacity: "1" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.4s ease-out both",
        shimmer: "shimmer 1.4s linear infinite",
        "logo-pulse": "logo-pulse 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;

/** @type {import('tailwindcss').Config} */
const withAlpha = (rgbVar) => `rgb(var(${rgbVar}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],

  theme: {
    // Override screens hoàn toàn — chỉ dùng md: và desktop:
    screens: {
      md: "768px",
      desktop: "1025px",
    },

    extend: {
      // ── Typography ─────────────────────────────
      fontFamily: {
        sans: ['"Be Vietnam Pro"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: [
          '"JetBrains Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },

      fontSize: {
        // Display & Headings
        display: [
          "2rem",
          {
            lineHeight: "1.25",
            fontWeight: "700",
            letterSpacing: "-0.02em",
          },
        ],

        h1: [
          "1.5rem",
          {
            lineHeight: "1.333",
            fontWeight: "700",
            letterSpacing: "-0.02em",
          },
        ],

        h2: [
          "1.25rem",
          {
            lineHeight: "1.4",
            fontWeight: "600",
            letterSpacing: "-0.015em",
          },
        ],

        h3: [
          "1.125rem",
          {
            lineHeight: "1.333",
            fontWeight: "600",
          },
        ],

        // Body
        "body-lg": [
          "1rem",
          {
            lineHeight: "1.5",
            fontWeight: "400",
          },
        ],

        body: [
          "0.875rem",
          {
            lineHeight: "1.5",
            fontWeight: "400",
          },
        ],

        // Supporting text
        small: [
          "0.8125rem",
          {
            lineHeight: "1.429",
            fontWeight: "400",
          },
        ],

        caption: [
          "0.75rem",
          {
            lineHeight: "1.333",
            fontWeight: "500",
          },
        ],

        // Technical data
        mono: [
          "0.8125rem",
          {
            lineHeight: "1.429",
            fontWeight: "500",
          },
        ],
      },

      // ── Font Weight ────────────────────────────
      fontWeight: {
        regular: "400",
        medium: "500",
        semibold: "600",
        bold: "700",
        extrabold: "800",
      },

      // ── Colors (RGB triplet để hỗ trợ modifier độ mờ /opacity) ──
      colors: {
        // Brand (Teal)
        brand: {
          50: withAlpha("--c-brand-50-rgb"),
          100: withAlpha("--c-brand-100-rgb"),
          200: withAlpha("--c-brand-200-rgb"),
          300: withAlpha("--c-brand-300-rgb"),
          400: withAlpha("--c-brand-400-rgb"),
          500: withAlpha("--c-brand-500-rgb"),
          600: withAlpha("--c-brand-600-rgb"),
          700: withAlpha("--c-brand-700-rgb"),
          800: withAlpha("--c-brand-800-rgb"),
          900: withAlpha("--c-brand-900-rgb"),
          text: withAlpha("--c-brand-text-rgb"),
          "solid-hover": withAlpha("--c-brand-solid-hover-rgb"),
          "solid-active": withAlpha("--c-brand-solid-active-rgb"),
        },

        // Signature Hero (stable across light/dark)
        hero: {
          from: withAlpha("--c-signature-hero-from-rgb"),
          mid: withAlpha("--c-signature-hero-mid-rgb"),
          to: withAlpha("--c-signature-hero-to-rgb"),
        },

        // Clay
        clay: {
          600: withAlpha("--c-clay-600-rgb"),
          100: withAlpha("--c-clay-100-rgb"),
          ink: withAlpha("--c-clay-ink-rgb"),
        },

        // Sand
        sand: {
          DEFAULT: withAlpha("--c-sand-rgb"),
          100: withAlpha("--c-sand-100-rgb"),
          600: withAlpha("--c-sand-600-rgb"),
          700: withAlpha("--c-sand-700-rgb"),
          ink: withAlpha("--c-sand-ink-rgb"),
        },

        // Sage
        sage: {
          DEFAULT: withAlpha("--c-sage-rgb"),
          100: withAlpha("--c-sage-100-rgb"),
          600: withAlpha("--c-sage-600-rgb"),
          700: withAlpha("--c-sage-700-rgb"),
          ink: withAlpha("--c-sage-ink-rgb"),
        },

        // Mist
        mist: {
          100: withAlpha("--c-mist-100-rgb"),
          ink: withAlpha("--c-mist-ink-rgb"),
        },

        // Mauve
        mauve: {
          100: withAlpha("--c-mauve-100-rgb"),
          ink: withAlpha("--c-mauve-ink-rgb"),
        },

        // Neutrals
        canvas: withAlpha("--c-canvas-rgb"),
        surface: withAlpha("--c-surface-rgb"),
        subtle: withAlpha("--c-subtle-rgb"),

        line: {
          DEFAULT: withAlpha("--c-line-rgb"),
          strong: withAlpha("--c-line-strong-rgb"),
        },

        ink: {
          DEFAULT: withAlpha("--c-ink-rgb"),
          2: withAlpha("--c-ink-2-rgb"),
          3: withAlpha("--c-ink-3-rgb"),
        },

        focus: withAlpha("--c-focus-rgb"),

        // Semantic
        success: {
          bg: withAlpha("--c-success-bg-rgb"),
          ink: withAlpha("--c-success-ink-rgb"),
          border: withAlpha("--c-success-border-rgb"),
        },

        warning: {
          bg: withAlpha("--c-warning-bg-rgb"),
          ink: withAlpha("--c-warning-ink-rgb"),
          border: withAlpha("--c-warning-border-rgb"),
        },

        danger: {
          bg: withAlpha("--c-danger-bg-rgb"),
          600: withAlpha("--c-danger-600-rgb"),
          700: withAlpha("--c-danger-700-rgb"),
          ink: withAlpha("--c-danger-ink-rgb"),
          border: withAlpha("--c-danger-border-rgb"),
        },

        info: {
          bg: withAlpha("--c-info-bg-rgb"),
          ink: withAlpha("--c-info-ink-rgb"),
          border: withAlpha("--c-info-border-rgb"),
        },

        neutral: {
          bg: withAlpha("--c-neutral-bg-rgb"),
          ink: withAlpha("--c-neutral-ink-rgb"),
          border: withAlpha("--c-neutral-border-rgb"),
        },
      },

      // ── Border Radius ──────────────────────────
      borderRadius: {
        xs: "var(--radius-xs)",
        input: "var(--radius-input)",
        button: "var(--radius-button)",
        card: "var(--radius-card)",
        panel: "var(--radius-panel)",
        pill: "var(--radius-pill)",
      },

      // ── Box Shadow ─────────────────────────────
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
      },
    },
  },

  plugins: [],
};

import { MODE_LABELS, useThemeStore } from "../lib/theme";

/** NeuraSim mark: a neuron drawn as a tree. Dendrites are the branches, the axon is the trunk, and the spike starts at the root. */
export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="NeuraSim">
      <rect width="48" height="48" rx="13" fill="rgb(var(--logo-tile))" />
      <path
        d="M24 41V26M24 26 13 13M24 26l11-13M24 26V9M18 19l-8 1M30 19l8 1"
        fill="none"
        stroke="rgb(var(--logo-branch))"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="24" cy="26" r="5" fill="rgb(var(--logo-branch))" />
      <g fill="rgb(var(--logo-leaf))">
        <circle cx="13" cy="12" r="3" />
        <circle cx="35" cy="12" r="3" />
        <circle cx="24" cy="8" r="3" />
        <circle cx="9" cy="20" r="2.5" />
        <circle cx="39" cy="20" r="2.5" />
      </g>
      <circle cx="24" cy="41" r="2.8" fill="rgb(var(--logo-root))" />
    </svg>
  );
}

const ICONS = {
  // device, leaf, moon: simple outline glyphs
  auto: <path d="M4 5h16v11H4zM9 20h6M12 16v4" />,
  forest: <path d="M12 21V11M12 11C7 11 5 7 6 3c4 0 7 2 6 8Zm0 0c5 0 7-4 6-8-4 0-7 2-6 8Z" />,
  brainbow: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
} as const;

/** Cycles Match device → Light forest → Dark brainbow. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const mode = useThemeStore((s) => s.mode);
  const cycle = useThemeStore((s) => s.cycle);
  return (
    <button
      type="button"
      onClick={cycle}
      className={`btn whitespace-nowrap text-slate-300 hover:bg-white/10 hover:text-bone ${className}`}
      title={`Theme: ${MODE_LABELS[mode]} (click to change)`}
      aria-label={`Theme: ${MODE_LABELS[mode]}. Click to change.`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {ICONS[mode]}
      </svg>
      <span className="hidden lg:inline">{MODE_LABELS[mode]}</span>
    </button>
  );
}

import { useEffect, useRef } from "react";
import Plotly from "plotly.js-dist-min";
import type { Config, Data, Layout } from "plotly.js";
import { tok, useTheme } from "../../lib/theme";

export const baseLayout = (overrides: Partial<Layout> = {}): Partial<Layout> => ({
  paper_bgcolor: "rgba(0,0,0,0)",
  plot_bgcolor: "rgba(0,0,0,0)",
  font: { family: "Instrument Sans, system-ui, sans-serif", size: 11, color: tok("chart-text") },
  margin: { l: 52, r: 14, t: 8, b: 40 },
  showlegend: true,
  legend: { orientation: "h", y: 1.12, x: 0, bgcolor: "rgba(0,0,0,0)", font: { size: 10 } },
  hovermode: "closest",
  ...overrides,
  xaxis: { gridcolor: tok("grid"), zerolinecolor: tok("axis"), linecolor: tok("axis"), ...(overrides.xaxis ?? {}) },
  yaxis: { gridcolor: tok("grid"), zerolinecolor: tok("axis"), linecolor: tok("axis"), ...(overrides.yaxis ?? {}) },
});

const config: Partial<Config> = {
  displaylogo: false,
  responsive: true,
  modeBarButtonsToRemove: ["select2d", "lasso2d", "autoScale2d"],
};

/**
 * Thin Plotly wrapper. Re-renders with Plotly.react (diffing) at most once per
 * animation frame, which keeps WebGL traces smooth while data streams in.
 */
export default function Plot({ data, layout, className }: { data: Data[]; layout: Partial<Layout>; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<number | null>(null);
  const theme = useTheme();

  useEffect(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (!ref.current) return;
      // Axis and text colours always follow the current theme, whatever the caller built the layout with.
      const axis = { gridcolor: tok("grid"), zerolinecolor: tok("axis"), linecolor: tok("axis") };
      const themed = {
        ...layout,
        font: { ...(layout.font ?? {}), color: tok("chart-text") },
        xaxis: { ...(layout.xaxis ?? {}), ...axis },
        yaxis: { ...(layout.yaxis ?? {}), ...axis },
        datarevision: Date.now(),
      };
      Plotly.react(ref.current, data, themed, config);
    });
  }, [data, layout, theme]);

  useEffect(() => {
    const el = ref.current;
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (el) Plotly.purge(el);
    };
  }, []);

  return <div ref={ref} className={className ?? "h-full w-full"} />;
}

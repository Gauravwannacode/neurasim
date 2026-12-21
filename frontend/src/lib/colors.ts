/**
 * Data colours for both themes. Values live in CSS variables (src/index.css),
 * checked with the colour-vision validator on each theme's panel. Use the
 * *Var forms in HTML/SVG (they switch with no re-render) and the *Hex forms
 * for canvas, WebGL and Plotly (re-read them when useTheme() changes).
 */
import { cssVar, tok } from "./theme";

/** Inputs: three related colours plus a marker shape each, so they stay distinct in both themes. */
export const INPUT_SYMBOLS = ["circle", "square", "diamond"] as const;
export const inputShade = (index: number) => cssVar(`in${index % 3}`);
export const inputHex = (index: number) => tok(`in${index % 3}`);
export const inputSymbol = (index: number) => INPUT_SYMBOLS[index % 3];

/** Populations: six series colours in a fixed order. */
export const seriesVar = (index: number) => cssVar(`s${(index % 6) + 1}`);
export const seriesHex = (index: number) => tok(`s${(index % 6) + 1}`);

/** Decorative accents used by the landing page and previews. */
export const BRAINBOW_VARS = ["violet-500", "teal-400", "coral", "azure", "rosy", "lime"];

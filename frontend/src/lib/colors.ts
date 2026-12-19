/**
 * Input (stimulus) groups are drawn in three steps of one gold, light to dark,
 * so they read as "inputs" yet stay distinguishable from each other. Checked
 * with the colour-vision validator on the dark panel (worst pair ΔE 15.5).
 */
export const INPUT_SHADES = ["#e8c27a", "#c98500", "#8a5a00"];

export const inputShade = (index: number) => INPUT_SHADES[index % INPUT_SHADES.length];

/**
 * Map a probability [0,1] to a CSS color string.
 * null → neutral gray (first token with no prediction).
 */
export function probToColor(prob, opacity = 1) {
  if (prob === null || prob === undefined) return `rgba(90,82,114,${opacity * 0.3})`;
  const p = Math.max(0, Math.min(1, prob));

  // 3-color trio: Neon Rose → Electric Cyan → Acid Lime
  const stops = [
    { at: 0.0,  r: 255, g: 60,  b: 120 },   // #FF3C78  rose (surprise)
    { at: 0.25, r: 200, g: 60,  b: 200 },   // blend
    { at: 0.5,  r: 60,  g: 240, b: 255 },   // #3CF0FF  cyan (moderate)
    { at: 0.75, r: 140, g: 245, b: 100 },   // blend
    { at: 1.0,  r: 196, g: 241, b: 41  },   // #C4F129  lime (confident)
  ];

  let lo = stops[0], hi = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (p >= stops[i].at && p <= stops[i + 1].at) {
      lo = stops[i];
      hi = stops[i + 1];
      break;
    }
  }

  const t = hi.at === lo.at ? 0 : (p - lo.at) / (hi.at - lo.at);
  const r = Math.round(lo.r + (hi.r - lo.r) * t);
  const g = Math.round(lo.g + (hi.g - lo.g) * t);
  const b = Math.round(lo.b + (hi.b - lo.b) * t);
  return `rgba(${r},${g},${b},${opacity})`;
}

/**
 * Format a probability as a human-readable percentage string.
 */
export function fmtProb(p) {
  if (p === null || p === undefined) return "—";
  if (p >= 0.01) return `${(p * 100).toFixed(1)}%`;
  if (p >= 0.001) return `${(p * 100).toFixed(2)}%`;
  return `${(p * 100).toExponential(1)}`;
}

/**
 * Format a token string for display: make whitespace visible.
 */
export function fmtToken(s) {
  if (!s && s !== "") return "(null)";
  if (s === "") return "∅";
  return s
    .replace(/ /g, "␣")
    .replace(/\n/g, "↵")
    .replace(/\t/g, "⇥")
    .replace(/\r/g, "⏎");
}

/**
 * Map entropy to a 0..1 intensity for the entropy graph.
 * Higher entropy → 1 (more uncertain).
 */
export function entropyIntensity(e, maxEntropy = 12) {
  if (e === null || e === undefined) return 0;
  return Math.min(1, e / maxEntropy);
}

/**
 * Returns whether a token looks like a special/control token.
 */
export function isSpecialToken(s) {
  if (!s) return false;
  return /^<[|/]?[^>]+[|/]?>$/.test(s.trim()) || /^<0x[0-9A-Fa-f]+>$/.test(s.trim());
}

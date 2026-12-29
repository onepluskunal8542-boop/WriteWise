/**
 * Shared Recharts theme for the editorial palette (redesign Stage 6).
 * Forest bars, Stone gridlines, muted Ink axis labels — one source so
 * Analytics (and the Design System showcase) never drift apart again.
 */
export const CHART_THEME = {
  colors: {
    forest: "#315C4C",
    forestMid: "#5C8570",
    sage: "#8FB69C",
    grid: "#E8E9E1",
    axis: "#767C72",
    cursor: "#EFF4F0",
  },
  axisTick: { fontSize: 11, fill: "#767C72" },
  tooltipStyle: {
    borderRadius: 8,
    border: "1px solid #E8E9E1",
    fontSize: 12,
    boxShadow: "0 12px 40px rgba(34,39,34,0.14)",
  } as const,
  barRadius: [4, 4, 0, 0] as [number, number, number, number],
};

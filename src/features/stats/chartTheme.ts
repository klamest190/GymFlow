import type { BodyRegion } from '../../data/muscleGroups'
import { useTheme, type ResolvedTheme } from '../../hooks/useUi'

/**
 * SVG chart colors per theme. Recharts writes colors into presentation attributes, where CSS
 * variables aren't reliable, so the values are resolved here instead of in index.css.
 *
 * Validated with the dataviz palette checker against the card surfaces (#f6f7f5 / #171e2e):
 * the light accent is a darker mustard step of the plate yellow, because #f2c200 on a light
 * surface falls below the 3:1 contrast minimum for data marks.
 */
const LIGHT = {
  accent: '#b08900',
  /** Lighter step of the same ramp: the in-progress current week. */
  accentSoft: '#e6cf7a',
  areaOpacity: 0.14,
  surface: '#f6f7f5',
  grid: '#dcdfdb',
  axis: '#7a8187',
  cursor: 'rgba(28, 31, 34, 0.08)',
  /** Sequential ramp for the heatmap, level 0 (no training) → 4. */
  heat: ['rgba(28, 31, 34, 0.08)', '#f3e3a0', '#e2c04a', '#b08900', '#6e5500'],
  /**
   * The body-region plate colors (index.css → --region-*), for the stacked weekly columns and the
   * muscle bars. Validated as a categorical set in this order (dataviz checker, 2026-12-11):
   * adjacent CVD ΔE ≥ 10.9, ≥ 3:1 on the surface, in both themes.
   */
  regions: { push: '#c8322b', pull: '#2f6cc4', core: '#b08900', legs: '#1e7f5c' } as Record<BodyRegion, string>,
}

const DARK: typeof LIGHT = {
  accent: '#f2c200',
  accentSoft: '#6a5a1c',
  areaOpacity: 0.1,
  surface: '#171e2e',
  grid: '#2a3346',
  axis: '#8b95aa',
  cursor: 'rgba(255, 255, 255, 0.06)',
  heat: ['rgba(255, 255, 255, 0.07)', '#4a3e12', '#7a6414', '#b89300', '#f2c200'],
  regions: { push: '#e0574d', pull: '#4a86de', core: '#b38c00', legs: '#1f9480' },
}

/** "Sandstein": the 25 kg plate red takes the accent's place; regions as in light. */
const SANDSTONE: typeof LIGHT = {
  accent: '#c4472d',
  accentSoft: '#e8b4a6',
  areaOpacity: 0.14,
  surface: '#faf6ee',
  grid: '#e4dccf',
  axis: '#857767',
  cursor: 'rgba(60, 40, 25, 0.08)',
  heat: ['rgba(60, 40, 25, 0.08)', '#f2d3c6', '#e39a80', '#c4472d', '#7d2a19'],
  regions: LIGHT.regions,
}

/** "Smaragd": mint on deep green; regions as in dark. */
const EMERALD: typeof LIGHT = {
  accent: '#3ee0a6',
  accentSoft: '#1f6b51',
  areaOpacity: 0.1,
  surface: '#0f1f19',
  grid: '#1f3a2f',
  axis: '#86a093',
  cursor: 'rgba(180, 255, 220, 0.06)',
  heat: ['rgba(180, 255, 220, 0.07)', '#123d2e', '#1b6a4e', '#2aa877', '#3ee0a6'],
  regions: DARK.regions,
}

export type ChartTheme = typeof LIGHT

const BY_THEME: Record<ResolvedTheme, ChartTheme> = { light: LIGHT, dark: DARK, sandstone: SANDSTONE, emerald: EMERALD }

export function useChartTheme(): ChartTheme {
  return BY_THEME[useTheme().resolved]
}

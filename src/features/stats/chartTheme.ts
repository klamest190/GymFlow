import type { BodyRegion } from '../../data/muscleGroups'
import { useTheme } from '../../hooks/useUi'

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

export type ChartTheme = typeof LIGHT

export function useChartTheme(): ChartTheme {
  return useTheme().isDark ? DARK : LIGHT
}

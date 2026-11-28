import { computeResults } from './calc'
import type { Assessment, MetricKey, Student } from './types'

export const METRICS: { v: MetricKey; label: string; unit: string; digits: number }[] = [
  { v: 'weight', label: 'Peso', unit: ' kg', digits: 1 },
  { v: 'fat', label: '% Gordura', unit: '%', digits: 1 },
  { v: 'lean', label: 'Massa magra', unit: ' kg', digits: 1 },
  { v: 'fatMass', label: 'Massa gorda', unit: ' kg', digits: 1 },
  { v: 'bmi', label: 'IMC', unit: '', digits: 1 },
  { v: 'cintura', label: 'Cintura', unit: ' cm', digits: 1 },
  { v: 'abdomen', label: 'Abdômen', unit: ' cm', digits: 1 },
  { v: 'quadril', label: 'Quadril', unit: ' cm', digits: 1 },
  { v: 'vo2', label: 'VO₂máx', unit: '', digits: 1 },
  { v: 'pushups', label: 'Flexões de braço', unit: ' rep', digits: 0 },
  { v: 'situps', label: 'Abdominais', unit: ' rep', digits: 0 },
  { v: 'sitReach', label: 'Banco de Wells', unit: ' cm', digits: 1 },
]

export function metricInfo(k: MetricKey) {
  return METRICS.find((m) => m.v === k)!
}

export function metricValue(k: MetricKey, a: Assessment, s: Student): number | undefined {
  switch (k) {
    case 'weight':
      return a.anthro.weight
    case 'fat':
      return computeResults(a, s).comp?.fatPct
    case 'lean':
      return computeResults(a, s).leanMass
    case 'fatMass':
      return computeResults(a, s).fatMass
    case 'bmi':
      return computeResults(a, s).bmi
    case 'vo2':
      return computeResults(a, s).vo2
    case 'pushups':
      return a.fitness.pushups
    case 'situps':
      return a.fitness.situps
    case 'sitReach':
      return a.fitness.sitReach
    case 'cintura':
    case 'abdomen':
    case 'quadril':
      return a.anthro.circ[k]
  }
}

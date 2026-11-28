import { computeResults, isNum } from './calc'
import { planGoal } from './goal'
import { metricValue } from './metrics'
import type { Assessment, MetricKey, Student } from './types'

export type GoalStatus = 'atingida' | 'no-caminho' | 'atrasada' | 'sem-avanco'

export interface GoalView {
  id: string
  metric: MetricKey
  start: number
  startDate: string
  current: number
  target: number
  deadline?: string
  progress: number // 0 a 1
  status: GoalStatus
  /** manual: criada na página do aluno · avaliacao: vem da meta de composição corporal */
  source: 'manual' | 'avaliacao'
}

const DAY = 86_400_000
const ms = (iso: string) => Date.parse(iso + 'T00:00:00')

export function addDays(iso: string, days: number): string {
  return new Date(ms(iso) + days * DAY).toISOString().slice(0, 10)
}

/**
 * `now` decide se o prazo já passou. O ritmo esperado é medido até a data da última avaliação (`asOf`),
 * porque o progresso só muda quando há uma nova medida.
 */
export function goalStatus(g: { start: number; startDate: string; target: number; deadline?: string }, current: number, now: string, asOf: string): { progress: number; status: GoalStatus } {
  const span = g.target - g.start
  const reached = span === 0 ? true : span < 0 ? current <= g.target : current >= g.target
  const progress = reached ? 1 : span === 0 ? 1 : Math.min(1, Math.max(0, (current - g.start) / span))
  if (reached) return { progress, status: 'atingida' }
  if (g.deadline) {
    if (now > g.deadline) return { progress, status: 'atrasada' }
    const total = ms(g.deadline) - ms(g.startDate)
    const expected = total > 0 ? Math.min(1, Math.max(0, (ms(asOf < g.startDate ? g.startDate : asOf) - ms(g.startDate)) / total)) : 1
    // tolera 10 pontos percentuais de diferença
    return { progress, status: progress + 0.1 < expected ? 'atrasada' : 'no-caminho' }
  }
  return { progress, status: progress > 0 ? 'no-caminho' : 'sem-avanco' }
}

/** Metas do aluno com progresso calculado pela última medida. Inclui as metas de composição corporal definidas na avaliação. */
export function goalViews(s: Student, assessments: Assessment[], now: string): GoalView[] {
  const sorted = [...assessments].sort((a, b) => a.date.localeCompare(b.date))
  const latestOf = (m: MetricKey) => {
    for (let i = sorted.length - 1; i >= 0; i--) {
      const v = metricValue(m, sorted[i], s)
      if (isNum(v)) return v
    }
    return undefined
  }

  const asOf = sorted.length ? sorted[sorted.length - 1].date : now
  const out: GoalView[] = []
  for (const g of s.goals ?? []) {
    const current = latestOf(g.metric) ?? g.start
    out.push({ ...g, current, ...goalStatus(g, current, now, asOf), source: 'manual' })
  }

  // Meta de composição corporal da avaliação mais recente que tenha uma
  const ga = [...sorted].reverse().find((a) => a.goal && isNum(a.goal.value))
  if (ga) {
    const r = computeResults(ga, s)
    const plan = planGoal(ga, r, ga.goal)
    if (plan && plan.fatToLose > 0) {
      const deadline = isNum(ga.goal?.weeks) ? addDays(ga.date, Math.round(ga.goal.weeks * 7)) : undefined
      const derived: { metric: MetricKey; start?: number; target: number }[] = [
        { metric: 'weight', start: ga.anthro.weight, target: plan.targetWeight },
        { metric: 'fat', start: r.comp?.fatPct, target: plan.targetFatPct },
      ]
      for (const d of derived) {
        if (!isNum(d.start) || out.some((o) => o.metric === d.metric)) continue
        const current = latestOf(d.metric) ?? d.start
        const base = { start: d.start, startDate: ga.date, target: d.target, deadline }
        out.push({ id: `avaliacao-${d.metric}`, metric: d.metric, current, ...base, ...goalStatus(base, current, now, asOf), source: 'avaliacao' })
      }
    }
  }
  return out
}

/** Rótulos do status em linguagem para a aluna (relatório e PDF) */
export const CLIENT_STATUS: Record<GoalStatus, string> = {
  atingida: 'Atingida',
  'no-caminho': 'No caminho',
  atrasada: 'Precisa de atenção',
  'sem-avanco': 'Começando',
}

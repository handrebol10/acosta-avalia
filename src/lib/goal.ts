import { FAT_ZONES, ageAt, isNum, type Results } from './calc'
import type { Assessment, Goal, GoalLimits, Student } from './types'

/** Limites padrão dos avisos. Podem ser ajustados em Ajustes. */
export const DEFAULT_GOAL_LIMITS: GoalLimits = {
  maxWeeklyPct: 1, // perda máxima por semana, em % do peso
  maxTotalPct: 10, // perda total máxima por etapa, em % do peso
  minBmi: 18.5, // IMC mínimo aceitável para a meta
}

/** Cada kg de gordura corporal equivale a cerca de 7.700 kcal (estimativa). */
export const KCAL_PER_KG_FAT = 7700

export const PACE_OPTIONS = [
  { key: 'gradual', label: 'Gradual', pct: 0.5 },
  { key: 'moderado', label: 'Moderado', pct: 0.75 },
  { key: 'acelerado', label: 'Acelerado', pct: 1 },
] as const

export interface GoalPlan {
  targetWeight: number
  targetFatPct: number
  targetBmi?: number
  fatToLose: number // kg de gordura a perder (mantendo a massa magra)
  pctOfWeight: number // % do peso atual
  leanMass: number
  targetFatMass: number
}

export interface PaceScenario {
  key: string
  label: string
  pct: number
  weeks: number
  kcalPerDay: number
}

export type AlertTone = 'good' | 'warn' | 'bad'

export interface GoalAlert {
  tone: AlertTone
  title: string
  text: string
  suggestion?: string
}

const round1 = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

/** Calcula o que a meta significa em peso, gordura e massa magra. */
export function planGoal(a: Assessment, r: Results, goal: Goal | undefined): GoalPlan | null {
  const weight = a.anthro.weight
  const height = a.anthro.height
  if (!goal || !isNum(goal.value) || !isNum(weight) || !isNum(r.leanMass) || !r.comp) return null
  const lean = r.leanMass

  let targetWeight: number
  if (goal.mode === 'fat') {
    if (goal.value <= 0 || goal.value >= 70) return null
    targetWeight = lean / (1 - goal.value / 100)
  } else if (goal.mode === 'weight') {
    targetWeight = goal.value
  } else {
    if (!isNum(height)) return null
    targetWeight = goal.value * (height / 100) ** 2
  }
  if (!(targetWeight > lean)) return null // não sobra espaço para gordura: meta impossível mantendo a massa magra

  const targetFatMass = targetWeight - lean
  return {
    targetWeight,
    targetFatPct: (targetFatMass / targetWeight) * 100,
    targetBmi: isNum(height) ? targetWeight / (height / 100) ** 2 : undefined,
    fatToLose: weight - targetWeight,
    pctOfWeight: ((weight - targetWeight) / weight) * 100,
    leanMass: lean,
    targetFatMass,
  }
}

/** Prazo e déficit médio diário em cada ritmo de perda. */
export function paceScenarios(weight: number, fatToLose: number): PaceScenario[] {
  if (!(fatToLose > 0)) return []
  return PACE_OPTIONS.map((p) => {
    const kgPerWeek = (weight * p.pct) / 100
    return {
      key: p.key,
      label: p.label,
      pct: p.pct,
      weeks: Math.ceil(fatToLose / kgPerWeek),
      kcalPerDay: Math.round(((kgPerWeek * KCAL_PER_KG_FAT) / 7) / 5) * 5,
    }
  })
}

/** Meta saudável sugerida: sobe uma faixa da ACE, sem passar do limite de perda por etapa. */
export function suggestGoal(a: Assessment, s: Student, r: Results, limits: GoalLimits): Goal | null {
  const weight = a.anthro.weight
  if (!r.comp || !isNum(weight) || !isNum(r.leanMass)) return null
  const zones = FAT_ZONES[s.sex]
  const idx = zones.findIndex((z) => r.comp!.fatPct < z.max)
  if (idx < 3) return null // já está em "Em forma" ou melhor: a meta é opcional
  const byZone = zones[idx - 1].max - 1
  // % de gordura que corresponde a perder exatamente o máximo permitido por etapa
  const maxLossWeight = weight * (1 - limits.maxTotalPct / 100)
  const byLimit = maxLossWeight > r.leanMass ? (1 - r.leanMass / maxLossWeight) * 100 : byZone
  const fat = Math.max(byZone, Math.ceil(byLimit))
  if (fat >= r.comp.fatPct) return null
  return { mode: 'fat', value: fat, weeks: undefined }
}

/** Avalia se a meta (e o prazo, se houver) é saudável e realista. */
export function evaluateGoal(a: Assessment, s: Student, r: Results, goal: Goal | undefined, limits: GoalLimits): GoalAlert[] {
  const plan = planGoal(a, r, goal)
  const weight = a.anthro.weight
  if (!goal || !isNum(weight)) return []
  if (!plan) {
    return [
      {
        tone: 'bad',
        title: 'Meta inviável',
        text: 'Com essa meta, o peso ficaria igual ou abaixo da massa magra atual. Revise o valor digitado.',
      },
    ]
  }

  const alerts: GoalAlert[] = []
  const zones = FAT_ZONES[s.sex]
  const essential = zones[0].max
  const age = ageAt(s.birthDate, a.date)
  const w = weight

  if (r.parqAlert) {
    alerts.push({
      tone: 'bad',
      title: 'PAR-Q positivo',
      text: 'Peça liberação médica antes de definir metas de emagrecimento e aumentar a intensidade dos treinos.',
    })
  }
  if (age < 18) {
    alerts.push({
      tone: 'bad',
      title: 'Aluno menor de 18 anos',
      text: 'Metas de emagrecimento nessa idade pedem acompanhamento médico e dos responsáveis.',
    })
  } else if (age >= 60) {
    alerts.push({
      tone: 'warn',
      title: 'Pessoa idosa',
      text: 'Priorize preservar a massa magra e evite déficit calórico agressivo. Acompanhe de perto.',
    })
  }

  if (plan.fatToLose <= 0) {
    alerts.push({
      tone: 'warn',
      title: 'Sem perda de gordura',
      text: 'A meta é igual ou maior que o peso atual. Se o objetivo for ganho de massa, use outro planejamento.',
    })
    return alerts
  }

  if (plan.targetFatPct < essential) {
    alerts.push({
      tone: 'bad',
      title: 'Abaixo da gordura essencial',
      text: `Para ${s.sex === 'F' ? 'mulheres' : 'homens'}, a faixa essencial vai até ${essential}%. A meta resulta em ${round1(plan.targetFatPct)}% e não é recomendada para a saúde.`,
      suggestion: 'Defina uma meta acima dessa faixa e reavalie em 4 a 6 semanas.',
    })
  } else if (plan.targetFatPct < zones[1].max) {
    alerts.push({
      tone: 'warn',
      title: 'Faixa atleta',
      text: `A meta de ${round1(plan.targetFatPct)}% fica na faixa atleta (até ${zones[1].max}%). Exige acompanhamento próximo e dá pouca margem.`,
    })
  }

  if (isNum(plan.targetBmi) && plan.targetBmi < limits.minBmi) {
    alerts.push({
      tone: 'bad',
      title: 'IMC abaixo do saudável',
      text: `A meta resulta em IMC ${round1(plan.targetBmi)}, abaixo de ${limits.minBmi}.`,
    })
  }

  if (plan.pctOfWeight > limits.maxTotalPct) {
    const stepKg = round1((w * limits.maxTotalPct) / 100)
    alerts.push({
      tone: 'warn',
      title: 'Perda grande para uma etapa',
      text: `São ${round1(plan.fatToLose)} kg, ${round1(plan.pctOfWeight)}% do peso. O limite por etapa é ${limits.maxTotalPct}%.`,
      suggestion: `Divida em etapas: primeira etapa de cerca de ${stepKg} kg, com reavaliação a cada 4 a 6 semanas.`,
    })
  }

  if (isNum(goal.weeks) && goal.weeks > 0) {
    const kgPerWeek = plan.fatToLose / goal.weeks
    const pctPerWeek = (kgPerWeek / w) * 100
    if (pctPerWeek > limits.maxWeeklyPct) {
      const minWeeks = Math.ceil(plan.fatToLose / ((w * limits.maxWeeklyPct) / 100))
      const maxWeeks = Math.ceil(plan.fatToLose / ((w * 0.5) / 100))
      alerts.push({
        tone: pctPerWeek > limits.maxWeeklyPct * 1.5 ? 'bad' : 'warn',
        title: 'Ritmo acelerado',
        text: `Em ${goal.weeks} semanas seriam ${round1(pctPerWeek)}% do peso por semana, acima do limite de ${limits.maxWeeklyPct}%. Há risco de perder massa magra.`,
        suggestion: `Prazo sugerido: de ${minWeeks} a ${maxWeeks} semanas.`,
      })
    }
  }

  if (alerts.length === 0) {
    alerts.push({
      tone: 'good',
      title: 'Meta saudável',
      text: `Faixa adequada e ritmo dentro do limite de ${limits.maxWeeklyPct}% do peso por semana.`,
    })
  }
  const order: Record<AlertTone, number> = { bad: 0, warn: 1, good: 2 }
  return alerts.sort((x, y) => order[x.tone] - order[y.tone])
}

export function worstTone(alerts: GoalAlert[]): AlertTone {
  if (alerts.some((x) => x.tone === 'bad')) return 'bad'
  if (alerts.some((x) => x.tone === 'warn')) return 'warn'
  return 'good'
}

export const TONE_LABEL: Record<AlertTone, string> = { good: 'Saudável', warn: 'Atenção', bad: 'Não recomendada' }

/** Resumo da meta para o relatório da aluna. Não aparece quando a meta é "não recomendada". */
export function clientGoal(a: Assessment, s: Student, r: Results, limits: GoalLimits): { plan: GoalPlan; weeks?: number } | null {
  const plan = planGoal(a, r, a.goal)
  if (!plan || !(plan.fatToLose > 0)) return null
  if (worstTone(evaluateGoal(a, s, r, a.goal, limits)) === 'bad') return null
  return { plan, weeks: isNum(a.goal?.weeks) ? a.goal?.weeks : undefined }
}

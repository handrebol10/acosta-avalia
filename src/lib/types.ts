export type Sex = 'M' | 'F'

export type MetricKey = 'weight' | 'fat' | 'lean' | 'fatMass' | 'bmi' | 'cintura' | 'abdomen' | 'quadril' | 'vo2' | 'pushups' | 'situps' | 'sitReach'

/** Meta de uma medida do aluno, com valor de partida e prazo opcional */
export interface StudentGoal {
  id: string
  metric: MetricKey
  start: number
  startDate: string // yyyy-mm-dd
  target: number
  deadline?: string // yyyy-mm-dd
  createdAt: string
}

export interface Student {
  id: string
  name: string
  sex: Sex
  birthDate: string // yyyy-mm-dd
  email?: string
  phone?: string
  goal?: string
  notes?: string
  goals?: StudentGoal[]
  createdAt: string
}

export type CircKey =
  | 'pescoco'
  | 'ombro'
  | 'torax'
  | 'cintura'
  | 'abdomen'
  | 'quadril'
  | 'bracoD'
  | 'bracoE'
  | 'bracoContD'
  | 'bracoContE'
  | 'antebracoD'
  | 'antebracoE'
  | 'coxaD'
  | 'coxaE'
  | 'panturrilhaD'
  | 'panturrilhaE'

export type FoldKey =
  | 'triceps'
  | 'biceps'
  | 'subescapular'
  | 'peitoral'
  | 'axilarMedia'
  | 'suprailiaca'
  | 'abdominal'
  | 'coxa'
  | 'panturrilha'

export type ProtocolKey = 'jp3' | 'jp7' | 'guedes' | 'durnin' | 'faulkner'
export type BodyMethod = 'dobras' | 'navy' | 'bio'
export type DensityEquation = 'siri' | 'brozek'
export type PhotoView = 'front' | 'side' | 'back'
export type Vo2Test = 'none' | 'cooper' | 'rockport' | 'step' | 'direct'
export type FmsKey = 'squat' | 'hurdle' | 'lunge' | 'shoulder' | 'aslr' | 'pushup' | 'rotary'
export type ActivityLevel = 'sedentario' | 'leve' | 'moderado' | 'intenso'

export interface Assessment {
  id: string
  studentId: string
  date: string // yyyy-mm-dd
  anamnese: {
    parq: (boolean | null)[]
    objective?: string
    activityLevel?: ActivityLevel
    injuries?: string
    medications?: string
    diseases?: string
    smoker?: boolean
    sleepHours?: number
  }
  vitals: {
    restingHr?: number
    systolic?: number
    diastolic?: number
  }
  anthro: {
    weight?: number
    height?: number
    circ: Partial<Record<CircKey, number>>
  }
  body: {
    method: BodyMethod
    protocol: ProtocolKey
    equation: DensityEquation
    folds: Partial<Record<FoldKey, number>>
    bioFat?: number
  }
  posture: {
    photos: Partial<Record<PhotoView, string>> // photo keys in IndexedDB
    findings: string[]
    notes?: string
  }
  fitness: {
    pushups?: number
    situps?: number
    sitReach?: number
    gripD?: number
    gripE?: number
    vo2Test: Vo2Test
    cooperDistance?: number
    rockportTime?: number
    rockportHr?: number
    stepHr?: number
    vo2Direct?: number
  }
  fms: Partial<Record<FmsKey, number>>
  goal?: Goal
  notes?: string
  createdAt: string
  updatedAt: string
}

export type GoalMode = 'fat' | 'weight' | 'bmi'

/** Meta de composição corporal: % de gordura, peso (kg) ou IMC, com prazo opcional em semanas */
export interface Goal {
  mode: GoalMode
  value?: number
  weeks?: number
}

export interface GoalLimits {
  maxWeeklyPct: number
  maxTotalPct: number
  minBmi: number
}

export interface Settings {
  evaluatorName: string
  cref: string
  theme: 'system' | 'light' | 'dark'
  goalLimits: GoalLimits
}

export type Tone = 'good' | 'ok' | 'warn' | 'bad' | 'neutral'

export interface Classification {
  label: string
  tone: Tone
}

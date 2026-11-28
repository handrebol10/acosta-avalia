import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { today, uid } from '../lib/store'
import { fmt, fmtDate, isNum } from '../lib/calc'
import { METRICS, metricInfo, metricValue } from '../lib/metrics'
import { goalViews, type GoalStatus } from '../lib/studentGoals'
import type { Assessment, MetricKey, Student, StudentGoal } from '../lib/types'
import { Field, Modal, NumInput } from './ui'

const STATUS: Record<GoalStatus, { label: string; cls: string }> = {
  atingida: { label: 'Atingida', cls: 't-good' },
  'no-caminho': { label: 'No caminho', cls: 't-good' },
  atrasada: { label: 'Atrasada', cls: 't-warn' },
  'sem-avanco': { label: 'Sem avanço', cls: 't-neutral' },
}

/** Metas do aluno em qualquer medida, com progresso calculado a cada avaliação */
export function GoalsCard({ s, assessments, onChange }: { s: Student; assessments: Assessment[]; onChange: (goals: StudentGoal[]) => void }) {
  const [adding, setAdding] = useState(false)
  const views = goalViews(s, assessments, today())
  const done = views.filter((g) => g.status === 'atingida').length

  return (
    <section className="card">
      <div className="card-head wrap">
        <div>
          <h2>Metas</h2>
          <p className="sub">
            {views.length === 0 ? 'Nenhuma meta definida' : `${views.length - done} em andamento · ${done} ${done === 1 ? 'atingida' : 'atingidas'}`}
          </p>
        </div>
        <button className="btn primary" onClick={() => setAdding(true)}>
          <Plus size={17} aria-hidden="true" /> Nova meta
        </button>
      </div>

      {views.length === 0 ? (
        <div className="empty">
          <p>Defina uma meta para acompanhar o progresso do aluno e ver a linha da meta no gráfico de evolução.</p>
        </div>
      ) : (
        <div className="grid g2">
          {views.map((g) => {
            const m = metricInfo(g.metric)
            const f = (v: number) => `${fmt(v, m.digits)}${m.unit}`
            const st = STATUS[g.status]
            return (
              <div key={g.id} className={`goal-item ${g.status === 'atingida' ? 'done' : ''}`}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <strong>{m.label}</strong>
                  <div className="row" style={{ gap: 6 }}>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                    {g.source === 'manual' && (
                      <button
                        className="btn sm ghost danger"
                        aria-label={`Excluir meta de ${m.label}`}
                        onClick={() => confirm(`Excluir a meta de ${m.label}?`) && onChange((s.goals ?? []).filter((x) => x.id !== g.id))}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
                <p className="small muted">
                  {f(g.start)} → <strong style={{ color: 'var(--ink)' }}>{f(g.current)}</strong> → meta {f(g.target)}
                  {g.deadline ? ` · até ${fmtDate(g.deadline)}` : ''}
                </p>
                <div className="goal-prog" role="progressbar" aria-valuenow={Math.round(g.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso da meta de ${m.label}`}>
                  <div className="goal-prog-track">
                    <span className={g.status === 'atrasada' ? 'late' : ''} style={{ width: `${g.progress * 100}%` }} />
                  </div>
                  <b>{Math.round(g.progress * 100)}%</b>
                </div>
                {g.source === 'avaliacao' && <p className="small faint">Vem da meta de composição corporal da avaliação.</p>}
              </div>
            )
          })}
        </div>
      )}

      {adding && (
        <NewGoal
          s={s}
          assessments={assessments}
          onClose={() => setAdding(false)}
          onSave={(g) => {
            onChange([...(s.goals ?? []), g])
            setAdding(false)
          }}
        />
      )}
    </section>
  )
}

function NewGoal({ s, assessments, onClose, onSave }: { s: Student; assessments: Assessment[]; onClose: () => void; onSave: (g: StudentGoal) => void }) {
  const [metric, setMetric] = useState<MetricKey>('weight')
  const [target, setTarget] = useState<number | undefined>()
  const [startManual, setStartManual] = useState<number | undefined>()
  const [deadline, setDeadline] = useState('')

  const sorted = [...assessments].sort((a, b) => a.date.localeCompare(b.date))
  const last = [...sorted].reverse().find((a) => isNum(metricValue(metric, a, s)))
  const measured = last ? metricValue(metric, last, s) : undefined
  const start = isNum(measured) ? measured : startManual
  const startDate = last ? last.date : today()
  const m = metricInfo(metric)

  const errors = {
    start: !isNum(start) ? 'Informe o valor atual desta medida.' : '',
    target: !isNum(target) ? 'Informe o valor desejado.' : isNum(start) && target === start ? 'A meta deve ser diferente do valor atual.' : '',
    deadline: deadline && deadline <= today() ? 'O prazo deve ser uma data futura.' : '',
  }
  const valid = !errors.start && !errors.target && !errors.deadline
  const unit = m.unit.trim() || undefined

  return (
    <Modal title="Nova meta" onClose={onClose}>
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid || !isNum(start) || !isNum(target)) return
          onSave({ id: uid(), metric, start, startDate, target, deadline: deadline || undefined, createdAt: new Date().toISOString() })
        }}
      >
        <Field label="Medida">
          <select className="select" value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)}>
            {METRICS.map((x) => (
              <option key={x.v} value={x.v}>
                {x.label}
              </option>
            ))}
          </select>
        </Field>
        {isNum(measured) ? (
          <p className="small muted">
            Valor atual: <strong style={{ color: 'var(--ink)' }}>{fmt(measured, m.digits)}{m.unit}</strong> (avaliação de {fmtDate(startDate)}).
          </p>
        ) : (
          <Field label="Valor atual" hint="Ainda não há medida registrada para essa medida nas avaliações." error={errors.start && startManual !== undefined ? errors.start : ''}>
            <NumInput value={startManual} unit={unit} range={[0, 1000]} onChange={setStartManual} />
          </Field>
        )}
        <div className="grid g2">
          <Field label="Valor desejado" required error={target !== undefined ? errors.target : ''}>
            <NumInput value={target} unit={unit} range={[0, 1000]} onChange={setTarget} />
          </Field>
          <Field label="Prazo (opcional)" error={errors.deadline}>
            <input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn primary" disabled={!valid}>
            Salvar meta
          </button>
        </div>
      </form>
    </Modal>
  )
}

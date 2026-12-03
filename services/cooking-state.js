// 进度以“餐桌位置＋公开快照步骤键”定位，同名步骤不会串到另一道菜。
export const stepId = step => JSON.stringify([step.itemKey, step.stepKey])
export const stepSignature = steps => JSON.stringify(steps.map(stepId).sort())
export const cookingFingerprint = table => JSON.stringify([table.id, table.snapshot.items.map(i => [i.key, i.revision.id, i.targetServings, i.revision.content.steps])])
export function cookingCounts(table, steps) {
  const checked = new Set(steps.map(stepId))
  let dishes = 0, total = 0, completed = 0
  table.snapshot.items.forEach(item => {
    const source = item.revision.content.steps
    const count = source.filter(s => checked.has(stepId({ itemKey: item.key, stepKey: s.stepKey }))).length
    total += source.length; completed += count
    if (source.length > 0 && count === source.length) dishes++
  })
  return { dishes, total, completed, dishTotal: table.snapshot.items.length }
}

// 草稿只在当前页面内存存在。同步发现他端修改时保留输入并要求显式处理，不能悄悄覆盖。
export function reconcileDraft(previous, scope, serverValue, signature) {
  const server = signature(serverValue)
  if (previous === null || previous.scope !== scope)
    return { scope, base: server, value: JSON.parse(JSON.stringify(serverValue)), conflict: false }
  const local = signature(previous.value)
  if (local === server || local === previous.base)
    return { scope, base: server, value: JSON.parse(JSON.stringify(serverValue)), conflict: false }
  return { ...previous, conflict: server !== previous.base }
}

// 单设备计时使用截止时间，不以 setInterval 次数累加，切后台后仍可正确校准。
export function timerRemaining(timer, now) {
  if (timer.status === 'running') return Math.max(0, Math.min(timer.durationMs, timer.deadline - now))
  return timer.remainingMs
}
export function timerStatus(timer, now) {
  return timer.status === 'running' && timerRemaining(timer, now) === 0 ? 'finished' : timer.status
}
export function newTimer(scope, seconds) {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400) throw new Error('计时时长须为1秒至24小时')
  return { formatVersion: 1, scope, durationMs: seconds * 1000, remainingMs: seconds * 1000, deadline: null, status: 'idle' }
}
export function validTimer(timer, scope) {
  return timer !== null && typeof timer === 'object' && timer.formatVersion === 1 && timer.scope === scope
    && Number.isInteger(timer.durationMs) && timer.durationMs >= 1000 && timer.durationMs <= 86400000
    && Number.isFinite(timer.remainingMs) && timer.remainingMs >= 0 && timer.remainingMs <= timer.durationMs
    && ['idle', 'running', 'paused'].includes(timer.status)
    && (timer.status === 'running' ? Number.isFinite(timer.deadline) : timer.deadline === null)
}
export function changeTimer(timer, action, now) {
  if (action === 'reset') return { ...timer, remainingMs: timer.durationMs, deadline: null, status: 'idle' }
  if (action === 'pause' && timerStatus(timer, now) === 'running')
    return { ...timer, remainingMs: timerRemaining(timer, now), deadline: null, status: 'paused' }
  if (action === 'start' && ['idle', 'paused'].includes(timer.status) && timer.remainingMs > 0)
    return { ...timer, status: 'running', deadline: now + timer.remainingMs }
  throw new Error('计时状态已变化，请先重置')
}
export function clock(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}

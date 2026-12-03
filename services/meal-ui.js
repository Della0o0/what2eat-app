import config from '@/config'
export const scenes = { family: '家常便饭', party: '聚餐', lunchbox: '带饭' }
export const statuses = { generated: '已搭配', purchasing: '采购中', cooking: '制作中', completed: '已完成', abandoned: '已换新桌' }
export function uuid() { return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.floor(Math.random() * 16); return (c === 'x' ? r : (r & 3) | 8).toString(16) }) }
export function cover(path) { return typeof path === 'string' && path.startsWith('/profile/') ? config.baseUrl + path : '' }
export function toast(message) { uni.showToast({ title: message, icon: 'none', duration: 2500 }) }
export const confirm = (title, content) => new Promise(resolve => uni.showModal({ title, content, success: r => resolve(r.confirm), fail: () => resolve(false) }))
export function command(store, action, extra = {}, target) {
  const home = store.state.meals.home
  const value = { operationId: uuid(), action, homeVersion: home.version, ...extra }
  const table = target === undefined ? home.current : target
  if (table && action !== 'undislike') { value.tableId = table.id; value.tableVersion = table.version }
  return value
}
export async function execute(store, action, extra = {}, target) {
  if (store.state.meals.pending) { toast('请先确认上次操作结果'); return null }
  const table = target === undefined ? store.state.meals.home.current : target
  if (table && ['generate', 'save_preferences', 'replace', 'remove', 'add'].includes(action) && ['purchasing', 'cooking'].includes(table.status)) {
    if (!await confirm('重新搭配当前桌？', '这会清除当前桌的采购或制作进度，重新搭配。取消将保留原桌。')) return null
    extra = { ...extra, confirmReset: true }
  }
  try { return await store.dispatch('ExecuteMeal', command(store, action, extra, target)) }
  catch (error) { toast(error.message); if (error.code === 409) await store.dispatch('SyncMeals'); return null }
}

// 聚合只存在内存。身份切换时立即清空；未知结果保留同一操作UUID，禁止重复生成餐桌。
export function createMealModule(api) {
  let generation = 0
  let syncing = null
  let writing = null
  const initial = () => ({ status: 'idle', home: null, message: '', busy: false, pending: null, owner: '', draft: null })
  const bounded = work => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { const e = new Error('请求等待超时，请重试本次操作'); e.code = 503; reject(e) }, 14000)
    Promise.resolve().then(work).then(v => { clearTimeout(timer); resolve(v) }, e => { clearTimeout(timer); reject(e) })
  })
  const validHome = h => h && Number.isInteger(h.version) && h.version >= 0 && Array.isArray(h.dislikes) && Object.prototype.hasOwnProperty.call(h, 'preference') && Object.prototype.hasOwnProperty.call(h, 'current')
  const ready = root => root.user.status === 'ready' && typeof root.user.token === 'string' && root.user.token.length > 0
  const stale = () => Object.assign(new Error('身份已改变，请等待重新同步'), { code: 401 })
  return {
    state: initial(),
    mutations: {
      MEAL_DRAFT(state, value) { state.draft = value === null ? null : JSON.parse(JSON.stringify(value)) },
      RESET_MEALS(state) { Object.assign(state, initial()) },
      MEAL_SYNC(state, owner) { state.owner = owner; state.status = 'loading'; state.message = '' },
      MEAL_HOME(state, home) { state.home = home; state.status = 'ready'; state.message = '' },
      MEAL_ERROR(state, message) { state.status = 'error'; state.message = message },
      MEAL_BUSY(state, value) { state.busy = value },
      MEAL_PENDING(state, payload) { state.pending = payload },
      MEAL_MESSAGE(state, message) { state.message = message }
    },
    actions: {
      ResetMeals({ commit }) { generation++; syncing = null; writing = null; commit('RESET_MEALS') },
      SyncMeals({ rootState, commit }) {
        if (!ready(rootState)) return Promise.resolve(false)
        if (writing) return writing.then(() => true, () => false)
        if (syncing) return syncing
        const ticket = generation, owner = rootState.user.token
        commit('MEAL_SYNC', owner)
        const job = bounded(api.home).then(response => {
          if (ticket !== generation || owner !== rootState.user.token || !ready(rootState)) return false
          if (!validHome(response.data)) throw new Error('餐桌同步响应不完整，请重试')
          commit('MEAL_HOME', response.data); return true
        }).catch(error => {
          if (ticket === generation && owner === rootState.user.token) commit('MEAL_ERROR', error.message)
          return false
        }).finally(() => { if (syncing === job) syncing = null })
        syncing = job; return job
      },
      ExecuteMeal({ rootState, state, commit }, payload) {
        if (writing) return writing
        if (!ready(rootState) || state.owner !== rootState.user.token) return Promise.reject(stale())
        if (state.pending && payload) return Promise.reject(new Error('上次操作结果尚未确认，请先重试该操作'))
        if (!state.pending && (state.status !== 'ready' || !state.home)) return Promise.reject(new Error('请先成功同步餐桌'))
        if (!state.pending && !payload) return Promise.reject(new Error('没有待重试操作'))
        const command = state.pending ? state.pending : JSON.parse(JSON.stringify(payload))
        // 新命令使更早启动的同步失效，防止旧读取覆盖已提交的新版本。
        const ticket = ++generation, owner = rootState.user.token
        syncing = null
        commit('MEAL_PENDING', command); commit('MEAL_BUSY', true); commit('MEAL_MESSAGE', '')
        const job = bounded(() => api.command(command)).then(response => {
          if (ticket !== generation || owner !== rootState.user.token || !ready(rootState)) throw stale()
          if (!response.data || !validHome(response.data.home)) { const e = new Error('操作响应不完整，请重试确认结果'); e.code = 502; throw e }
          commit('MEAL_HOME', response.data.home); commit('MEAL_PENDING', null);
          if (['generate', 'save_preferences'].includes(command.action)) commit('MEAL_DRAFT', null)
          return response.data
        }).catch(error => {
          if (ticket === generation && owner === rootState.user.token) {
            commit('MEAL_MESSAGE', error.message)
            // 明确业务拒绝没有提交；网络/服务异常结果未知，保留原始请求用于幂等重试。
            if (typeof error.code === 'number' && error.code < 500) commit('MEAL_PENDING', null)
          }
          throw error
        }).finally(() => {
          if (ticket === generation && owner === rootState.user.token) commit('MEAL_BUSY', false)
          if (writing === job) writing = null
        })
        writing = job; return job
      }
    }
  }
}

import mealPage from '@/services/meal-page'
import { mealTable } from '@/api/meals'
import { execute, toast } from '@/services/meal-ui'
import { cookingCounts, cookingFingerprint } from './cooking-state'

// C05 三个独立页面共用同一个受身份、餐桌版本保护的上下文。
export default {
  mixins: [mealPage],
  data() { return { targetId: '', saved: null, loading: false, error: '', invalidTarget: false, ticket: 0, active: false } },
  computed: {
    table() {
      // 同身份重新同步期间保留已确认快照与未保存输入；仍由 editable 禁止写入。
      // 身份不同、尚未有首次同步结果时不展示上一身份的数据。
      if (this.user.status !== 'ready' || this.meal.owner !== this.user.token || this.meal.home === null || this.invalidTarget) return null
      if (!this.targetId) return this.meal.home.current
      if (this.meal.home.current && this.meal.home.current.id === this.targetId) return this.meal.home.current
      return this.saved
    },
    readonly() { return this.table !== null && (!this.meal.home.current || this.table.id !== this.meal.home.current.id || ['completed', 'abandoned'].includes(this.table.status)) },
    cooking() { return this.table === null ? null : this.table.cooking },
    scope() { return this.table === null ? '' : this.user.identity.publicNo + ':' + cookingFingerprint(this.table) },
    counts() { return this.table === null || this.cooking === null ? null : cookingCounts(this.table, this.cooking.completedSteps) },
    editable() { return !this.blocked && !this.readonly && this.cooking !== null && this.table.status === 'cooking' }
  },
  watch: {
    ready(value) { if (value && this.targetId && !this.invalidTarget) this.load() },
    'meal.home.version'() { if (this.ready && this.readonly && this.targetId) this.load() }
  },
  onLoad(query) {
    if (query.tableId) {
      if (!/^[1-9][0-9]{0,18}$/.test(query.tableId)) { this.invalidTarget = true; this.error = '餐桌ID格式错误'; return }
      this.targetId = query.tableId
      if (this.ready) this.load()
    }
  },
  onShow() { this.active = true; if (this.ready) this.sync() },
  onHide() { this.active = false },
  onUnload() { this.ticket++ },
  methods: {
    resetView() {
      this.ticket++; this.saved = null; this.loading = false; this.error = ''
      if (typeof this.clearCookingView === 'function') this.clearCookingView()
    },
    async load() {
      if (!this.targetId || this.invalidTarget) return
      const ticket = ++this.ticket, token = this.user.token
      this.loading = true; this.error = ''
      try { const r = await mealTable(this.targetId); if (ticket === this.ticket && token === this.user.token) this.saved = r.data }
      catch (e) { if (ticket === this.ticket && token === this.user.token) this.error = e.message }
      finally { if (ticket === this.ticket) this.loading = false }
    },
    async startCooking() { if (!this.blocked && !this.readonly) await execute(this.$store, 'cooking_open', {}, this.table) },
    cookingUrl(page) { return '/pages/meals/' + page + '?tableId=' + encodeURIComponent(this.table.id) },
    async saveCooking(action, fields) {
      if (!this.editable) return null
      const scope = this.scope
      const result = await execute(this.$store, action, fields, this.table)
      if (result && scope === this.scope) toast('已保存')
      return result
    }
  }
}

import { mealOptions } from '@/api/meals'
import { initialPreference, tasteChoices, sceneLabels, effortLabels, resolvePolicy, clonePreference } from './meal-preference'
export default {
  data() { return { options: null, loading: false, error: '', ticket: 0, form: { templateId: '', policyId: '', dietaryIds: [], ingredientIds: [], _people: null, _scene: '', _taste: '', _effort: '' }, sceneLabels, effortLabels } },
  computed: {
    template() { return this.options ? this.options.templates.find(t => t.id === this.form.templateId) : null },
    policy() { return this.options ? this.options.policies.find(p => p.id === this.form.policyId) : null },
    tastes() { return this.options ? tasteChoices(this.options) : [] },
    tasteName() { if (!this.form._taste) return '请选择口味'; const item = this.tastes.find(t => t.id === this.form._taste); return item ? item.name : '原口味已失效' },
    selectionValid() { return !!this.template && !!this.policy && this.form.dietaryIds.every(id => this.options.dietary.some(d => d.id === id)) && this.form.ingredientIds.every(id => this.options.ingredients.some(i => i.id === id)) },
    exclusionNames() { if (!this.options) return []; return this.form.dietaryIds.map(id => this.optionName(this.options.dietary, id)).concat(this.form.ingredientIds.map(id => this.optionName(this.options.ingredients, id))) }
  },
  watch: { ready(value) { if (value && this.options === null && !this.loading) this.loadOptions() } },
  onUnload() { this.ticket++ },
  methods: {
    optionName(items, id) { const option = items.find(o => o.id === id); return option ? option.name : '已失效项 #' + id },
    async loadOptions() {
      const token = this.user.token, ticket = ++this.ticket; this.loading = true; this.error = ''
      try { const response = await mealOptions(); if (token !== this.user.token || ticket !== this.ticket || !this.ready) return
        const data = response.data
        if (!data || !['templates', 'policies', 'dietary', 'ingredients', 'notices', 'tastes'].every(key => Array.isArray(data[key])) || data.policies.some(p => typeof p.taste !== 'string' || typeof p.effort !== 'string')) throw new Error('搭配配置接口不完整，请重启更新后的后端再重试')
        this.options = data
        this.form = this.meal.draft !== null ? { ...clonePreference(this.meal.draft), _people: this.meal.draft._people, _scene: this.meal.draft._scene, _taste: this.meal.draft._taste, _effort: this.meal.draft._effort } : initialPreference(this.options, this.meal.home.preference)
      } catch (e) { if (ticket === this.ticket) this.error = e.message } finally { if (ticket === this.ticket) this.loading = false }
    },
    resetView() { this.ticket++; this.options = null; this.loading = false; this.error = ''; this.form = { templateId: '', policyId: '', dietaryIds: [], ingredientIds: [], _people: null, _scene: '', _taste: '', _effort: '' }; if (typeof this.clearLocal === 'function') this.clearLocal() },
    tasteEnabled(id) { return this.options.policies.some(p => p.taste === id) },
    selectTaste(id) { if (this.tasteEnabled(id)) { this.form._taste = id; resolvePolicy(this.options, this.form); this.changed() } },
    changed() { /* 页面分别决定草稿作用域；设置页取消不影响首页。 */ }
  }
}

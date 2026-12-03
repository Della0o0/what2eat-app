<template>
  <view class="prototype-page settings-page">
    <view class="prototype-header"><text class="back" @click="back">‹</text><text>{{ searchOpen ? '选择忌口食材' : '搭配设置' }}</text></view>
    <meal-sync />
    <view v-if="loading" class="feedback">正在读取可用配置…</view>
    <view v-else-if="error" class="feedback error">{{ error }}<button class="action" @click="loadOptions">重试读取</button></view>
    <template v-else-if="ready && options">
      <template v-if="searchOpen">
        <text class="search-intro muted">输入名称，选择标准食材后生效</text><view class="search-field"><input v-model="query" class="field" maxlength="80" placeholder="搜索标准食材" /><text @click="query = ''">×</text></view>
        <text class="label">匹配结果</text><view class="search-results"><button v-for="item in matchedIngredients" :key="item.id" class="chip" :disabled="blocked" @click="addIngredient(item.id)">{{ item.name }}</button></view>
        <text v-if="!query.trim()" class="muted">请输入食材名称，不会将任意文字保存为忌口。</text><text v-else-if="!matchedIngredients.length" class="muted">未匹配到标准食材，请换个名称再试。未选择的文字不会生效。</text><text v-else class="muted">选择后添加标准食材，返回搭配设置。最多展示30项，请输入更完整的名称缩小范围。</text>
        <view class="footer"><button class="action" @click="searchOpen = false; query = ''">取消返回</button></view>
      </template>
      <template v-else>
        <view class="setting-section scene-section"><text class="label">什么场景</text><view class="grid"><button v-for="item in sceneItems" :key="item.id" class="chip" :class="{selected: form._scene === item.id}" :disabled="blocked || !sceneEnabled(item.id)" @click="selectScene(item.id)">{{ item.name }}</button></view><text class="muted section-help">{{ template ? sceneHelp[template.scene] : '请先在首页选择可用人数，暂无模板时需等待开放' }}</text></view>
        <view class="setting-section"><text class="label">想吃啥风格</text><view class="grid"><button v-for="item in tastes" :key="item.id" class="chip" :class="{selected: form._taste === item.id}" :disabled="blocked || !tasteEnabled(item.id)" @click="selectTaste(item.id)">{{ item.name }}</button></view></view>
        <view class="setting-section effort-section"><text class="label">做饭投入</text><view class="grid"><button v-for="item in effortItems" :key="item.id" class="chip" :class="{selected: form._effort === item.id}" :disabled="blocked || !effortEnabled(item.id)" @click="selectEffort(item.id)">{{ item.name }}</button></view><text class="muted section-help">{{ policy ? effortHelp[policy.effort] : '请选择已开放的口味与投入组合' }}</text></view>
        <view class="dietary-section"><view class="dietary-heading"><text class="label">忌口</text><text class="muted" @click="clearDietary">清空</text></view><view class="grid dietary-grid"><button v-for="item in options.dietary" :key="item.id" class="chip" :class="{selected: form.dietaryIds.includes(item.id)}" :disabled="blocked" @click="toggleDietary(item.id)">{{ item.name }}</button><button v-for="id in form.ingredientIds" :key="id" class="chip selected" :disabled="blocked" @click="removeIngredient(id)">{{ optionName(options.ingredients,id) }} ×</button><button v-for="id in invalidDietary" :key="id" class="chip" :disabled="blocked" @click="toggleDietary(id)">失效项 #{{ id }} ×</button></view><text v-if="!options.dietary.length" class="muted">暂无预设忌口，可选择标准食材。</text><view class="field ingredient-entry" @click="openSearch">搜索并选择标准食材</view></view>
        <text v-if="!selectionValid" class="feedback error">所选人数场景、口味投入或忌口已失效或尚未开放，请重新选择。</text><text v-for="notice in options.notices" :key="notice" class="feedback error">{{ notice }}</text>
        <text v-if="willRebuild" class="feedback">保存会重新搭配当前桌；未能生成时保留原桌与旧偏好。</text>
        <view class="footer actions"><button class="action" :disabled="meal.busy || meal.pending !== null" @click="cancel">取消</button><button class="action primary save" :disabled="blocked || !selectionValid" :loading="meal.busy" @click="save">{{ meal.busy ? '保存中…' : '保存设置' }}</button></view>
      </template>
    </template>
  </view>
</template>
<script>
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
import preferencePage from '@/services/meal-preference-page'
import { clonePreference, resolvePolicy, resolveTemplate } from '@/services/meal-preference'
import { execute, confirm } from '@/services/meal-ui'
export default {
  components: { MealSync }, mixins: [mealPage, preferencePage],
  data() { return { dirty: false, searchOpen: false, query: '', sceneItems: [{id:'family',name:'家庭餐食'},{id:'party',name:'聚会聚餐'},{id:'lunchbox',name:'带饭便当'}], effortItems: [{id:'easy',name:'省点事'},{id:'normal',name:'正常做'},{id:'serious',name:'认真做'}], sceneHelp: {family:'日常均衡搭配，按人数配置菜品数量',party:'聚会聚餐，按已开放的人数模板搭配',lunchbox:'带饭便当，按已开放的人数模板搭配'}, effortHelp: {easy:'省时省力，具体难度和耗时以本次配置为准',normal:'兼顾味道与省事，按当前约束搭配',serious:'愿意多花心思，按当前约束搭配'} } },
  computed: {
    invalidDietary() { return this.options ? this.form.dietaryIds.filter(id => !this.options.dietary.some(o => o.id === id)) : [] },
    matchedIngredients() { return this.options && this.query.trim() ? this.options.ingredients.filter(o => o.name.includes(this.query.trim())).slice(0,30) : [] },
    willRebuild() { return this.ready && this.meal.home.current !== null && !['completed','abandoned'].includes(this.meal.home.current.status) }
  },
  onLoad() { if (this.ready) this.loadOptions() },
  onBackPress(event) { if (event.from === 'navigateBack') return false; if (this.searchOpen) { this.searchOpen = false; return true } if (this.dirty || this.meal.busy || this.meal.pending) { this.cancel(); return true } return false },
  methods: {
    clearLocal() { this.dirty = false; this.searchOpen = false; this.query = '' },
    changed() { this.dirty = true },
    sceneEnabled(scene) { return this.options.templates.some(t => t.scene === scene) },
    selectScene(scene) { if (this.sceneEnabled(scene)) { this.form._scene = scene; resolveTemplate(this.options, this.form); this.changed() } },
    effortEnabled(effort) { return this.options.policies.some(p => p.effort === effort) },
    selectEffort(effort) { if (this.effortEnabled(effort)) { this.form._effort = effort; resolvePolicy(this.options, this.form); this.changed() } },
    clearDietary() { if (this.blocked) return; this.form.dietaryIds = []; this.form.ingredientIds = []; this.changed() },
    toggleDietary(id) { if (this.blocked) return; const rows = this.form.dietaryIds; this.form.dietaryIds = rows.includes(id) ? rows.filter(i => i !== id) : rows.concat(id); this.changed() },
    removeIngredient(id) { this.form.ingredientIds = this.form.ingredientIds.filter(i => i !== id); this.changed() },
    openSearch() { if (!this.blocked) { this.searchOpen = true; this.query = '' } },
    addIngredient(id) { if (!this.form.ingredientIds.includes(id)) this.form.ingredientIds.push(id); this.changed(); this.searchOpen = false; this.query = '' },
    back() { if (this.searchOpen) { this.searchOpen = false; this.query = '' } else this.cancel() },
    async save() { if (this.blocked || !this.selectionValid) return; if (this.willRebuild && !await confirm('按新偏好重新搭配？','当前桌会重新选菜，锁定不再保留。没有完整搭配时保留原桌与旧偏好。')) return; const result = await execute(this.$store,'save_preferences',{preference:clonePreference(this.form)}); if (result) { this.dirty = false; uni.navigateBack() } },
    async cancel() { if (this.meal.busy || this.meal.pending) return; if (!this.dirty || await confirm('放弃本页修改？','未保存的设置将不生效，首页原选择会保留。')) uni.navigateBack() }
  }
}
</script>
<style lang="scss" scoped>
@import './preference.scss';
.settings-page { padding-top: var(--status-bar-height); padding-bottom: 100px; }.setting-section { margin-top: 24px; }.scene-section { margin-top: 12px; }.section-help { margin-top: 7px; }.effort-section { margin-top: 24px; }.dietary-section { margin-top: 24px; }.dietary-heading { display: flex; align-items: center; justify-content: space-between; }.dietary-heading .label { margin-bottom: 8px; }.dietary-heading .muted { padding: 4px 10px; }.dietary-grid { grid-template-columns: repeat(4,minmax(0,1fr)); gap: 6px 10px; }.dietary-grid .chip { height: 30px; line-height: 28px; padding: 0 2px; }.ingredient-entry { margin-top: 12px; line-height: 36px; }.footer { position: fixed; z-index: 10; bottom: 0; left: 0; right: 0; background: white; padding: 10px 20px; padding-bottom: calc(10px + env(safe-area-inset-bottom)); border-top: 1px solid #e6e6e6; }.footer .save { flex: 2.2; }.footer>.action:only-child { width: 100%; }.search-intro { font-size: 14px; margin-top: 22px; }.search-field { display: flex; position: relative; margin: 22px 0; }.search-field .field { flex: 1; height: 48px; padding-right: 48px; }.search-field>text { position: absolute; right: 16px; top: 8px; font-size: 24px; }.search-results { display: grid; gap: 10px; margin-bottom: 12px; }
/* #ifdef H5 */
@import './preference-h5.scss';
/* #endif */
</style>

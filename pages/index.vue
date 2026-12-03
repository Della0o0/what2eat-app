<template>
  <view class="prototype-page home-page">
    <view class="prototype-header">What2Eat</view>
    <text v-if="user.status === 'ready'" class="public-no muted">饭友 {{ user.identity.publicNo }}</text>
    <text class="home-title">这顿吃什么？</text><text class="home-intro muted">选好人数，搭配一桌饭菜</text>
    <identity-panel v-if="user.status !== 'ready' || user.welcomeVisible" :active="active" />
    <meal-sync />
    <template v-if="ready">
      <view v-if="meal.home.current" class="current-table" @click="go('/pages/meals/table')">
        <view><text>当前餐桌 · {{ meal.home.current.snapshot.template.body.people }}人{{ sceneLabels[meal.home.current.snapshot.template.body.scene] }}</text><text class="muted">{{ meal.home.current.snapshot.items.length }}道菜 · {{ statuses[meal.home.current.status] }}</text></view><text class="chevron">›</text>
      </view>
      <view v-else class="no-table muted">当前没有进行中的餐桌</view>
      <view v-if="loading" class="feedback">正在读取搭配配置…</view>
      <view v-else-if="error" class="feedback error">{{ error }}<button class="action" @click="loadOptions">重试读取</button></view>
      <template v-else-if="options">
        <text class="label">几个人吃</text>
        <view class="grid people-row"><button v-for="n in firstPeople" :key="n" class="chip" :class="{ selected: form._people === n }" :disabled="blocked || !peopleEnabled(n)" @click="selectPeople(n)">{{ n }}人</button><button class="chip" :disabled="blocked" @click="more = true">{{ form._people > 5 ? form._people + '人' : '更多' }}</button></view>
        <text class="label taste-label">想吃啥风格</text>
        <view class="grid"><button v-for="taste in tastes" :key="taste.id" class="chip" :class="{ selected: form._taste === taste.id }" :disabled="blocked || !tasteEnabled(taste.id)" @click="selectTaste(taste.id)">{{ taste.name }}</button></view>
        <view class="settings-link" @click="openSettings"><view class="settings-heading"><text>搭配设置</text><text class="chevron">›</text></view><text class="settings-summary">{{ form._scene ? sceneLabels[form._scene] : '请选择场景' }} · {{ tasteName }} · {{ form._effort ? effortLabels[form._effort] : '请选择投入' }}</text><text class="muted exclusions">忌口：{{ exclusionNames.length ? exclusionNames.join('、') : '无' }}</text></view>
        <view class="generation"><text class="muted counts">{{ template ? template.summary : '暂无可用人数场景，请调整搭配设置' }}</text><view class="actions"><button class="action primary" :disabled="blocked || !selectionValid" :loading="meal.busy" @click="generate">{{ meal.home.current ? '再整一桌' : '生成一桌' }}</button><button v-if="meal.home.current" class="action" :disabled="blocked" @click="go('/pages/meals/table')">继续当前餐桌</button></view></view>
        <view v-if="!selectionValid" class="feedback">所选组合尚未开放或已失效，请到搭配设置选择可用配置。</view>
        <text v-for="notice in options.notices" :key="notice" class="feedback error">{{ notice }}</text>
      </template>
    </template>
    <view v-if="more && options" class="overlay" @click="more = false"><view class="sheet" @click.stop><view class="sheet-header"><text>选择人数</text><button class="chip" @click="more = false">关闭</button></view><view class="grid people-grid"><button v-for="n in allPeople" :key="n" class="chip" :class="{ selected: form._people === n }" :disabled="blocked || !peopleEnabled(n)" @click="selectPeople(n); more = false">{{ n }}人</button></view><text class="muted people-notice">{{ availablePeopleText }}</text><text class="muted">其他人数暂无可用配餐</text></view></view>
  </view>
</template>
<script>
import IdentityPanel from '@/components/identity-panel/identity-panel.vue'
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
import preferencePage from '@/services/meal-preference-page'
import { clonePreference, resolveTemplate } from '@/services/meal-preference'
import { execute, statuses, confirm } from '@/services/meal-ui'
export default {
  components: { IdentityPanel, MealSync }, mixins: [mealPage, preferencePage],
  data() { return { active: false, more: false, firstPeople: [1, 2, 3, 4, 5], statuses } },
  computed: {
    allPeople() { const values = Array.from({ length: 13 }, (_, i) => i + 1); this.options.templates.forEach(t => { if (!values.includes(t.people)) values.push(t.people) }); return values.sort((a, b) => a - b) },
    availablePeopleText() { const list = this.options.templates.map(t => t.people + '人' + this.sceneLabels[t.scene]); return list.length ? '当前已开放：' + list.join('、') : '当前暂无可用配餐' }
  },
  async onShow() { this.active = true; if (this.user.status === 'ready' && !this.meal.pending) { await this.sync(); if (this.ready && !this.loading) this.loadOptions() } },
  onHide() { this.active = false; this.more = false },
  methods: {
    clearLocal() { this.more = false },
    peopleEnabled(n) { return this.options.templates.some(t => t.people === n) },
    selectPeople(n) { if (this.peopleEnabled(n)) { this.form._people = n; resolveTemplate(this.options, this.form); this.changed() } },
    changed() { this.$store.commit('MEAL_DRAFT', this.form) },
    openSettings() { if (this.blocked) return; this.changed(); this.go('/pages/meals/preferences') },
    async generate() { if (this.blocked || !this.selectionValid) return; if (this.meal.home.current && !['purchasing', 'cooking'].includes(this.meal.home.current.status) && !await confirm('再整一桌？', '将按当前人数和偏好生成新桌，原桌保留为历史记录。')) return; const result = await execute(this.$store, 'generate', { preference: clonePreference(this.form) }); if (result) { this.$store.commit('MEAL_DRAFT', null); this.go('/pages/meals/table') } }
  }
}
</script>
<style lang="scss" scoped>
@import './meals/preference.scss';
.home-page { padding-top: var(--status-bar-height); }
.public-no { margin-top: 16px; }.home-title { display: block; margin-top: 16px; font-size: 26px; line-height: 36px; font-weight: 400; }.home-intro { margin-top: 8px; font-size: 14px; }
.current-table,.no-table { box-sizing: border-box; height: 74px; margin: 16px 0 12px; display: flex; align-items: center; }.current-table { padding: 10px 14px; background: #fff; border: 1px solid #ddd; border-radius: 6px; justify-content: space-between; }.current-table .muted { margin-top: 8px; }.chevron { font-size: 22px; }.people-row { grid-template-columns: repeat(5,minmax(0,1fr)) 1.2fr; gap: 8px; }.taste-label { margin-top: 18px; margin-bottom: 14px; }.settings-link { margin-top: 20px; }.settings-heading { display: flex; align-items: center; justify-content: space-between; padding-right: 28px; font-size: 16px; }.settings-summary { display: block; margin-top: 4px; }.exclusions { margin-top: 6px; font-size: 14px; }.generation { margin-top: 10px; border-top: 1px solid #e6e6e6; padding-top: 10px; }.counts { margin-bottom: 16px; }.people-notice { margin-top: 32px; margin-bottom: 8px; }
/* #ifdef H5 */
@import './meals/preference-h5.scss';
/* #endif */
</style>

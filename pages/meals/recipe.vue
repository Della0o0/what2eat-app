<template><view class="meal-page"><text class="eyebrow">本桌菜谱快照</text><meal-sync /><view v-if="loading" class="empty">正在读取菜谱…</view><view v-if="error" class="error">{{ error }}<button @click="load">重试读取</button></view>
  <template v-if="ready && item"><text class="title">{{ item.revision.profile.name }}</text><image v-if="cover(item.revision.profile.coverKey)" class="recipe-cover" :src="cover(item.revision.profile.coverKey)" mode="aspectFill" />
    <view class="card"><text class="section-title">{{ item.targetServings }}份 · {{ item.roleName }}</text><text class="hint">基准菜谱：{{ item.revision.content.baseServings }}份 · 版本 #{{ item.revision.id }}</text><text class="hint">单菜参考{{ item.revision.profile.durationMinutes }}分钟 · 难度{{ item.revision.profile.difficulty }}/5</text><text class="hint">{{ item.revision.profile.caloriesKcal === null ? '热量暂未提供' : '热量参考：' + item.revision.profile.caloriesKcal + '千卡（' + item.revision.profile.calorieBasis + '）' }}</text><text class="hint">仅可缩放的数值用量随份数调整；固定量和文本用量保持原文。</text></view>
    <view class="card"><text class="section-title">这一桌的用料</text><view v-for="line in item.requirements" :key="line.lineKey" class="option"><text>{{ line.ingredientName }}</text><text class="muted">{{ line.quantityMode === 'numeric' ? line.amount + ' ' + line.unitName : line.amountText }}{{ line.purpose ? ' · ' + line.purpose : '' }}</text></view></view>
    <view class="card"><text class="section-title">做法</text><view v-for="(step,index) in item.revision.content.steps" :key="step.stepKey" class="step"><text class="pill">{{ index + 1 }}</text>{{ step.instruction }}<text v-if="step.timerSeconds" class="hint">计时参考：{{ step.timerSeconds }}秒</text></view><text v-if="item.revision.content.tips" class="hint">小贴士：{{ item.revision.content.tips }}</text></view>
  </template></view></template>
<script>
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
import { mealTable } from '@/api/meals'
import { cover } from '@/services/meal-ui'
export default { components: { MealSync }, mixins: [mealPage], data() { return { id: '', key: '', item: null, loading: false, error: '', ticket: 0 } },
  watch: { ready(value) { if (value && !this.item && this.id) this.load() } },
  onLoad(q) { if (!q.tableId || !/^[1-9][0-9]{0,18}$/.test(q.tableId) || !q.key || !/^[a-f0-9-]{36}$/.test(q.key)) { this.error = '菜谱位置格式错误'; return } this.id = q.tableId; this.key = q.key; if (this.ready) this.load() }, onUnload() { this.ticket++ },
  methods: { cover, resetView() { this.ticket++; this.item = null; this.loading = false; this.error = '' }, async load() { if (!this.id) return; const ticket = ++this.ticket, token = this.user.token; this.loading = true; this.error = ''
    try { const r = await mealTable(this.id); if (ticket !== this.ticket || token !== this.user.token) return; const item = r.data.snapshot.items.find(i => i.key === this.key); if (!item) throw new Error('餐桌位置已移除，请返回重新读取'); this.item = item }
    catch (e) { if (ticket === this.ticket) this.error = e.message } finally { if (ticket === this.ticket) this.loading = false }
  } } }
</script><style lang="scss" scoped>@import './meal.scss';.recipe-cover { width: 100%; height: 360rpx; border-radius: 24rpx; }</style>

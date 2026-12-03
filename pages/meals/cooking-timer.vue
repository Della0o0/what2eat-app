<template>
  <view class="cooking-page">
    <text class="heading">计时</text><text class="subtitle">仅当前设备计时，返回前台时自动校准</text>
    <cooking-context :active="active" :ready="ready" :table="table" :cooking="cooking" :counts="counts" :readonly="readonly" :blocked="blocked" :loading="loading" :error="error" :invalid-target="invalidTarget" @reload="load" @start="startCooking" />
    <template v-if="table && cooking && !readonly && !error">
      <text class="hint">{{ source }}</text>
      <view class="timer-card"><text class="clock">{{ clockValue }}</text><text class="timer-status">{{ statusText }}</text></view>
      <view class="duration"><text>设置分钟</text><input v-model="minutes" type="digit" :disabled="!editable || (timer !== null && timer.status !== 'idle')" placeholder="1～1440" /><button class="secondary" :disabled="!editable || (timer !== null && timer.status !== 'idle')" @click="setDuration">设置</button></view>
      <text v-if="timerError" class="error">{{ timerError }}</text>
      <view class="toolbar timer-actions"><button class="primary" :disabled="!editable || !timer || status === 'finished'" @click="act(status === 'running' ? 'pause' : 'start')">{{ status === 'running' ? '暂停' : status === 'paused' ? '继续' : '开始计时' }}</button><button class="secondary" :disabled="!editable || !timer" @click="act('reset')">重置</button></view>
      <text class="hint">暂停和重置会保留在本设备。清除本地缓存可能丢失计时；不承诺后台、系统关闭后的提醒，也不会跨设备同步。</text>
      <text v-if="suggestedSeconds" class="hint">当前步骤参考 {{ suggestedSeconds }} 秒；已有本桌计时会优先保留，可重置后重新设置。</text>
    </template>
  </view>
</template>
<script>
import CookingContext from '@/components/cooking-context.vue'
import cookingPage from '@/services/cooking-page'
import { newTimer, validTimer, timerRemaining, timerStatus, changeTimer, clock } from '@/services/cooking-state'
export default {
  components: { CookingContext }, mixins: [cookingPage],
  data() { return { timer: null, timerScope: '', timerError: '', minutes: '', now: Date.now(), interval: null, shown: false, itemKey: '', stepKey: '' } },
  computed: {
    storageKey() { return this.ready ? 'what2eat:cooking-timer:v1:' + this.user.identity.publicNo : '' },
    suggestedSeconds() {
      if (!this.table || !this.itemKey || !this.stepKey) return null
      const item = this.table.snapshot.items.find(i => i.key === this.itemKey)
      if (!item) return null
      const step = item.revision.content.steps.find(s => s.stepKey === this.stepKey)
      return step && Number.isInteger(step.timerSeconds) ? step.timerSeconds : null
    },
    source() { if (!this.itemKey || !this.table) return '为这顿饭设置一个计时'; const item = this.table.snapshot.items.find(i => i.key === this.itemKey); return item ? item.revision.profile.name + ' · 菜谱步骤计时' : '原菜品已调整，请重新设置' },
    status() { return this.timer === null ? 'unset' : timerStatus(this.timer, this.now) },
    statusText() { return { unset: '请先设置时长', idle: '尚未开始', running: '计时进行中', paused: '已暂停', finished: '计时结束' }[this.status] },
    clockValue() { return clock(this.timer === null ? 0 : timerRemaining(this.timer, this.now)) }
  },
  watch: {
    scope() { this.restoreTimer() },
    cooking() { this.restoreTimer() },
    readonly(value) { if (value) this.clearCookingView() },
    'user.foreground'(value) { if (value && this.shown) this.beginTick(); else this.stopTick() }
  },
  onLoad(query) { if (query.itemKey && query.stepKey) { this.itemKey = query.itemKey; this.stepKey = query.stepKey } this.restoreTimer() },
  onShow() { this.shown = true; this.restoreTimer(); this.beginTick() },
  onHide() { this.shown = false; this.stopTick() },
  onUnload() { this.stopTick() },
  methods: {
    clearCookingView() { this.stopTick(); this.timer = null; this.timerScope = ''; this.minutes = ''; this.timerError = '' },
    beginTick() { this.stopTick(); this.now = Date.now(); if (this.ready && this.shown) this.interval = setInterval(() => { this.now = Date.now() }, 250) },
    stopTick() { if (this.interval !== null) clearInterval(this.interval); this.interval = null },
    restoreTimer() {
      if (!this.ready || !this.table || !this.cooking || this.readonly) { this.clearCookingView(); return }
      if (this.timerScope === this.scope) return
      this.timer = null; this.timerScope = this.scope; this.minutes = ''; this.timerError = ''; this.now = Date.now()
      try {
        const stored = uni.getStorageSync(this.storageKey)
        if (stored !== '') {
          if (validTimer(stored, this.scope)) { this.timer = stored; this.minutes = String(stored.durationMs / 60000) }
          else this.timerError = '旧计时不属于这桌菜谱或已失效，请重新设置。'
        }
        if (this.timer === null && this.suggestedSeconds !== null) this.persist(newTimer(this.scope, this.suggestedSeconds))
      } catch (e) { this.timerError = '读取本地计时失败，请检查存储后重新设置。' }
      if (this.shown) this.beginTick()
    },
    persist(value) {
      // 先写缓存，再改变显示；写入失败保留原计时，避免显示“已暂停”而恢复后仍运行。
      try { uni.setStorageSync(this.storageKey, value); this.timer = value; this.timerError = ''; return true }
      catch (e) { this.timerError = '本地计时保存失败，原状态已保留，请重试。'; return false }
    },
    setDuration() {
      if (!this.editable || (this.timer !== null && this.timer.status !== 'idle')) return
      const n = Number(this.minutes)
      if (!/^[0-9]+$/.test(this.minutes) || !Number.isInteger(n) || n < 1 || n > 1440) { this.timerError = '请输入1～1440的整数分钟'; return }
      this.persist(newTimer(this.scope, n * 60))
    },
    act(action) {
      if (!this.editable || !this.timer || this.timerScope !== this.scope) return
      this.now = Date.now()
      try { this.persist(changeTimer(this.timer, action, this.now)) } catch (e) { this.timerError = e.message }
    }
  }
}
</script>
<style lang="scss" scoped>
@import './cooking.scss';
.timer-card { margin: 36px 16px 24px; min-height: 180px; border-radius: 14px; background: #f0f7f2; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; }
.clock { font-size: 32px; color: #147861; font-variant-numeric: tabular-nums; }
.timer-status { font-size: 13px; color: #6b7580; }
.duration { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.duration input { border-bottom: 1px solid #e0e5eb; width: 80px; min-width: 0; height: 36px; line-height: 36px; padding: 0 8px; font-size: 14px; box-sizing: border-box; }
.duration button { padding: 10px; }
.timer-actions { margin: 32px 0; }
</style>

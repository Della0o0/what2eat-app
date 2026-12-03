<template>
  <view class="cooking-page">
    <text class="heading">做饭</text><text class="subtitle">照着菜谱一步步来</text>
    <cooking-context :active="active" :ready="ready" :table="table" :cooking="cooking" :counts="displayCounts" :readonly="readonly" :blocked="blocked" :loading="loading" :error="error" :invalid-target="invalidTarget" @reload="load" @start="startCooking" />
    <template v-if="table && cooking && draft && !error">
      <picker :range="dishNames" :value="selected" @change="selected = Number($event.detail.value)">
        <view class="dish-selector">当前菜品：{{ item.revision.profile.name }} <text>切换 ›</text></view>
      </picker>
      <view class="toolbar">
        <button class="secondary" :disabled="blocked" @click="go(cookingUrl('cooking-note'))">个人备注{{ cooking.note ? ' · 已填写' : '' }}</button>
        <button v-if="!readonly" class="secondary" :disabled="!editable" @click="go(cookingUrl('cooking-timer'))">计时</button>
      </view>
      <view v-for="(step, index) in item.revision.content.steps" :key="step.stepKey" class="step">
        <button class="check" :aria-label="'第' + (index + 1) + '步' + (checked(step) ? '取消勾选' : '勾选')" :aria-pressed="checked(step)" :disabled="!editable || draft.conflict" @click="toggle(step)">{{ checked(step) ? '✓' : '○' }}</button>
        <view class="step-body"><text>第{{ index + 1 }}步</text><text class="hint">{{ step.instruction }}</text>
          <button v-if="step.timerSeconds && !readonly" size="mini" class="timer-link" :disabled="!editable" @click="go(cookingUrl('cooking-timer') + '&itemKey=' + encodeURIComponent(item.key) + '&stepKey=' + encodeURIComponent(step.stepKey))">计时 {{ step.timerSeconds }} 秒 ›</button>
        </view>
      </view>
      <text v-if="item.revision.content.steps.length === 0" class="hint">这道菜的快照尚无步骤。</text>
      <text v-if="dirty" class="dirty">勾选尚未保存，请点击“保存进度”。</text>
      <view v-if="draft.conflict" class="error">其他设备已更新步骤。当前勾选仍保留；请重新读取已保存进度后再编辑。<button :disabled="blocked" @click="discard">重新读取已保存进度</button></view>
      <text v-if="readonly" class="hint">历史记录仅供查看。</text>
      <view v-if="!readonly" class="footer"><button class="primary" :disabled="!editable || !dirty || draft.conflict" :loading="meal.busy" @click="save">保存进度</button><text class="hint">保存后重新进入可恢复。勾选全部步骤不会自动完成整桌。</text></view>
    </template>
  </view>
</template>
<script>
import CookingContext from '@/components/cooking-context.vue'
import cookingPage from '@/services/cooking-page'
import { cookingCounts, reconcileDraft, stepId, stepSignature } from '@/services/cooking-state'
import { confirm } from '@/services/meal-ui'
export default {
  components: { CookingContext }, mixins: [cookingPage],
  data() { return { draft: null, selected: 0 } },
  computed: {
    displayCounts() { return this.table && this.draft ? cookingCounts(this.table, this.draft.value) : this.counts },
    item() { return this.table.snapshot.items[this.selected] },
    dishNames() { return this.table.snapshot.items.map(i => i.revision.profile.name) },
    dirty() { return this.draft !== null && stepSignature(this.draft.value) !== this.draft.base }
  },
  watch: {
    cooking: { immediate: true, handler() { this.acceptServer() } },
    scope() { this.selected = 0; this.acceptServer() }
  },
  methods: {
    clearCookingView() { this.draft = null; this.selected = 0 },
    acceptServer() { this.draft = this.cooking === null ? null : reconcileDraft(this.draft, this.scope, this.cooking.completedSteps, stepSignature) },
    checked(step) { const id = stepId({ itemKey: this.item.key, stepKey: step.stepKey }); return this.draft.value.some(s => stepId(s) === id) },
    toggle(step) {
      if (!this.editable || this.draft.conflict) return
      const value = { itemKey: this.item.key, stepKey: step.stepKey }, id = stepId(value)
      this.draft.value = this.checked(step) ? this.draft.value.filter(s => stepId(s) !== id) : [...this.draft.value, value]
    },
    async discard() { if (await confirm('放弃本地未保存勾选？', '将恢复服务端已保存的步骤。')) { this.draft = null; this.acceptServer() } },
    async save() { if (this.dirty && !this.draft.conflict) await this.saveCooking('cooking_steps', { completedSteps: this.draft.value.map(s => ({ ...s })) }) }
  }
}
</script>
<style lang="scss" scoped>
@import './cooking.scss';
.dish-selector { font-size: 15px; display: flex; justify-content: space-between; gap: 12px; overflow-wrap: anywhere; }
.dish-selector text { color: #147861; flex-shrink: 0; }
.step { border: 1px solid #e0e5eb; border-radius: 8px; padding: 12px 16px; min-height: 74px; box-sizing: border-box; display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.check { color: #147861; background: transparent; flex-shrink: 0; padding: 0; min-width: 24px; font-size: 24px; }
.step-body { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.step-body .hint { margin-top: 10px; }
.timer-link { background: transparent; color: #147861; padding: 6px 0; text-align: left; }
</style>

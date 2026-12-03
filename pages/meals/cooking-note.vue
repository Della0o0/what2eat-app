<template>
  <view class="cooking-page">
    <text class="heading">个人备注</text><text class="subtitle">只影响当前餐桌，不修改公共菜谱</text>
    <cooking-context :active="active" :ready="ready" :table="table" :cooking="cooking" :counts="counts" :readonly="readonly" :blocked="blocked" :loading="loading" :error="error" :invalid-target="invalidTarget" @reload="load" @start="startCooking" />
    <template v-if="table && cooking && draft && !error">
      <text class="note-title">这顿饭，记点什么</text>
      <view class="note-box"><textarea :value="draft.value" :maxlength="-1" :disabled="!editable || draft.conflict" placeholder="例如：下次少放一点盐…" @input="draft.value = $event.detail.value" /><text class="counter" :class="{ error: length > 500 }">{{ length }}/500</text></view>
      <text v-if="length > 500" class="error">个人备注最多500字，超出内容尚未保存，请删减后重试。</text>
      <text v-if="dirty" class="dirty">备注尚未保存。</text>
      <view v-if="draft.conflict" class="error">其他设备已更新备注，当前输入仍保留。<button :disabled="blocked" @click="discard">重新读取已保存备注</button></view>
      <view class="toolbar"><button class="secondary" :disabled="meal.busy || meal.pending !== null" @click="cancel">{{ readonly ? '返回' : '取消' }}</button><button v-if="!readonly" class="primary" :disabled="!editable || !dirty || length > 500 || draft.conflict" :loading="meal.busy" @click="save">保存备注</button></view>
      <text class="hint">空内容保存后会清空本桌备注。离开前请保存，未保存内容只暂留本页。</text>
    </template>
  </view>
</template>
<script>
import CookingContext from '@/components/cooking-context.vue'
import cookingPage from '@/services/cooking-page'
import { reconcileDraft } from '@/services/cooking-state'
import { confirm } from '@/services/meal-ui'
export default {
  components: { CookingContext }, mixins: [cookingPage],
  data() { return { draft: null } },
  computed: {
    length() { return this.draft === null ? 0 : Array.from(this.draft.value).length },
    dirty() { return this.draft !== null && this.draft.value !== this.draft.base }
  },
  watch: { cooking: { immediate: true, handler() { this.acceptServer() } }, scope() { this.acceptServer() } },
  methods: {
    clearCookingView() { this.draft = null },
    acceptServer() { this.draft = this.cooking === null ? null : reconcileDraft(this.draft, this.scope, this.cooking.note, value => value) },
    async discard() { if (await confirm('放弃未保存备注？', '将恢复服务端已保存的备注。')) { this.draft = null; this.acceptServer() } },
    async cancel() { if (!this.dirty || await confirm('放弃未保存备注？', '取消后本次输入不会保存。')) uni.navigateBack() },
    async save() { if (this.dirty && this.length <= 500 && !this.draft.conflict) await this.saveCooking('cooking_note', { note: this.draft.value }) }
  }
}
</script>
<style lang="scss" scoped>
@import './cooking.scss';
.note-title { margin: 12px 0 16px; font-size: 15px; }
.note-box { border: 1px solid #e0e5eb; border-radius: 10px; padding: 16px; height: 180px; box-sizing: border-box; display: flex; flex-direction: column; }
textarea { width: 100%; min-height: 0; flex: 1; font-size: 14px; line-height: 1.7; box-sizing: border-box; }
.counter { align-self: flex-end; color: #6b7580; font-size: 12px; margin-top: 8px; }
.toolbar { margin-top: 48px; }
</style>

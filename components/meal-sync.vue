<template>
  <view v-if="visible" class="sync">
    <view v-if="meal.status === 'loading' || meal.status === 'idle'">正在同步你的偏好与餐桌…</view>
    <view v-else-if="meal.status === 'error'">同步未完成：{{ meal.message }}<button size="mini" @click="sync">重新同步</button></view>
    <view v-else-if="meal.message" class="error">{{ meal.message }}</view>
    <view v-if="meal.busy">正在保存，请稍候…</view>
    <view v-if="meal.pending && !meal.busy" class="pending">上次操作结果尚未确认，请使用原请求重试。<button size="mini" :disabled="meal.busy" :loading="meal.busy" @click="retry">确认上次操作结果</button></view>
  </view>
</template>
<script>
import { toast } from '@/services/meal-ui'
export default {
  computed: {
    user() { return this.$store.state.user }, meal() { return this.$store.state.meals },
    visible() { return this.user.status === 'ready' && (this.meal.status !== 'ready' || !!this.meal.message || this.meal.busy || this.meal.pending !== null) }
  },
  methods: { sync() { this.$store.dispatch('SyncMeals') }, async retry() { try { await this.$store.dispatch('ExecuteMeal') } catch (e) { toast(e.message); if (e.code === 409) this.sync() } } }
}
</script>
<style scoped>
.sync { margin: 24rpx 0; color: #718078; font-size: 25rpx; line-height: 1.8; overflow-wrap: anywhere; }.error,.pending { color: #9b542c; }.pending { padding: 20rpx; background: #fff4df; border-radius: 18rpx; }button { margin-top: 12rpx; color: #0f766e; }
</style>

<template>
  <view>
    <view class="identity-card" aria-live="polite">
      <template v-if="user.status === 'idle' || user.status === 'verifying'">
        <text class="eyebrow">饭友身份</text>
        <text class="status-title">正在核对你的饭友编号</text>
        <text class="hint">请稍等，正在找回属于你的专属位置</text>
      </template>
      <template v-else-if="user.status === 'error'">
        <text class="eyebrow">暂时没有核对成功</text>
        <text class="status-title">你的编号不会因为重试而改变</text>
        <text class="hint">{{ user.message }}</text>
        <button class="retry" @click="retry">刷新重试</button>
      </template>
      <template v-else-if="user.status === 'ready'">
        <text class="eyebrow">你的饭友编号 · 永久保留</text>
        <text class="number">{{ user.identity.publicNo }}</text>
        <text class="hint">饭友身份已确认</text>
        <view class="sync-note">{{ $store.state.meals.status === 'ready' ? '偏好与餐桌已同步' : '饭友编号已确认，餐桌同步状态请查看页面提示。' }}</view>
      </template>
    </view>
    <view v-if="showWelcome" class="welcome-shade" @touchmove.stop.prevent="preventScroll">
      <view class="welcome-dialog" role="dialog" aria-label="欢迎加入 What2Eat">
        <button class="close" aria-label="关闭欢迎" @click="close">×</button>
        <text class="eyebrow">欢迎加入 What2Eat</text>
        <text class="welcome-title">这顿，不发愁</text>
        <text class="hint">给你留了一个专属位置</text>
        <text class="welcome-number">{{ user.identity.publicNo }}</text>
        <text class="hint">你的饭友编号已在服务端保留</text>
        <button class="accept" @click="close">开心收下</button>
        <text class="timer">{{ user.welcomeRemaining }} 秒后自动收好</text>
      </view>
    </view>
  </view>
</template>
<script>
export default {
  props: { active: { type: Boolean, required: true } },
  computed: {
    user() { return this.$store.state.user },
    showWelcome() { return this.active && this.user.welcomeVisible }
  },
  watch: {
    showWelcome: {
      immediate: true,
      handler(visible) {
        this.$nextTick(() => this.$store.dispatch('PresentWelcome', { owner: this._uid, visible }))
      }
    }
  },
  beforeDestroy() { this.$store.dispatch('PresentWelcome', { owner: this._uid, visible: false }) },
  methods: {
    preventScroll() {},
    retry() { this.$store.dispatch('RestoreIdentity') },
    close() { this.$store.dispatch('CloseWelcome') }
  }
}
</script>
<style scoped>
.identity-card { padding: 40rpx; border: 1px solid #e1e7df; border-radius: 28rpx; background: #fff; }
.eyebrow, .status-title, .hint, .number, .welcome-title, .welcome-number, .timer { display: block; }
.eyebrow { font-size: 24rpx; color: #687b70; letter-spacing: 2rpx; }
.status-title { margin: 26rpx 0 18rpx; font-size: 34rpx; font-weight: 600; line-height: 1.5; }
.hint { color: #718078; font-size: 25rpx; line-height: 1.8; overflow-wrap: anywhere; }
.number { font-size: 64rpx; color: #0f766e; margin: 22rpx 0 10rpx; font-weight: 600; }
.sync-note { margin-top: 28rpx; padding-top: 24rpx; border-top: 1px solid #edf0e9; font-size: 23rpx; line-height: 1.7; color: #839087; }
.retry, .accept { color: white; background: #0f766e; border-radius: 48rpx; font-size: 28rpx; margin-top: 28rpx; }
.welcome-shade { position: fixed; z-index: 999; top: 0; right: 0; bottom: 0; left: 0; display: flex; align-items: center; justify-content: center; background: rgba(18,40,31,.45); }
.welcome-dialog { position: relative; width: 80%; max-width: 600rpx; box-sizing: border-box; background: #fffdf6; border-radius: 36rpx; padding: 70rpx 40rpx 40rpx; text-align: center; }
.close { position: absolute; top: 16rpx; right: 16rpx; border: 0; background: transparent; font-size: 38rpx; width: 60rpx; padding: 0; line-height: 60rpx; color: #718078; }
.close::after { border: 0; }
.welcome-title { margin: 20rpx 0 12rpx; font-size: 48rpx; font-weight: 600; }
.welcome-number { margin: 40rpx 0 20rpx; color: #0f766e; font-size: 68rpx; font-weight: 600; overflow-wrap: anywhere; }
.timer { margin-top: 20rpx; font-size: 22rpx; color: #8b958a; }
</style>

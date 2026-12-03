// 页面本地快照同样不能跨身份留存。业务请求与身份核对分别呈现，失败不冒充空数据。
export default {
  computed: {
    meal() { return this.$store.state.meals }, user() { return this.$store.state.user },
    ready() { return this.user.status === 'ready' && this.meal.status === 'ready' && this.meal.home !== null },
    blocked() { return !this.ready || this.meal.busy || this.meal.pending !== null },
    identityKey() { return this.user.status + ':' + this.user.token }
  },
  watch: { identityKey() { if (typeof this.resetView === 'function') this.resetView() } },
  methods: { go(url) { uni.navigateTo({ url }) }, sync() { return this.$store.dispatch('SyncMeals') } }
}

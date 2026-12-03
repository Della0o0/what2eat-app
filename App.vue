<script>
import config from './config'
import { clearLegacyIdentity } from '@/utils/auth'
export default {
  globalData: { config },
  onLaunch() {
    clearLegacyIdentity()
    // 每次冷启动重新核对当前微信身份，缓存令牌不能判断用户是否新加入。
    uni.$on('identity-expired', this.onIdentityExpired)
    this.$store.watch(state => state.user.status + ':' + state.user.token, () => {
      this.$store.dispatch('ResetMeals')
      if (this.$store.state.user.status === 'ready') this.$store.dispatch('SyncMeals')
    })
    this.$store.dispatch('RestoreIdentity')
  },
  onShow() { this.$store.dispatch('SetForeground', true) },
  onHide() { this.$store.dispatch('SetForeground', false) },
  methods: {
    onIdentityExpired() { this.$store.dispatch('IdentityExpired') }
  }
}
</script>
<style lang="scss">
@import '@/static/scss/index.scss';
page { background: #fafaf7; color: #283b35; }
</style>
<style>
/* #ifdef H5 */
uni-tabbar .uni-tabbar { background-image: url('~@/static/prototype/c01/tab.svg'); background-size: 100% 100%; }
/* #endif */
</style>

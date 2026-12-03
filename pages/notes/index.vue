<template><view class="placeholder-page"><text class="title">食记</text><identity-panel :active="active"/><text class="note">食记业务模块尚未接入，此处不展示模拟数据。</text></view></template>
<script>
import IdentityPanel from '@/components/identity-panel/identity-panel.vue'
export default { components: { IdentityPanel }, data() { return { active: false } }, onShow() { this.active = true }, onHide() { this.active = false } }
</script>
<style scoped>
.placeholder-page { padding: 40rpx 36rpx; }.title { display:block;font-size:48rpx;font-weight:600;margin-bottom:32rpx; }.note { display:block;margin-top:28rpx;line-height:1.8;color:#839087;font-size:25rpx; }
</style>

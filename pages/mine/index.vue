<template><view class="meal-page"><text class="title">我的</text><identity-panel :active="active" /><meal-sync />
  <template v-if="ready"><view class="card"><text class="section-title">我的一桌饭</text><view class="link" @click="go('/pages/meals/preferences')">用餐偏好 <text>›</text></view><view class="link" @click="go('/pages/meals/table')">当前餐桌 <text>›</text></view><view class="link" @click="go('/pages/meals/collection?mode=recent')">最近餐桌 <text>›</text></view><view class="link" @click="go('/pages/meals/collection?mode=favorite')">收藏的餐桌 <text>›</text></view><view class="link" @click="go('/pages/meals/collection?mode=dislikes')">不喜欢的菜 · {{ meal.home.dislikes.length }} <text>›</text></view></view></template>
  <view class="card link" @click="go('/pages/mine/about/index')">关于 What2Eat 与隐私说明 <text>›</text></view></view></template>
<script>
import IdentityPanel from '@/components/identity-panel/identity-panel.vue'
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
export default { components: { IdentityPanel, MealSync }, mixins: [mealPage], data() { return { active: false } }, onShow() { this.active = true; if (this.user.status === 'ready' && !this.meal.pending) this.sync() }, onHide() { this.active = false } }
</script><style lang="scss" scoped>@import '../meals/meal.scss';.link { display: flex; justify-content: space-between; padding: 26rpx 0; font-size: 28rpx; }.link.card { padding: 30rpx; }</style>

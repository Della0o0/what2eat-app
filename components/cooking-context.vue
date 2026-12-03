<template>
  <view>
    <identity-panel v-if="user.status !== 'ready' || user.welcomeVisible" :active="active" />
    <meal-sync />
    <text v-if="loading" class="hint">正在读取做饭记录…</text>
    <view v-if="error" class="error">{{ error }}<button v-if="!invalidTarget" size="mini" :disabled="blocked" @click="$emit('reload')">重新读取</button></view>
    <template v-if="ready && table && !error">
      <view v-if="counts" class="progress"><text>已完成 {{ counts.dishes }}/{{ counts.dishTotal }} 道菜</text><text class="hint">已勾选 {{ counts.completed }}/{{ counts.total }} 个步骤{{ readonly ? ' · 历史记录只读' : '' }}</text></view>
      <view v-else class="progress"><text>{{ readonly ? '这一桌未开始做饭' : '准备好了就开始做饭' }}</text><text class="hint">不要求先买齐，不会修改公共菜谱。</text></view>
      <button v-if="!cooking && !readonly" class="primary" :disabled="blocked" @click="$emit('start')">开始做饭</button>
      <view class="divider">
        <!-- #ifdef H5 -->
        <image src="/static/prototype/c05/divider.svg" />
        <!-- #endif -->
        <!-- #ifndef H5 -->
        <view class="native-divider" />
        <!-- #endif -->
      </view>
    </template>
    <text v-if="ready && !table && !error" class="hint">当前没有餐桌，请先在整饭页生成一桌。</text>
  </view>
</template>
<script>
import MealSync from './meal-sync.vue'
import IdentityPanel from './identity-panel/identity-panel.vue'
export default { components: { MealSync, IdentityPanel }, props: ['ready', 'table', 'cooking', 'counts', 'readonly', 'blocked', 'loading', 'error', 'invalidTarget', 'active'], computed: { user() { return this.$store.state.user } } }
</script>
<style lang="scss" scoped>
@import '@/pages/meals/cooking.scss';
.native-divider { width: 100%; height: 1px; background: #e0e6eb; }
</style>

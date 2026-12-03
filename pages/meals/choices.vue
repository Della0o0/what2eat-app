<template><view class="meal-page"><text class="title">再加一道</text><text class="intro">已排除同桌重复、忌口和不喜欢的菜。加入时会重新核验公开版本，并使用默认搭配角色。</text><meal-sync />
  <template v-if="ready"><input v-model="query" class="field" maxlength="80" placeholder="输入菜名搜索" confirm-type="search" @confirm="search" /><button class="secondary" :disabled="loading || blocked" @click="search">搜索可加入的菜</button>
    <text v-if="loading" class="hint">正在查询…</text><view v-if="error" class="error">{{ error }}<button @click="search">重试</button></view>
    <view v-for="dish in rows" :key="dish.id" class="card"><view class="row"><image v-if="cover(dish.coverKey)" :src="cover(dish.coverKey)" class="photo" mode="aspectFill" /><view class="dish-info"><text class="dish-name">{{ dish.name }}</text><text class="hint">{{ dish.roleName }} · 单菜{{ dish.durationMinutes }}分钟 · 难度{{ dish.difficulty }}</text></view></view><button class="secondary" :disabled="blocked" @click="add(dish)">加入这一桌</button></view>
    <view v-if="loaded && !loading && !error && rows.length === 0" class="empty">没有符合条件的可加入菜品，请调整搜索或偏好。</view><button v-if="rows.length < total" :disabled="loading || blocked" class="secondary" @click="more">加载更多</button>
  </template></view></template>
<script>
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
import { mealChoices } from '@/api/meals'
import { cover, execute } from '@/services/meal-ui'
export default { components: { MealSync }, mixins: [mealPage], data() { return { query: '', rows: [], total: 0, page: 0, loading: false, loaded: false, error: '', ticket: 0 } },
  watch: { ready(value) { if (value && !this.loaded) this.search() }, 'meal.home.version'() { if (this.ready && this.loaded) this.search() } }, onLoad() { if (this.ready) this.search() }, onUnload() { this.ticket++ },
  methods: { cover, resetView() { this.ticket++; this.rows = []; this.total = 0; this.loaded = false; this.loading = false; this.error = '' }, search() { return this.load(1) }, more() { return this.load(this.page + 1) },
    async load(page) { const ticket = ++this.ticket, token = this.user.token; this.loading = true; this.error = ''
      try { const response = await mealChoices(this.query.trim(), page); if (ticket !== this.ticket || token !== this.user.token) return; this.rows = page === 1 ? response.data.items : this.rows.concat(response.data.items); this.total = response.data.total; this.page = page; this.loaded = true }
      catch (e) { if (ticket === this.ticket) this.error = e.message } finally { if (ticket === this.ticket) this.loading = false }
    },
    async add(dish) { if (await execute(this.$store, 'add', { dishId: dish.id })) uni.navigateBack() }
  } }
</script><style lang="scss" scoped>@import './meal.scss';</style>

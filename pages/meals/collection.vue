<template><view class="meal-page"><text class="title">{{ mode === 'favorite' ? '收藏的餐桌' : mode === 'dislikes' ? '不喜欢的菜' : '最近餐桌' }}</text><meal-sync />
  <template v-if="ready"><template v-if="mode === 'dislikes'"><text class="intro">撤销后恢复后续候选资格，不会自动改动当前桌。</text><view v-for="dish in meal.home.dislikes" :key="dish.dishId" class="card row"><text>{{ dish.name }}</text><button size="mini" :disabled="blocked" @click="undo(dish)">撤销不喜欢</button></view><view v-if="meal.home.dislikes.length === 0" class="empty">还没有标记不喜欢的菜。</view></template>
    <template v-else><text class="intro">{{ mode === 'favorite' ? '收藏长期保留，查看历史桌不会替换当前桌。' : '最近20桌只读展示；更早的收藏仍在收藏列表。' }}</text><button class="secondary" :disabled="loading" @click="load(1)">刷新列表</button><text v-if="loading" class="hint">正在读取…</text><view v-if="error" class="error">{{ error }}<button @click="load(1)">重试</button></view>
      <view v-for="table in rows" :key="table.id" class="card" @click="go('/pages/meals/table?id=' + table.id)"><view class="row"><text class="section-title">{{ table.people }}人 · {{ scenes[table.scene] }}</text><text class="pill">{{ statuses[table.status] }}</text></view><text class="hint">{{ table.dishes }}道菜{{ table.favorite ? ' · 已收藏' : '' }} · #{{ table.id }}</text><text class="small">查看已保存的菜谱快照 ›</text></view>
      <view v-if="loaded && !loading && !error && rows.length === 0" class="empty">{{ mode === 'favorite' ? '还没有收藏餐桌。' : '暂时没有历史餐桌。当前桌会继续为你保留。' }}</view><button v-if="rows.length < total" :disabled="loading" @click="load(page + 1)">加载更多</button>
    </template>
  </template></view></template>
<script>
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
import { mealTables } from '@/api/meals'
import { execute, scenes, statuses, confirm } from '@/services/meal-ui'
export default { components: { MealSync }, mixins: [mealPage], data() { return { mode: 'recent', rows: [], page: 0, total: 0, loaded: false, loading: false, error: '', ticket: 0, scenes, statuses } },
  watch: { ready(value) { if (value && !this.loaded && this.mode !== 'dislikes') this.load(1) } },
  onLoad(q) { if (q.mode === 'favorite' || q.mode === 'dislikes') this.mode = q.mode }, onShow() { if (this.ready && this.mode !== 'dislikes') this.load(1) }, onUnload() { this.ticket++ },
  methods: { resetView() { this.ticket++; this.rows = []; this.loaded = false; this.loading = false; this.error = ''; this.total = 0 },
    async load(page) { const ticket = ++this.ticket, token = this.user.token; this.loading = true; this.error = ''
      try { const response = await mealTables(this.mode === 'favorite', page); if (ticket !== this.ticket || token !== this.user.token) return; this.rows = page === 1 ? response.data.items : this.rows.concat(response.data.items); this.page = page; this.total = response.data.total; this.loaded = true }
      catch (e) { if (ticket === this.ticket) this.error = e.message } finally { if (ticket === this.ticket) this.loading = false }
    },
    async undo(dish) { if (await confirm('撤销不喜欢？', '这道菜可以重新参与之后的生成和加菜，当前桌不变。')) execute(this.$store, 'undislike', { dishId: dish.dishId }, null) }
  } }
</script><style lang="scss" scoped>@import './meal.scss';</style>

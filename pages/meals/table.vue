<template>
  <view class="meal-page"><text class="eyebrow">一桌饭，慢慢来</text><text class="title">{{ historical ? '餐桌快照' : '我的餐桌' }}</text><meal-sync />
    <view v-if="loading" class="empty">正在读取餐桌…</view><view v-if="error" class="card error">{{ error }}<button @click="load">重新读取</button></view>
    <template v-if="ready && table">
      <view class="card"><view class="row"><text class="count">{{ table.snapshot.template.body.people }}人 · {{ scenes[table.snapshot.template.body.scene] }}</text><text class="pill">{{ statuses[table.status] }}</text></view>
        <text class="hint">{{ table.snapshot.items.length }}道菜 · {{ table.snapshot.policy.name }}</text>
        <text class="hint">{{ historical || readonly ? '历史桌只读，收藏不会将它恢复为当前桌。' : '换菜只替换这一道；锁定可防止它被换走。' }}</text>
        <button class="secondary" :disabled="blocked" @click="favorite">{{ table.favorite ? '取消收藏这一桌' : '收藏这一桌' }}</button>
      </view>
      <view v-for="item in table.snapshot.items" :key="item.key" class="card">
        <view class="row" @click="recipe(item)"><image v-if="cover(item.revision.profile.coverKey)" class="photo" :src="cover(item.revision.profile.coverKey)" mode="aspectFill" /><view v-else class="photo placeholder">一味家常</view>
          <view class="dish-info"><text class="dish-name">{{ item.revision.profile.name }}</text><text class="pill">{{ item.roleName }}</text><text v-if="item.hard" class="pill">硬菜</text><text v-if="item.locked" class="pill">已锁定</text>
            <text class="hint">{{ item.targetServings }}份 · 单菜约{{ item.revision.profile.durationMinutes }}分钟</text><text class="small">查看本桌菜谱与用量 ›</text></view>
        </view>
        <view v-if="!readonly" class="actions">
          <button size="mini" :disabled="blocked || item.locked" @click="replace(item)">换一道</button><button size="mini" :disabled="blocked" @click="act('lock', { itemKey: item.key, flag: !item.locked })">{{ item.locked ? '解锁' : '锁定' }}</button>
          <button size="mini" :disabled="blocked || disliked(item)" @click="dislike(item)">{{ disliked(item) ? '已标记不喜欢' : '不喜欢' }}</button><button size="mini" :disabled="blocked || table.snapshot.items.length <= 1" @click="remove(item)">移除</button>
        </view>
      </view>
      <template v-if="!readonly"><button class="secondary" :disabled="blocked || table.snapshot.items.length >= 30" @click="go('/pages/meals/choices')">＋ 自选加一道</button><button class="primary" :disabled="blocked" :loading="meal.busy" @click="newTable">重新生成一桌</button></template>
      <button class="primary" :disabled="blocked" @click="go('/pages/meals/shopping?tableId=' + encodeURIComponent(table.id))">{{ readonly ? '查看采购记录' : '去采购 · 查看清单' }}</button>
      <button v-if="!readonly || table.cooking" class="primary" :disabled="blocked" @click="cookingEntry">{{ readonly ? '查看做饭记录' : table.cooking ? '继续做饭' : '开始做饭' }}</button>
      <text v-if="!readonly" class="hint">无需先买齐；步骤和个人备注成功保存后可恢复。</text>
      <view class="card"><text class="section-title">这一桌已为你保存</text><text class="hint">采购清单已支持分组、勾选与删除，成功保存后可恢复。做饭进度与个人备注已支持保存恢复；食记后续接入。</text><text class="hint">菜品耗时是单菜参考，不代表整桌总耗时。总成本暂未提供。</text></view>
    </template>
    <view v-if="ready && !table && !loading && !error" class="empty">当前没有餐桌，先回整饭页保存偏好并生成。</view>
  </view>
</template>
<script>
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
import { mealTable } from '@/api/meals'
import { scenes, statuses, cover, execute, confirm } from '@/services/meal-ui'
export default {
  components: { MealSync }, mixins: [mealPage],
  data() { return { scenes, statuses, targetId: '', saved: null, loading: false, error: '', ticket: 0 } },
  computed: {
    table() { if (!this.ready) return null; if (!this.targetId) return this.meal.home.current; if (this.meal.home.current && this.meal.home.current.id === this.targetId) return this.meal.home.current; return this.saved },
    historical() { return !!this.targetId && (!this.ready || !this.meal.home.current || this.meal.home.current.id !== this.targetId) },
    readonly() { return this.historical || (this.table !== null && ['completed', 'abandoned'].includes(this.table.status)) }
  },
  watch: {
    ready(value) { if (value && this.targetId && !this.saved) this.load() },
    'meal.home.version'() { if (this.ready && this.historical && this.targetId) this.load() }
  },
  onLoad(query) { if (query.id) { if (!/^[1-9][0-9]{0,18}$/.test(query.id)) { this.error = '餐桌ID格式错误'; return } this.targetId = query.id; if (this.ready) this.load() } },
  onUnload() { this.ticket++ },
  methods: {
    cover, resetView() { this.ticket++; this.saved = null; this.error = ''; this.loading = false },
    async cookingEntry() {
      if (this.blocked) return
      const id = this.table.id, token = this.user.token
      if (!this.readonly && !this.table.cooking) {
        const result = await execute(this.$store, 'cooking_open', {}, this.table)
        if (!result || token !== this.user.token || !this.table || this.table.id !== id) return
      }
      this.go('/pages/meals/cooking?tableId=' + encodeURIComponent(id))
    },
    async load() { if (!this.targetId) return; const ticket = ++this.ticket, token = this.user.token; this.loading = true; this.error = ''
      try { const response = await mealTable(this.targetId); if (token === this.user.token && ticket === this.ticket) this.saved = response.data }
      catch (e) { if (ticket === this.ticket) this.error = e.message } finally { if (ticket === this.ticket) this.loading = false }
    },
    recipe(item) { this.go('/pages/meals/recipe?tableId=' + encodeURIComponent(this.table.id) + '&key=' + encodeURIComponent(item.key)) },
    disliked(item) { return this.meal.home.dislikes.some(d => d.dishId === item.revision.dishId) },
    async act(action, extra) { return execute(this.$store, action, extra, this.table) },
    async favorite() { await this.act('favorite', { flag: !this.table.favorite }) },
    async replace(item) { if (await confirm('换掉这道菜？', '将按同一角色和当前忌口寻找新菜，其他位置及原菜谱快照保持原样。')) this.act('replace', { itemKey: item.key }) },
    async dislike(item) { if (await confirm('以后少见这道菜？', '标记不喜欢后，新生成、换菜和加菜将排除它。当前桌里的这道菜仍会保留，可在“我的”撤销。')) this.act('dislike', { itemKey: item.key }) },
    async remove(item) { if (await confirm('移除这道菜？', '当前桌至少保留一道菜。移除后不会自动补齐模板菜数。')) this.act('remove', { itemKey: item.key }) },
    async newTable() { const result = await this.act('generate', {}); if (result) { this.targetId = ''; this.saved = null } }
  }
}
</script>
<style lang="scss" scoped>@import './meal.scss';</style>

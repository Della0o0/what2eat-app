<template>
  <view class="meal-page">
    <text class="eyebrow">照着买，少操心</text><text class="title">采购清单</text><meal-sync />
    <view v-if="loading" class="empty">正在读取采购记录…</view>
    <view v-if="error" class="card error">{{ error }}<button :disabled="blocked" @click="load">重新读取</button></view>
    <template v-if="ready && table && !error">
      <view class="card">
        <view class="row"><text class="section-title">{{ readonly ? '采购记录 · 只读' : '这一桌要买的' }}</text><text class="pill">{{ statuses[table.status] }}</text></view>
        <text class="hint">{{ table.snapshot.template.body.people }}人 · {{ table.snapshot.items.length }}道菜；用量按本桌菜谱快照计算。</text>
        <template v-if="shopping">
          <text class="count">已买 {{ counts.purchased }} / {{ counts.total }} 项</text>
          <view class="row filter"><text>只看未购买</text><switch color="#0f766e" :checked="onlyUnpurchased" @change="onlyUnpurchased = $event.detail.value" /></view>
          <text class="hint">{{ readonly ? '此桌的记录已保留，不能修改。' : '勾选成功后才显示买好；长按或点删除可移除条目。' }}</text>
          <text v-if="meal.busy" class="hint">正在保存，请稍候…</text>
          <text v-if="meal.message" class="error">本次操作尚未确认保存：{{ meal.message }}</text>
        </template>
        <template v-else>
          <text class="hint">{{ readonly ? '这桌尚未生成采购清单。' : '首次生成将开始采购；取消或失败会保留原餐桌。' }}</text>
          <button v-if="!readonly" class="primary" :disabled="blocked" :loading="meal.busy" @click="open">生成采购清单并开始采购</button>
        </template>
      </view>
      <template v-if="shopping">
        <view v-for="group in groups" :key="group.id" class="card">
          <text class="section-title">{{ group.name }}</text>
          <view v-for="item in group.items" :key="item.key" class="shopping-item" @longpress="remove(item)">
            <view class="row">
              <button class="check" size="mini" :disabled="blocked || readonly" :aria-label="item.name + (item.purchased ? '取消买好' : '标记买好')" @click="toggle(item)">{{ item.purchased ? '✓ 已买' : '○ 待买' }}</button>
              <text class="ingredient" :class="{ purchased: item.purchased }">{{ item.name }}</text>
              <text class="quantity">{{ item.quantity }}{{ item.unit }}</text>
            </view>
            <view v-for="source in item.sources" :key="source.key" class="source">
              <text>{{ source.dishName }}<text v-if="source.purpose"> · {{ source.purpose }}</text></text>
              <text class="small">{{ source.originalAmount === null ? source.amountText : source.originalAmount + source.originalUnit }} · {{ source.scalable ? '按' + source.baseServings + '份→' + source.targetServings + '份缩放' : '固定用量' }}</text>
            </view>
            <button v-if="!readonly" size="mini" class="delete" :disabled="blocked" @click="remove(item)">删除</button>
          </view>
        </view>
        <view v-if="groups.length === 0" class="empty">{{ counts.total === 0 ? '清单条目已全部删除，重新打开不会自动加回。' : '都买齐了，关闭筛选可以查看已购买条目。' }}</view>
        <view class="card"><text class="hint">克/千克、毫升/升按明确单位合并；个、勺和无法换算的单位分别保留。“适量”沿用原说明。数字最多显示两位小数。</text><text class="hint">删除只影响这桌的采购清单，不改变菜谱。无需先买齐即可开始做饭。</text></view>
      </template>
      <button v-if="!readonly || table.cooking" class="primary" :disabled="blocked" @click="cookingEntry">{{ readonly ? '查看做饭记录' : table.cooking ? '继续做饭' : '开始做饭' }}</button>
      <text v-if="!readonly" class="hint">无需先买齐；步骤和个人备注成功保存后可恢复。</text>
      <button class="secondary" :disabled="blocked" @click="go('/pages/meals/table?id=' + encodeURIComponent(table.id))">查看这一桌菜谱</button>
    </template>
    <view v-if="ready && !table && !loading && !error" class="empty">还没有当前餐桌，请先在整饭页生成一桌。</view>
  </view>
</template>
<script>
import MealSync from '@/components/meal-sync.vue'
import mealPage from '@/services/meal-page'
import { mealTable } from '@/api/meals'
import { statuses, execute, confirm } from '@/services/meal-ui'
import { shoppingGroups, shoppingCounts } from '@/services/shopping-view'
export default {
  components: { MealSync }, mixins: [mealPage],
  data() { return { statuses, targetId: '', saved: null, loading: false, error: '', ticket: 0, onlyUnpurchased: false } },
  computed: {
    table() {
      if (!this.ready) return null
      if (!this.targetId) return this.meal.home.current
      if (this.meal.home.current && this.meal.home.current.id === this.targetId) return this.meal.home.current
      return this.saved
    },
    readonly() { return this.table !== null && ((!this.meal.home.current || this.table.id !== this.meal.home.current.id) || ['completed', 'abandoned'].includes(this.table.status)) },
    shopping() { return this.table === null ? null : this.table.shopping },
    groups() { return shoppingGroups(this.shopping, this.onlyUnpurchased) },
    counts() { return shoppingCounts(this.shopping) }
  },
  watch: {
    ready(value) { if (value && this.targetId) this.load() },
    'meal.home.version'() { if (this.ready && this.readonly && this.targetId) this.load() }
  },
  onLoad(query) {
    if (query.tableId) {
      if (!/^[1-9][0-9]{0,18}$/.test(query.tableId)) { this.error = '餐桌ID格式错误'; return }
      this.targetId = query.tableId
      if (this.ready) this.load()
    }
  },
  onShow() { if (this.ready) this.sync() },
  onUnload() { this.ticket++ },
  methods: {
    resetView() { this.ticket++; this.saved = null; this.loading = false; this.error = ''; this.onlyUnpurchased = false },
    async cookingEntry() {
      if (this.blocked) return
      const id = this.table.id, token = this.user.token
      if (!this.readonly && !this.table.cooking) {
        const result = await execute(this.$store, 'cooking_open', {}, this.table)
        if (!result || token !== this.user.token || !this.table || this.table.id !== id) return
      }
      this.go('/pages/meals/cooking?tableId=' + encodeURIComponent(id))
    },
    async load() {
      if (!this.targetId) return
      const ticket = ++this.ticket, token = this.user.token
      this.loading = true; this.error = ''
      try { const response = await mealTable(this.targetId); if (ticket === this.ticket && token === this.user.token) this.saved = response.data }
      catch (e) { if (ticket === this.ticket && token === this.user.token) this.error = e.message }
      finally { if (ticket === this.ticket) this.loading = false }
    },
    async open() { if (!this.blocked && !this.readonly) await execute(this.$store, 'shopping_open', {}, this.table) },
    async toggle(item) { if (!this.blocked && !this.readonly) await execute(this.$store, 'shopping_check', { shoppingKey: item.key, flag: !item.purchased }, this.table) },
    async remove(item) {
      if (this.blocked || this.readonly) return
      const id = this.table.id, version = this.table.version, token = this.user.token
      if (!await confirm('删除“' + item.name + '”？', '仅从这桌采购清单移除，不改变原菜谱。再次打开不会自动加回。')) return
      if (this.blocked || token !== this.user.token || !this.table || this.table.id !== id || this.table.version !== version) return
      await execute(this.$store, 'shopping_delete', { shoppingKey: item.key }, this.table)
    }
  }
}
</script>
<style lang="scss" scoped>
@import './meal.scss';
.filter { margin-top: 24rpx; }
.shopping-item { border-top: 1px solid #edf0eb; padding: 28rpx 0; }
.ingredient { flex: 1; font-size: 31rpx; font-weight: 600; overflow-wrap: anywhere; }
.purchased { color: #78857b; text-decoration: line-through; }
.check { margin: 0; flex-shrink: 0; color: #0f766e; }
.quantity { max-width: 45%; font-weight: 600; overflow-wrap: anywhere; }
.source { display: flex; flex-direction: column; margin-top: 18rpx; color: #617166; font-size: 26rpx; }
.delete { margin: 20rpx 0 0; color: #a54534; }
</style>

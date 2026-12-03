// 仅做展示分组与过滤。数量、单位和来源均以服务端已保存的快照为准。
export function shoppingGroups(shopping, onlyUnpurchased) {
  if (shopping === null) return []
  const groups = new Map()
  shopping.items.forEach(item => {
    if (item.deleted || (onlyUnpurchased && item.purchased)) return
    if (!groups.has(item.categoryId)) groups.set(item.categoryId, { id: item.categoryId, name: item.categoryName, items: [] })
    groups.get(item.categoryId).items.push(item)
  })
  return Array.from(groups.values())
}
export function shoppingCounts(shopping) {
  if (shopping === null) return { total: 0, purchased: 0 }
  const active = shopping.items.filter(item => !item.deleted)
  return { total: active.length, purchased: active.filter(item => item.purchased).length }
}

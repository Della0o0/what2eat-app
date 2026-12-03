// 展示文案通过稳定编码映射；提交时只使用服务端ID，不按名称猜测业务配置。
export const sceneLabels = { family: '家庭餐食', party: '聚会聚餐', lunchbox: '带饭便当' }
export const effortLabels = { easy: '省点事', normal: '正常做', serious: '认真做' }
const tasteLabels = { spicy: '香辣过瘾', light: '清淡少油', sweet_sour: '酸甜开胃', savory: '鲜香下饭', heavy: '重口解馋' }
export const clonePreference = p => ({ templateId: p.templateId, policyId: p.policyId, dietaryIds: p.dietaryIds.slice(), ingredientIds: p.ingredientIds.slice() })
export function initialPreference(options, saved) {
  if (saved !== null) { const form = clonePreference(saved), template = options.templates.find(t => t.id === form.templateId), policy = options.policies.find(p => p.id === form.policyId); return { ...form, _people: template ? template.people : null, _scene: template ? template.scene : '', _taste: policy ? policy.taste : '', _effort: policy ? policy.effort : '' } }
  // 首次进入只选真实可用配置，不补造5人模板；已有失效偏好不自动替换。
  const template = options.templates[0], policy = options.policies.find(p => p.taste === 'any' && p.effort === 'normal')
  return { templateId: template ? template.id : '', policyId: policy ? policy.id : '', dietaryIds: [], ingredientIds: [], _people: template ? template.people : null, _scene: template ? template.scene : '', _taste: policy ? policy.taste : '', _effort: policy ? policy.effort : '' }
}
export function tasteChoices(options) {
  const rows = [{ id: 'any', name: '随机美味' }]
  const order = ['spicy', 'light', 'savory', 'sweet_sour', 'heavy']
  order.forEach(code => { const tag = options.tastes.find(t => t.code === code); rows.push({ id: tag ? tag.id : 'unavailable-' + code, name: tasteLabels[code] }) })
  options.tastes.filter(t => !order.includes(t.code)).forEach(t => rows.push({ id: t.id, name: t.name }))
  return rows
}

// 两个维度可以先后编辑；中间无对应约束时保持无效草稿，绝不悄悄换掉另一个维度。
export function resolvePolicy(options, form) {
  const policy = options.policies.find(p => p.taste === form._taste && p.effort === form._effort)
  form.policyId = policy ? policy.id : ''
}

export function resolveTemplate(options, form) {
  const template = options.templates.find(t => t.people === form._people && t.scene === form._scene)
  form.templateId = template ? template.id : ''
}

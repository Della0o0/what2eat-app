// 独立饭友凭证；不读取旧模板的管理员 App-Token，也不以饭友编号认证。
const TokenKey = 'What2Eat-Member-Token'

export function getToken() {
  const token = uni.getStorageSync(TokenKey)
  if (typeof token === 'string') return token
  uni.removeStorageSync(TokenKey)
  return ''
}
export function setToken(token) { uni.setStorageSync(TokenKey, token) }
export function removeToken() { uni.removeStorageSync(TokenKey) }

// 本次从已知后台账号壳子切换：只删除该壳子的旧凭证与资料，不迁移成饭友，不清其他存储。
export function clearLegacyIdentity() {
  uni.removeStorageSync('What2Eat-App-Token')
  uni.removeStorageSync('what2eat_app_user')
}

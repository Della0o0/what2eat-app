import store from '@/store'
import appConfig from '@/config'
import { getToken } from '@/utils/auth'
import { toast, tansParams } from '@/utils/common'

let redirecting = false

// 后端统一返回 { code, msg, ... }；HTTP 成功不代表业务成功。
const request = options => {
  const header = { ...options.header }
  const anonymous = options.headers !== undefined && options.headers.isToken === false
  if (getToken() && !anonymous) header.Authorization = 'Bearer ' + getToken()
  let url = appConfig.baseUrl + options.url
  if (options.params) {
    const query = tansParams(options.params).replace(/&$/, '')
    if (query) url += '?' + query
  }
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method: options.method === undefined ? 'GET' : options.method.toUpperCase(),
      timeout: options.timeout === undefined ? 10000 : options.timeout,
      data: options.data,
      header,
      dataType: 'json',
      success(res) {
        const body = res.data
        if (res.statusCode === 401 || (body && body.code === 401)) {
          // 清理本地会话，无需再次调用可能失败的 /logout。
          store.dispatch('ClearSession')
          if (!anonymous && !redirecting) {
            redirecting = true
            uni.reLaunch({
              url: '/pages/login',
              complete() { redirecting = false }
            })
          }
          reject(new Error('登录状态已失效，请重新登录'))
          return
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const message = `接口请求失败（HTTP ${res.statusCode}）`
          toast(message)
          reject(new Error(message))
          return
        }
        if (!body || typeof body.code !== 'number' || typeof body.msg !== 'string') {
          toast('接口响应格式错误')
          reject(new Error('接口响应格式错误'))
          return
        }
        if (body.code !== 200) {
          toast(body.msg)
          reject(new Error(body.msg))
          return
        }
        resolve(body)
      },
      fail(error) {
        toast('无法连接后端，请检查服务地址和网络')
        reject(error)
      }
    })
  })
}

export default request

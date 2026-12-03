import config from '@/config'
import { getToken, removeToken } from '@/utils/auth'

// 小程序接口只使用独立业务前缀；401 通知应用重新核对身份，不跳转账号密码页。
export default function request(options) {
  return new Promise((resolve, reject) => {
    const header = { 'Content-Type': 'application/json' }
    if (options.auth !== false && getToken()) header.Authorization = 'Bearer ' + getToken()
    uni.request({
      url: config.baseUrl + options.url,
      method: options.method,
      data: options.data,
      header,
      timeout: 8000,
      success(response) {
        const body = response.data
        if (response.statusCode === 401 || (body && body.code === 401)) {
          removeToken()
          uni.$emit('identity-expired')
          reject(failure('饭友身份需要重新核对', 401))
          return
        }
        if (response.statusCode < 200 || response.statusCode >= 300) {
          if (body && typeof body.msg === 'string') reject(failure(body.msg, response.statusCode))
          else reject(failure('服务暂时不可用，请重试', response.statusCode))
          return
        }
        if (!body || typeof body.code !== 'number' || typeof body.msg !== 'string') {
          reject(failure('服务响应格式错误，请重试', 502))
          return
        }
        if (body.code !== 200) { reject(failure(body.msg, body.code)); return }
        resolve(body)
      },
      fail() { reject(failure('网络连接失败，请检查网络后重试', 503)) }
    })
  })
}

function failure(message, code) {
  const error = new Error(message)
  error.code = code
  return error
}

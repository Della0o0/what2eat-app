import request from '@/utils/request'

// 只提交微信临时 code；服务端自行确定 AppID 和 OpenID。
export function loginWithWechat(code) {
  return request({ url: '/app/auth/wechat', method: 'POST', auth: false, data: { code } }).then(response => response.data)
}
export function getIdentity() {
  return request({ url: '/app/auth/me', method: 'GET' }).then(response => response.data)
}

import { createIdentityModule } from '@/services/identity-module'
import { loginWithWechat } from '@/api/login'
import { getWechatCode } from '@/services/wechat'
import { setToken, removeToken } from '@/utils/auth'

export default createIdentityModule({
  login: loginWithWechat, getCode: getWechatCode, saveToken: setToken, clearToken: removeToken
})

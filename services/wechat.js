// 微信授权登录不索取头像、昵称、手机号；H5 不提供可冒充真实用户的替代登录。
export function getWechatCode() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('微信身份核对超时，请重试')), 5000)
    if (typeof uni.login !== 'function') {
      clearTimeout(timer)
      reject(new Error('请使用微信小程序打开 What2Eat'))
      return
    }
    uni.login({
      provider: 'weixin',
      success(result) {
        clearTimeout(timer)
        if (typeof result.code !== 'string' || result.code.length === 0) {
          reject(new Error('未取得微信临时凭证，请重试'))
          return
        }
        resolve(result.code)
      },
      fail() {
        clearTimeout(timer)
        reject(new Error('未能核对微信身份，请在微信小程序中重试'))
      }
    })
  })
}

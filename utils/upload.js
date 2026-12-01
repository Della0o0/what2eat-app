import store from '@/store'
import appConfig from '@/config'
import { getToken } from '@/utils/auth'
import { toast } from '@/utils/common'

// 上传同样遵循 code/msg 契约，401 后使用与普通请求一致的登录地址。
const upload = options => new Promise((resolve, reject) => {
  const header = { ...options.header }
  const anonymous = options.headers !== undefined && options.headers.isToken === false
  if (getToken() && !anonymous) header.Authorization = 'Bearer ' + getToken()
  uni.uploadFile({
    timeout: options.timeout === undefined ? 10000 : options.timeout,
    url: appConfig.baseUrl + options.url,
    filePath: options.filePath,
    name: options.name === undefined ? 'file' : options.name,
    header,
    formData: options.formData,
    success(res) {
      let body
      try {
        body = JSON.parse(res.data)
      } catch (error) {
        toast('上传响应格式错误')
        reject(error)
        return
      }
      if (res.statusCode === 401 || (body && body.code === 401)) {
        store.dispatch('ClearSession')
        uni.reLaunch({ url: '/pages/login' })
        reject(new Error('登录状态已失效，请重新登录'))
        return
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        const message = `上传失败（HTTP ${res.statusCode}）`
        toast(message)
        reject(new Error(message))
        return
      }
      if (!body || typeof body.code !== 'number' || typeof body.msg !== 'string') {
        toast('上传响应格式错误')
        reject(new Error('上传响应格式错误'))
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
      toast('上传失败，请检查网络')
      reject(error)
    }
  })
})

export default upload

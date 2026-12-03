// 与 Vue/页面分离的身份状态机，便于验证并发恢复、超时和欢迎前后台计时。
export function createIdentityModule({ login, getCode, saveToken, clearToken }) {
  let pending = null
  let generation = 0
  let welcomeClock = null
  function stopWelcome() {
    if (welcomeClock !== null) clearInterval(welcomeClock)
    welcomeClock = null
  }
  function startWelcome(context) {
    stopWelcome()
    if (!context.state.foreground || !context.state.welcomeVisible || context.state.welcomeOwner === null) return
    welcomeClock = setInterval(() => {
      context.commit('WELCOME_TICK')
      if (!context.state.welcomeVisible) stopWelcome()
    }, 1000)
  }
  return {
    state: {
      status: 'idle', identity: null, token: '', message: '',
      welcomeVisible: false, welcomeRemaining: 15, foreground: false, welcomeOwner: null,
      // 餐桌等个人业务尚未接入，不能把“尚未同步”描述为真正无数据。
      syncStatus: 'not_started'
    },
    mutations: {
      IDENTITY_BEGIN(state) {
        state.status = 'verifying'; state.identity = null; state.token = ''; state.message = ''
        state.welcomeVisible = false; state.welcomeRemaining = 15; state.welcomeOwner = null
      },
      IDENTITY_READY(state, result) {
        state.status = 'ready'; state.identity = result.identity; state.token = result.token
        state.welcomeVisible = result.newUser
      },
      IDENTITY_ERROR(state, message) {
        state.status = 'error'; state.message = message; state.identity = null; state.token = ''
        state.welcomeVisible = false
      },
      FOREGROUND(state, value) { state.foreground = value },
      WELCOME_OWNER(state, owner) { state.welcomeOwner = owner },
      WELCOME_CLOSE(state) { state.welcomeVisible = false },
      WELCOME_TICK(state) {
        if (!state.welcomeVisible) return
        state.welcomeRemaining -= 1
        if (state.welcomeRemaining <= 0) state.welcomeVisible = false
      }
    },
    actions: {
      RestoreIdentity(context) {
        if (pending !== null) return pending
        const attempt = ++generation
        stopWelcome(); clearToken(); context.commit('IDENTITY_BEGIN')
        let deadline
        const timeout = new Promise((resolve, reject) => {
          deadline = setTimeout(() => reject(new Error('身份核对超时，请重试')), 14000)
        })
        const work = (async () => {
          const code = await getCode()
          if (attempt !== generation) throw new Error('本次核对已结束')
          return login(code)
        })()
        pending = Promise.race([work, timeout]).then(result => {
          if (attempt !== generation) return false
          if (!result || typeof result.token !== 'string' || !/^w2e_app_[A-Za-z0-9_-]{43}$/.test(result.token)
              || !result.identity || typeof result.identity.publicNo !== 'string'
              || !/^No\.[1-9][0-9]*$/.test(result.identity.publicNo) || typeof result.newUser !== 'boolean'
              || typeof result.expiresAt !== 'string' || !Number.isFinite(Date.parse(result.expiresAt))) {
            throw new Error('身份服务响应格式错误，请重试')
          }
          // 只持久化凭证；编号与是否新用户均来自本次服务端确认，不以缓存推断。
          saveToken(result.token)
          context.commit('IDENTITY_READY', result)
          return true
        }).catch(error => {
          if (attempt === generation) {
            generation += 1
            clearToken()
            context.commit('IDENTITY_ERROR', error.message)
          }
          return false
        }).finally(() => { clearTimeout(deadline); pending = null })
        return pending
      },
      SetForeground(context, value) {
        context.commit('FOREGROUND', value)
        if (value) startWelcome(context)
        else stopWelcome()
      },
      PresentWelcome(context, { owner, visible }) {
        // 只有实际显示弹层的页面拥有计时权；深链到关于页时不会在不可见处倒计时。
        if (visible) {
          context.commit('WELCOME_OWNER', owner)
          startWelcome(context)
        } else if (context.state.welcomeOwner === owner) {
          context.commit('WELCOME_OWNER', null)
          stopWelcome()
        }
      },
      CloseWelcome(context) { stopWelcome(); context.commit('WELCOME_CLOSE') },
      IdentityExpired(context) {
        // 启动核对期间的失败由当前请求处理，不重复创建恢复链。
        if (context.state.status === 'ready') return context.dispatch('RestoreIdentity')
      }
    }
  }
}

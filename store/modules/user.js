import config from '@/config'
import storage from '@/utils/storage'
import constant from '@/utils/constant'
import { isHttp, isEmpty } from "@/utils/validate"
import { login, logout, getInfo } from '@/api/login'
import { getToken, setToken, removeToken } from '@/utils/auth'
import defAva from '@/static/images/profile.jpg'

const baseUrl = config.baseUrl

const user = {
  state: {
    token: getToken(),
    id: storage.get(constant.id),
    name: storage.get(constant.name),
    avatar: storage.get(constant.avatar),
    roles: storage.get(constant.roles),
    permissions: storage.get(constant.permissions)
  },

  mutations: {
    SET_TOKEN: (state, token) => {
      state.token = token
    },
    SET_ID: (state, id) => {
      state.id = id
      storage.set(constant.id, id)
    },
    SET_NAME: (state, name) => {
      state.name = name
      storage.set(constant.name, name)
    },
    SET_AVATAR: (state, avatar) => {
      state.avatar = avatar
      storage.set(constant.avatar, avatar)
    },
    SET_ROLES: (state, roles) => {
      state.roles = roles
      storage.set(constant.roles, roles)
    },
    SET_PERMISSIONS: (state, permissions) => {
      state.permissions = permissions
      storage.set(constant.permissions, permissions)
    }
  },

  actions: {
    // 登录
    Login({ commit }, userInfo) {
      const username = userInfo.username.trim()
      const password = userInfo.password
      const code = userInfo.code
      const uuid = userInfo.uuid
      return new Promise((resolve, reject) => {
        login(username, password, code, uuid).then(res => {
          if (typeof res.token !== 'string' || res.token.length === 0) {
            throw new Error('登录响应缺少有效令牌')
          }
          setToken(res.token)
          commit('SET_TOKEN', res.token)
          resolve()
        }).catch(error => {
          reject(error)
        })
      })
    },

    // 获取用户信息
    GetInfo({ commit, state }) {
      return new Promise((resolve, reject) => {
        getInfo().then(res => {
          const user = res.user
          if (!user || typeof user.userId !== 'number' || typeof user.userName !== 'string'
              || (user.avatar != null && typeof user.avatar !== 'string')
              || !Array.isArray(res.roles) || !Array.isArray(res.permissions)) {
            throw new Error('用户信息响应格式错误')
          }
          // 后端头像允许为空或不返回；无头像时展示本地默认图。
          let avatar = defAva
          if (!isEmpty(user.avatar)) {
            avatar = isHttp(user.avatar) ? user.avatar : baseUrl + user.avatar
          }
          commit('SET_ROLES', res.roles)
          commit('SET_PERMISSIONS', res.permissions)
          commit('SET_ID', user.userId)
          commit('SET_NAME', user.userName)
          commit('SET_AVATAR', avatar)
          resolve(res)
        }).catch(error => {
          reject(error)
        })
      })
    },

    // 退出系统
    ClearSession({ commit }) {
      commit('SET_TOKEN', '')
      commit('SET_ID', '')
      commit('SET_NAME', '')
      commit('SET_AVATAR', '')
      commit('SET_ROLES', [])
      commit('SET_PERMISSIONS', [])
      removeToken()
      storage.clean()
    },

    // 服务端退出失败也必须清理本机身份。
    async LogOut({ dispatch }) {
      try {
        await logout()
      } finally {
        await dispatch('ClearSession')
      }
    }
  }
}

export default user

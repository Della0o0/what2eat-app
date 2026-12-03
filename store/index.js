import Vue from 'vue'
import Vuex from 'vuex'
import user from '@/store/modules/user'
import meals from '@/store/modules/meals'
import getters from './getters'

Vue.use(Vuex)

const store = new Vuex.Store({
  modules: {
    user, meals
  },
  getters
})

export default store

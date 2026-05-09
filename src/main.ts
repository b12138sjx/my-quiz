import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import 'vant/lib/index.css'
import 'virtual:uno.css'
import './style.css'
import App from './App.vue'

import Lobby from '@/pages/Lobby.vue'
import Start from '@/pages/Start.vue'
import Question from '@/pages/Question.vue'
import Result from '@/pages/Result.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'lobby', component: Lobby },
    { path: '/q/:id', name: 'start', component: Start },
    { path: '/q/:id/question', name: 'question', component: Question },
    { path: '/q/:id/result', name: 'result', component: Result },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

const pinia = createPinia()
const app = createApp(App)
app.use(pinia)
app.use(router)
app.mount('#app')

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuizStore } from '@/stores/quiz'

const router = useRouter()
const route = useRoute()
const store = useQuizStore()

const quizId = computed(() => String(route.params.id ?? ''))

// 加载失败则回到大厅
if (!store.loadQuiz(quizId.value)) {
  router.replace('/')
}

function onStart() {
  store.startQuiz(quizId.value)
  router.push(`/q/${quizId.value}/question`)
}

function backToLobby() {
  router.replace('/')
}
</script>

<template>
  <div v-if="store.quiz" class="start-page" :style="{ background: store.quiz.bgGradient }">
    <!-- 装饰圆圈 -->
    <div class="circle circle-1" />
    <div class="circle circle-2" />
    <div class="circle circle-3" />

    <button class="lobby-btn" @click="backToLobby">‹ 题库</button>

    <div class="content">
      <!-- 封面图标 -->
      <div class="cover-icon">{{ store.quiz.cover }}</div>

      <!-- 标题 -->
      <h1 class="title">{{ store.quiz.title }}</h1>
      <p class="subtitle">{{ store.quiz.subtitle }}</p>

      <!-- 信息栏 -->
      <div class="info-bar">
        <div class="info-item">
          <span class="info-icon">📝</span>
          <span>{{ store.quiz.questions.length }} 道题</span>
        </div>
        <div class="divider" />
        <div class="info-item">
          <span class="info-icon">⏱️</span>
          <span>约 {{ Math.max(2, Math.round(store.quiz.questions.length * 0.2)) }} 分钟</span>
        </div>
        <div class="divider" />
        <div class="info-item">
          <span class="info-icon">🎯</span>
          <span>{{ store.quiz.results.length }} 种结果</span>
        </div>
      </div>

      <!-- 开始按钮 -->
      <button class="start-btn" @click="onStart">
        开始测试
        <span class="btn-arrow">→</span>
      </button>

      <p class="tip">认真选，答案才更准</p>
    </div>
  </div>
</template>

<style scoped>
.start-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.lobby-btn {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 2;
  background: rgba(255,255,255,0.18);
  border: 1px solid rgba(255,255,255,0.28);
  color: #fff;
  font-size: 13px;
  padding: 6px 14px;
  border-radius: 99px;
  cursor: pointer;
  backdrop-filter: blur(6px);
}

.lobby-btn:active { transform: scale(0.96); }

/* 背景装饰圆 */
.circle {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}
.circle-1 { width: 300px; height: 300px; top: -80px; right: -80px; }
.circle-2 { width: 200px; height: 200px; bottom: 60px; left: -60px; }
.circle-3 { width: 120px; height: 120px; top: 40%; left: 70%; }

.content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 24px;
  text-align: center;
  max-width: 420px;
  width: 100%;
}

.cover-icon {
  font-size: 80px;
  margin-bottom: 24px;
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-12px); }
}

.title {
  color: #fff;
  font-size: 28px;
  font-weight: 800;
  margin: 0 0 12px;
  line-height: 1.3;
  text-shadow: 0 2px 12px rgba(0,0,0,0.15);
}

.subtitle {
  color: rgba(255,255,255,0.85);
  font-size: 15px;
  margin: 0 0 32px;
}

.info-bar {
  display: flex;
  align-items: center;
  background: rgba(255,255,255,0.18);
  backdrop-filter: blur(10px);
  border-radius: 50px;
  padding: 12px 20px;
  gap: 14px;
  margin-bottom: 40px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(255,255,255,0.95);
  font-size: 13px;
  font-weight: 500;
}

.info-icon { font-size: 16px; }

.divider {
  width: 1px;
  height: 16px;
  background: rgba(255,255,255,0.3);
}

.start-btn {
  width: 100%;
  max-width: 280px;
  padding: 18px 32px;
  background: #fff;
  color: #764ba2;
  border: none;
  border-radius: 50px;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.2);
  transition: transform 0.2s, box-shadow 0.2s;
  margin-bottom: 20px;
}

.start-btn:active {
  transform: scale(0.97);
  box-shadow: 0 4px 16px rgba(0,0,0,0.2);
}

.btn-arrow {
  font-size: 20px;
  transition: transform 0.2s;
}

.start-btn:hover .btn-arrow {
  transform: translateX(4px);
}

.tip {
  color: rgba(255,255,255,0.75);
  font-size: 13px;
  margin: 0;
}
</style>

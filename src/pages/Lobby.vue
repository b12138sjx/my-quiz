<script setup lang="ts">
import { useRouter } from 'vue-router'
import { listQuizzes } from '@/quizzes'

const router = useRouter()
const quizzes = listQuizzes()

function pick(id: string) {
  router.push(`/q/${id}`)
}
</script>

<template>
  <div class="lobby">
    <!-- 顶部装饰 -->
    <div class="hero">
      <div class="hero-emoji">✨</div>
      <h1 class="hero-title">趣味测评馆</h1>
      <p class="hero-subtitle">挑一套测一测，认识一下此刻的自己</p>
    </div>

    <!-- 题库卡片列表 -->
    <div class="quiz-list">
      <button
        v-for="(q, idx) in quizzes"
        :key="q.id"
        class="quiz-card"
        :style="{ background: q.bgGradient, animationDelay: `${idx * 60}ms` }"
        @click="pick(q.id)"
      >
        <div class="card-cover">{{ q.cover }}</div>
        <div class="card-body">
          <div class="card-title">{{ q.title }}</div>
          <div class="card-subtitle">{{ q.subtitle }}</div>
          <div class="card-meta">
            <span>📝 {{ q.questionCount }} 题</span>
            <span class="dot">·</span>
            <span>🎯 {{ q.resultCount }} 种结果</span>
          </div>
        </div>
        <div class="card-arrow">→</div>
      </button>
    </div>

    <p class="footer-tip">更多题库正在路上 · 已上线 {{ quizzes.length }} 套</p>
  </div>
</template>

<style scoped>
.lobby {
  min-height: 100vh;
  background: linear-gradient(180deg, #faf7ff 0%, #fff5f8 100%);
  padding: 32px 18px 40px;
  display: flex;
  flex-direction: column;
}

.hero {
  text-align: center;
  margin-bottom: 28px;
}

.hero-emoji {
  font-size: 56px;
  margin-bottom: 8px;
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

.hero-title {
  font-size: 26px;
  font-weight: 800;
  color: #2d1b69;
  margin: 0 0 6px;
  letter-spacing: 1px;
}

.hero-subtitle {
  font-size: 14px;
  color: #8a7caf;
  margin: 0;
}

.quiz-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 480px;
  width: 100%;
  margin: 0 auto;
}

.quiz-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 18px 18px 16px;
  border-radius: 22px;
  border: none;
  text-align: left;
  cursor: pointer;
  color: #fff;
  box-shadow: 0 8px 28px rgba(76, 39, 110, 0.18);
  transition: transform 0.2s, box-shadow 0.2s;
  overflow: hidden;
  opacity: 0;
  animation: rise 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes rise {
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
}

.quiz-card:active {
  transform: scale(0.98);
  box-shadow: 0 4px 14px rgba(76, 39, 110, 0.18);
}

.quiz-card::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(120% 80% at 110% -10%, rgba(255,255,255,0.32), transparent 60%);
  pointer-events: none;
}

.card-cover {
  width: 56px;
  height: 56px;
  border-radius: 18px;
  background: rgba(255,255,255,0.22);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
  flex-shrink: 0;
}

.card-body {
  flex: 1;
  min-width: 0;
}

.card-title {
  font-size: 17px;
  font-weight: 800;
  margin-bottom: 4px;
  text-shadow: 0 1px 6px rgba(0,0,0,0.12);
}

.card-subtitle {
  font-size: 12.5px;
  color: rgba(255,255,255,0.85);
  line-height: 1.4;
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-meta {
  font-size: 12px;
  color: rgba(255,255,255,0.85);
  display: flex;
  align-items: center;
  gap: 6px;
}

.card-meta .dot {
  opacity: 0.7;
}

.card-arrow {
  font-size: 24px;
  font-weight: 700;
  color: rgba(255,255,255,0.95);
  flex-shrink: 0;
}

.footer-tip {
  margin: 32px auto 0;
  text-align: center;
  font-size: 12px;
  color: #aa9bcd;
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuizStore } from '@/stores/quiz'
import type { Option } from '@/engine/scorer'

const router = useRouter()
const route = useRoute()
const store = useQuizStore()

const quizId = computed(() => String(route.params.id ?? ''))

// 没题库或题库 id 不匹配，回到大厅
if (!store.quiz || store.quiz.id !== quizId.value) {
  if (!store.loadQuiz(quizId.value)) {
    router.replace('/')
  } else {
    // 如果是直接从 URL 进入答题页，先回到 Start 让用户看到说明
    router.replace(`/q/${quizId.value}`)
  }
}

const currentQ = computed(() => store.quiz?.questions[store.currentIndex])
const selected = ref<number | null>(null)
const animating = ref(false)

async function choose(option: Option, idx: number) {
  if (animating.value) return
  selected.value = idx
  animating.value = true

  await delay(380)

  store.answer(option)
  selected.value = null
  animating.value = false

  if (store.isFinished()) {
    router.push(`/q/${quizId.value}/result`)
  }
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

const progressPercent = computed(() => store.progress)
</script>

<template>
  <div v-if="store.quiz && currentQ" class="question-page">
    <!-- 顶部进度栏 -->
    <div class="header">
      <button class="back-btn" @click="router.replace(`/q/${quizId}`)">‹</button>
      <div class="progress-wrap">
        <div class="progress-bar">
          <div
            class="progress-fill"
            :style="{ width: progressPercent + '%' }"
          />
        </div>
        <span class="progress-text">
          {{ store.currentIndex + 1 }} / {{ store.quiz.questions.length }}
        </span>
      </div>
    </div>

    <!-- 题目卡片 -->
    <div class="question-container">
      <Transition name="slide-up" mode="out-in">
        <div :key="currentQ.id" class="question-card">
          <!-- 题号 -->
          <div class="q-number">Q{{ store.currentIndex + 1 }}</div>

          <!-- 题目文字 -->
          <h2 class="q-text">{{ currentQ.text }}</h2>

          <!-- 选项列表 -->
          <div class="options">
            <button
              v-for="(opt, idx) in currentQ.options"
              :key="idx"
              class="option-btn"
              :class="{ selected: selected === idx }"
              @click="choose(opt, idx)"
            >
              <span class="option-letter">{{ String.fromCharCode(65 + idx) }}</span>
              <span class="option-text">{{ opt.text }}</span>
              <span class="option-check">✓</span>
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.question-page {
  min-height: 100vh;
  background: #f5f3ff;
  display: flex;
  flex-direction: column;
}

/* 顶部头部 */
.header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  background: #fff;
  box-shadow: 0 1px 8px rgba(0,0,0,0.06);
  position: sticky;
  top: 0;
  z-index: 10;
}

.back-btn {
  background: none;
  border: none;
  font-size: 28px;
  color: #764ba2;
  cursor: pointer;
  padding: 0 8px 0 0;
  line-height: 1;
}

.progress-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
}

.progress-bar {
  flex: 1;
  height: 8px;
  background: #e8e0f5;
  border-radius: 99px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #ff6b9d, #764ba2);
  border-radius: 99px;
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.progress-text {
  font-size: 13px;
  color: #9784c0;
  font-weight: 600;
  min-width: 44px;
  text-align: right;
}

/* 题目容器 */
.question-container {
  flex: 1;
  display: flex;
  align-items: flex-start;
  padding: 24px 20px 40px;
}

.question-card {
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
}

.q-number {
  display: inline-block;
  background: linear-gradient(135deg, #ff6b9d, #764ba2);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 99px;
  margin-bottom: 16px;
  letter-spacing: 1px;
}

.q-text {
  font-size: 22px;
  font-weight: 700;
  color: #2d1b69;
  line-height: 1.5;
  margin: 0 0 28px;
}

/* 选项 */
.options {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.option-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  background: #fff;
  border: 2px solid #e8e0f5;
  border-radius: 16px;
  padding: 16px 18px;
  cursor: pointer;
  text-align: left;
  transition: all 0.2s;
  position: relative;
  overflow: hidden;
}

.option-btn::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, #ff6b9d15, #764ba215);
  opacity: 0;
  transition: opacity 0.2s;
}

.option-btn:active::before { opacity: 1; }

.option-btn.selected {
  border-color: #764ba2;
  background: linear-gradient(135deg, #ff6b9d10, #764ba215);
  transform: scale(0.99);
}

.option-letter {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #f0ebff;
  color: #764ba2;
  font-size: 13px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.2s;
}

.option-btn.selected .option-letter {
  background: #764ba2;
  color: #fff;
}

.option-text {
  flex: 1;
  font-size: 15px;
  color: #3d2c6e;
  font-weight: 500;
  line-height: 1.5;
}

.option-check {
  font-size: 16px;
  color: #764ba2;
  opacity: 0;
  transition: opacity 0.2s;
}

.option-btn.selected .option-check { opacity: 1; }

/* 题目切换动画 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s ease;
}
.slide-up-enter-from {
  opacity: 0;
  transform: translateY(20px);
}
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(-20px);
}
</style>

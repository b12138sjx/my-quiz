import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { CalcOutcome, Option, Quiz } from '@/engine/scorer'
import { calcResult } from '@/engine/scorer'
import { getQuiz } from '@/quizzes'

export const useQuizStore = defineStore('quiz', () => {
  const quiz = ref<Quiz | null>(null)
  const currentIndex = ref(0)
  const answers = ref<Option[]>([])
  const outcome = ref<CalcOutcome | null>(null)

  // 支付状态：记录已支付的题库 id，避免重复支付
  const paidQuizId = ref<string | null>(null)

  function markPaid(id: string) {
    paidQuizId.value = id
  }

  // 加载题库（不会自动重置进度，由 startQuiz 控制）
  function loadQuiz(id: string): boolean {
    const q = getQuiz(id)
    if (!q) return false
    if (quiz.value?.id !== q.id) {
      quiz.value = q
      currentIndex.value = 0
      answers.value = []
      outcome.value = null
    }
    return true
  }

  // 显式重新开始当前题库
  function startQuiz(id?: string) {
    if (id) {
      const q = getQuiz(id)
      if (q) quiz.value = q
    }
    currentIndex.value = 0
    answers.value = []
    outcome.value = null
  }

  function answer(option: Option) {
    if (!quiz.value) return
    answers.value.push(option)
    if (currentIndex.value < quiz.value.questions.length - 1) {
      currentIndex.value++
    } else {
      outcome.value = calcResult(answers.value, quiz.value)
    }
  }

  function isFinished(): boolean {
    return !!quiz.value && answers.value.length >= quiz.value.questions.length
  }

  const progress = computed(() => {
    if (!quiz.value) return 0
    return Math.round((currentIndex.value / quiz.value.questions.length) * 100)
  })

  // 兼容老代码使用的 result 字段
  const result = computed(() => outcome.value?.result ?? null)

  return {
    quiz,
    currentIndex,
    answers,
    outcome,
    result,
    paidQuizId,
    loadQuiz,
    startQuiz,
    answer,
    isFinished,
    markPaid,
    progress,
  }
})

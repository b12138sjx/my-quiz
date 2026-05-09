// 题库注册表：未来要新增题库时，只需写一份 JSON，再在这里 import 并加进数组即可

import type { Quiz } from '@/engine/scorer'
import relationship from './relationship.json'
import career from './career.json'
import personality from './personality.json'

// 题库列表的展示顺序 = 数组顺序
// 注：因为 TS 把 JSON 中的二维数组推断成 string[][]，但 Quiz.dimensions 是 [string, string][]，
// 这里通过 unknown 做一次强转，由 JSON schema 自身保证维度对的元素数量。
const QUIZZES: Quiz[] = [
  relationship as unknown as Quiz,
  career as unknown as Quiz,
  personality as unknown as Quiz,
]

const byId: Record<string, Quiz> = Object.fromEntries(
  QUIZZES.map((q) => [q.id, q])
)

// 在大厅页用的精简描述
export interface QuizManifestItem {
  id: string
  title: string
  subtitle: string
  cover: string
  bgGradient: string
  questionCount: number
  resultCount: number
}

export const quizManifest: QuizManifestItem[] = QUIZZES.map((q) => ({
  id: q.id,
  title: q.title,
  subtitle: q.subtitle,
  cover: q.cover,
  bgGradient: q.bgGradient,
  questionCount: q.questions.length,
  resultCount: q.results.length,
}))

export function getQuiz(id: string): Quiz | undefined {
  return byId[id]
}

export function listQuizzes(): QuizManifestItem[] {
  return quizManifest
}

export const DEFAULT_QUIZ_ID = QUIZZES[0]?.id ?? 'relationship'

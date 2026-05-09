// 通用评分引擎：支持任意维度对、自定义分隔符、平分策略，可被任何题库复用

export type ScoreMap = Record<string, number>

// 选项的打分既支持对象写法 { A: 1, H: 1 }，也支持简写数组 ["A", "H"]
export type OptionScores = ScoreMap | string[]

export interface Option {
  text: string
  scores: OptionScores
}

export interface Question {
  id: number
  text: string
  options: Option[]
}

// 单个维度标签的元信息（用于结果页深度解读）
export interface DimensionMeta {
  name: string
  desc?: string
  strength?: string
  risk?: string
  tip?: string
}

export interface QuizResult {
  id: string
  title: string
  subtitle: string
  description: string
  tags: string[]
  color: string
  // 以下为可选的扩展字段，新题库可以提供更丰富的结果内容
  advice?: string
  oneLiner?: string
  famous?: string
  fitJobs?: string[]
  unfitJobs?: string[]
}

export interface Quiz {
  id: string
  title: string
  subtitle: string
  cover: string
  bgGradient: string
  // 维度对组配置；每对里前者与后者互斥取分高的一个
  // 不传则使用 MBTI 默认 [E,I][S,N][T,F][J,P]，向下兼容旧题库
  dimensions?: [string, string][]
  // 平分时取哪一侧。默认 "second"（更保守的一侧）。
  // 也可以传与 dimensions 等长的数组，对每对维度独立指定平分时取哪个标签，例如 ["D","R","X","S","G"]
  tieBreaker?: 'first' | 'second' | string[]
  // 结果 ID 的拼接分隔符，例如 "-"；默认空字符串
  resultIdSeparator?: string
  // 标签 → 元信息映射，用于在结果页展示每个维度的优势/风险/建议
  dimensionsMeta?: Record<string, DimensionMeta>
  questions: Question[]
  results: QuizResult[]
}

// 把 OptionScores 标准化成 Record<string, number>
export function normalizeScores(scores: OptionScores): ScoreMap {
  if (Array.isArray(scores)) {
    const map: ScoreMap = {}
    for (const tag of scores) map[tag] = (map[tag] ?? 0) + 1
    return map
  }
  return scores
}

// 默认维度（向后兼容 MBTI 题库）
const DEFAULT_DIMENSIONS: [string, string][] = [
  ['E', 'I'],
  ['S', 'N'],
  ['T', 'F'],
  ['J', 'P'],
]

export interface CalcOutcome {
  resultId: string
  idParts: string[]
  totals: ScoreMap
  result: QuizResult
}

export function calcResult(answers: Option[], quiz: Quiz): CalcOutcome {
  const dims = quiz.dimensions ?? DEFAULT_DIMENSIONS
  const tie = quiz.tieBreaker ?? 'second'
  const sep = quiz.resultIdSeparator ?? ''

  // 1. 聚合所有答案的分数
  const totals: ScoreMap = {}
  for (const opt of answers) {
    const map = normalizeScores(opt.scores)
    for (const [k, v] of Object.entries(map)) {
      totals[k] = (totals[k] ?? 0) + v
    }
  }

  // 2. 每对维度取胜者
  const idParts = dims.map(([a, b], i) => {
    const va = totals[a] ?? 0
    const vb = totals[b] ?? 0
    if (va > vb) return a
    if (vb > va) return b
    if (Array.isArray(tie)) return tie[i] ?? b
    return tie === 'first' ? a : b
  })
  const resultId = idParts.join(sep)

  // 3. 优先精确匹配；找不到时做最小汉明距离的模糊匹配
  let result = quiz.results.find((r) => r.id === resultId)
  if (!result) {
    let best = quiz.results[0]
    let minDiff = Infinity
    for (const r of quiz.results) {
      const parts = sep ? r.id.split(sep) : r.id.split('')
      let diff = 0
      for (let i = 0; i < idParts.length; i++) {
        if (parts[i] !== idParts[i]) diff++
      }
      if (diff < minDiff) {
        minDiff = diff
        best = r
      }
    }
    result = best
  }

  return { resultId, idParts, totals, result }
}

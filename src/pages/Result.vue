<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuizStore } from '@/stores/quiz'
import type { DimensionMeta } from '@/engine/scorer'

const router = useRouter()
const route = useRoute()
const store = useQuizStore()

const quizId = computed(() => String(route.params.id ?? ''))

// 没结果就回到对应的开始页
if (!store.result || !store.quiz || store.quiz.id !== quizId.value) {
  router.replace(`/q/${quizId.value}`)
}

// 未支付则跳回支付页（防止直接通过 URL 绕过支付墙）
if (store.result && store.quiz && store.paidQuizId !== quizId.value) {
  router.replace(`/q/${quizId.value}/pay`)
}

const result = computed(() => store.result!)
const quiz = computed(() => store.quiz!)
const idParts = computed(() => store.outcome?.idParts ?? [])
const totals = computed(() => store.outcome?.totals ?? {})

const meta = computed<DimensionMeta[]>(() =>
  idParts.value
    .map((code: string) => quiz.value.dimensionsMeta?.[code])
    .filter((m: DimensionMeta | undefined): m is DimensionMeta => !!m)
)

// 用于背景色
const accent = computed(() => result.value.color)

// 维度对得分（用于呈现"在每对维度上的倾向程度"）
const axisStats = computed(() => {
  const dims: [string, string][] = quiz.value.dimensions ?? []
  return dims.map(([a, b]: [string, string]) => {
    const va = totals.value[a] ?? 0
    const vb = totals.value[b] ?? 0
    const sum = va + vb || 1
    const idx = dims.findIndex(([x]: [string, string]) => x === a)
    const winner = idParts.value[idx] ?? a
    return {
      a,
      b,
      va,
      vb,
      ratioA: Math.round((va / sum) * 100),
      ratioB: Math.round((vb / sum) * 100),
      winner,
      nameA: quiz.value.dimensionsMeta?.[a]?.name ?? a,
      nameB: quiz.value.dimensionsMeta?.[b]?.name ?? b,
    }
  })
})

const showContent = ref(false)
const copied = ref(false)
const showAllResults = ref(false)

// 默认显示当前结果 + 5 个其他类型，类型多时折叠剩余
const visibleResults = computed(() => {
  if (showAllResults.value) return quiz.value.results
  if (quiz.value.results.length <= 6) return quiz.value.results
  const cur = quiz.value.results.filter((r) => r.id === result.value.id)
  const others = quiz.value.results.filter((r) => r.id !== result.value.id).slice(0, 5)
  return [...cur, ...others]
})

onMounted(() => {
  setTimeout(() => (showContent.value = true), 80)
})

function retry() {
  store.startQuiz(quizId.value)
  router.push(`/q/${quizId.value}`)
}

function backToLobby() {
  router.push('/')
}

async function share() {
  const r = result.value
  const text = `我的「${quiz.value.title}」结果是 ${r.id}「${r.title}」 — ${r.subtitle}，你也来测一测？`
  try {
    await navigator.clipboard.writeText(text + '\n' + location.href)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    alert(text)
  }
}
</script>

<template>
  <div v-if="store.result && store.quiz" class="result-page">
    <!-- 渐变背景 -->
    <div class="confetti-bg" :style="{ background: `linear-gradient(160deg, ${accent}33 0%, #f5f3ff 60%)` }" />

    <div class="container" :class="{ visible: showContent }">
      <!-- 结果卡片 -->
      <div class="result-card">
        <!-- 顶部色块 -->
        <div class="card-header" :style="{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }">
          <div class="result-icon">{{ quiz.cover }}</div>
          <div class="result-label">你的类型代码</div>
          <div class="result-id">{{ result.id }}</div>
        </div>

        <!-- 内容区 -->
        <div class="card-body">
          <h1 class="result-title">{{ result.title }}</h1>
          <p class="result-subtitle">{{ result.subtitle }}</p>

          <!-- 标签 -->
          <div class="tags">
            <span
              v-for="tag in result.tags"
              :key="tag"
              class="tag"
              :style="{ borderColor: accent, color: accent }"
            >
              {{ tag }}
            </span>
          </div>

          <!-- 描述 -->
          <p class="description">{{ result.description }}</p>

          <!-- 名人参考（仅当题库提供时显示） -->
          <div v-if="result.famous" class="famous">
            <span class="famous-icon">🎭</span>
            <span>同类型名人：<strong>{{ result.famous }}</strong></span>
          </div>
        </div>
      </div>

      <!-- 维度倾向条 -->
      <section v-if="axisStats.length" class="block">
        <h3 class="block-title">📊 你在每个维度上的倾向</h3>
        <div class="axis-list">
          <div v-for="ax in axisStats" :key="ax.a + ax.b" class="axis-item">
            <div class="axis-header">
              <span :class="['axis-side', { active: ax.winner === ax.a }]">
                {{ ax.nameA }}
                <em>{{ ax.ratioA }}%</em>
              </span>
              <span :class="['axis-side right', { active: ax.winner === ax.b }]">
                <em>{{ ax.ratioB }}%</em>
                {{ ax.nameB }}
              </span>
            </div>
            <div class="axis-bar">
              <div class="axis-fill left" :style="{ width: ax.ratioA + '%', background: accent }" />
              <div class="axis-fill right" :style="{ width: ax.ratioB + '%' }" />
            </div>
          </div>
        </div>
      </section>

      <!-- 维度解读：优势 / 风险 / 建议 -->
      <section v-if="meta.length" class="block">
        <h3 class="block-title">🪞 你的关键特质拆解</h3>
        <div class="meta-list">
          <div v-for="m in meta" :key="m.name" class="meta-card">
            <div class="meta-name" :style="{ color: accent }">{{ m.name }}</div>
            <p v-if="m.desc" class="meta-desc">{{ m.desc }}</p>
            <div v-if="m.strength" class="meta-row">
              <span class="meta-label good">优势</span>
              <span>{{ m.strength }}</span>
            </div>
            <div v-if="m.risk" class="meta-row">
              <span class="meta-label warn">注意</span>
              <span>{{ m.risk }}</span>
            </div>
            <div v-if="m.tip" class="meta-row">
              <span class="meta-label tip">建议</span>
              <span>{{ m.tip }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 适合职业 / 不适合职业（仅当题库提供） -->
      <section v-if="result.fitJobs && result.fitJobs.length" class="block">
        <h3 class="block-title">🎯 适合你的职业方向</h3>
        <div class="job-grid">
          <span
            v-for="job in result.fitJobs"
            :key="job"
            class="job-chip fit"
            :style="{ borderColor: accent, color: accent }"
          >{{ job }}</span>
        </div>
      </section>

      <section v-if="result.unfitJobs && result.unfitJobs.length" class="block">
        <h3 class="block-title">🚫 不太适合你的工作</h3>
        <div class="job-grid">
          <span
            v-for="job in result.unfitJobs"
            :key="job"
            class="job-chip unfit"
          >{{ job }}</span>
        </div>
      </section>

      <!-- 行动建议 -->
      <section v-if="result.advice" class="block">
        <h3 class="block-title">💡 给你的行动建议</h3>
        <p class="advice-text">{{ result.advice }}</p>
      </section>

      <!-- 推荐说出口的一句话 -->
      <section v-if="result.oneLiner" class="block one-liner">
        <h3 class="block-title">💬 你可以这样说</h3>
        <blockquote :style="{ borderLeftColor: accent }">{{ result.oneLiner }}</blockquote>
      </section>

      <!-- 操作按钮 -->
      <div class="actions">
        <button class="btn btn-share" :style="{ background: accent }" @click="share">
          {{ copied ? '✅ 已复制链接' : '🔗 分享给朋友' }}
        </button>
        <div class="actions-row">
          <button class="btn btn-retry" @click="retry">🔄 再测一次</button>
          <button class="btn btn-retry" @click="backToLobby">🧭 换一套</button>
        </div>
      </div>

      <!-- 其他结果预览 -->
      <div class="other-results">
        <div class="other-head">
          <p class="other-title">所有 {{ quiz.results.length }} 种类型</p>
          <button
            v-if="quiz.results.length > 6"
            class="other-toggle"
            @click="showAllResults = !showAllResults"
          >
            {{ showAllResults ? '收起 ▴' : '展开全部 ▾' }}
          </button>
        </div>
        <div class="other-list">
          <div
            v-for="r in visibleResults"
            :key="r.id"
            class="other-item"
            :class="{ current: r.id === result.id }"
            :style="{ borderLeftColor: r.color }"
          >
            <span class="other-id" :style="{ color: r.color }">{{ r.id }}</span>
            <span class="other-name">{{ r.title }}</span>
          </div>
        </div>
      </div>

      <p class="disclaimer">本测评结果仅供娱乐和自我觉察参考，并非绝对结论 ❤️</p>
    </div>
  </div>
</template>

<style scoped>
.result-page {
  min-height: 100vh;
  position: relative;
  padding-bottom: 40px;
}

.confetti-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
}

.container {
  position: relative;
  z-index: 1;
  max-width: 480px;
  margin: 0 auto;
  padding: 20px 16px;
  opacity: 0;
  transform: translateY(24px);
  transition: all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.container.visible {
  opacity: 1;
  transform: translateY(0);
}

/* 结果卡片 */
.result-card {
  background: #fff;
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 12px 40px rgba(0,0,0,0.1);
  margin-bottom: 18px;
}

.card-header {
  padding: 32px 24px 24px;
  text-align: center;
  color: #fff;
}

.result-icon {
  font-size: 56px;
  margin-bottom: 12px;
  animation: bounce 1s ease 0.3s both;
}

@keyframes bounce {
  0% { transform: scale(0); opacity: 0; }
  60% { transform: scale(1.15); }
  100% { transform: scale(1); opacity: 1; }
}

.result-label {
  font-size: 12px;
  opacity: 0.85;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin-bottom: 8px;
}

.result-id {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: 4px;
}

.card-body { padding: 24px; }

.result-title {
  font-size: 24px;
  font-weight: 800;
  color: #1a1a2e;
  margin: 0 0 6px;
}

.result-subtitle {
  font-size: 14px;
  color: #9784c0;
  margin: 0 0 16px;
  font-weight: 500;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.tag {
  padding: 4px 12px;
  border: 1.5px solid;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  background: transparent;
}

.description {
  font-size: 14px;
  color: #4a4060;
  line-height: 1.8;
  margin: 0 0 16px;
}

.famous {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #f5f3ff;
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 13px;
  color: #5a4a8a;
}

.famous-icon { font-size: 18px; }

/* 通用区块 */
.block {
  background: #fff;
  border-radius: 20px;
  padding: 18px 18px 16px;
  box-shadow: 0 4px 16px rgba(76, 39, 110, 0.06);
  margin-bottom: 14px;
}

.block-title {
  font-size: 15px;
  font-weight: 700;
  color: #2d1b69;
  margin: 0 0 12px;
  letter-spacing: 0.5px;
}

/* 维度倾向条 */
.axis-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.axis-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.axis-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
  color: #6c5b8e;
  font-weight: 600;
}

.axis-side {
  opacity: 0.55;
  transition: opacity 0.2s;
  display: flex;
  align-items: center;
  gap: 6px;
}

.axis-side.active { opacity: 1; color: #2d1b69; }

.axis-side em {
  font-style: normal;
  font-weight: 800;
  font-size: 12px;
}

.axis-side.right { flex-direction: row; }

.axis-bar {
  position: relative;
  height: 8px;
  background: #f0ebff;
  border-radius: 99px;
  display: flex;
  overflow: hidden;
}

.axis-fill {
  height: 100%;
  transition: width 0.6s cubic-bezier(0.4,0,0.2,1);
}

.axis-fill.right {
  background: #cdb7f0;
}

/* 维度解读卡 */
.meta-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.meta-card {
  border: 1px solid #ece5fa;
  border-radius: 14px;
  padding: 12px 14px;
  background: #fbfaff;
}

.meta-name {
  font-size: 14px;
  font-weight: 800;
  margin-bottom: 4px;
}

.meta-desc {
  font-size: 12.5px;
  color: #6e5f93;
  margin: 0 0 8px;
  line-height: 1.5;
}

.meta-row {
  display: flex;
  gap: 8px;
  font-size: 13px;
  color: #4a4060;
  line-height: 1.6;
  margin-bottom: 4px;
}

.meta-row:last-child { margin-bottom: 0; }

.meta-label {
  flex-shrink: 0;
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 99px;
  height: 20px;
  line-height: 18px;
}
.meta-label.good { background: #e3fbe7; color: #1f8b3a; }
.meta-label.warn { background: #fff1e0; color: #c47100; }
.meta-label.tip  { background: #ece5ff; color: #5e3fc1; }

.advice-text {
  font-size: 14px;
  color: #4a4060;
  line-height: 1.8;
  margin: 0;
}

/* 适合 / 不适合职业 */
.job-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.job-chip {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 99px;
  font-size: 13px;
  font-weight: 600;
  border: 1.5px solid;
  background: #fff;
  line-height: 1.3;
}

.job-chip.fit { background: transparent; }

.job-chip.unfit {
  background: #fff5f3;
  border-color: #f3c2bc;
  color: #c0533f;
  text-decoration: line-through;
  text-decoration-color: rgba(192,83,63,0.45);
  text-decoration-thickness: 1.5px;
  text-underline-offset: 2px;
}

/* 推荐说出口的话 */
.one-liner blockquote {
  margin: 0;
  padding: 12px 14px;
  border-left: 4px solid;
  background: #faf6ff;
  border-radius: 8px;
  font-size: 14.5px;
  color: #2d1b69;
  font-weight: 600;
  line-height: 1.7;
}

/* 按钮 */
.actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 18px 0 18px;
}

.actions-row {
  display: flex;
  gap: 10px;
}

.actions-row .btn { flex: 1; }

.btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 50px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.btn:active { transform: scale(0.97); }

.btn-share {
  color: #fff;
  box-shadow: 0 6px 20px rgba(0,0,0,0.15);
}

.btn-retry {
  background: #fff;
  color: #764ba2;
  border: 2px solid #e8e0f5;
}

/* 其他结果 */
.other-results {
  background: #fff;
  border-radius: 20px;
  padding: 18px;
  box-shadow: 0 4px 16px rgba(76, 39, 110, 0.06);
}

.other-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin: 0 0 14px;
}

.other-title {
  font-size: 13px;
  color: #9784c0;
  font-weight: 700;
  margin: 0;
  letter-spacing: 0.5px;
}

.other-toggle {
  background: none;
  border: none;
  color: #764ba2;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  padding: 0;
}

.other-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.other-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  border-left: 3px solid;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background 0.2s;
}

.other-item.current {
  background: #f5f0ff;
  font-weight: 700;
}

.other-id {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1px;
}

.other-name {
  font-size: 12.5px;
  color: #5a4a8a;
}

.disclaimer {
  margin: 18px 0 0;
  text-align: center;
  font-size: 12px;
  color: #9784c0;
}
</style>

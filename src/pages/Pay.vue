<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuizStore } from '@/stores/quiz'

const router = useRouter()
const route = useRoute()
const store = useQuizStore()

const quizId = computed(() => String(route.params.id ?? ''))

// 没完成答题 → 回到答题
if (!store.isFinished()) {
  router.replace(`/q/${quizId.value}/question`)
}

// 已经支付过同一套题 → 直接进结果
if (store.paidQuizId === quizId.value) {
  router.replace(`/q/${quizId.value}/result`)
}

// ---------- 状态 ----------
type Step = 'idle' | 'creating' | 'waiting' | 'paid' | 'error'
const step = ref<Step>('idle')
const errorMsg = ref('')
const price = ref('5.00')
const outTradeNo = ref('')
const payUrl = ref('')
const qrcode = ref('')

// 是否为移动端微信/支付宝内置浏览器
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
const isWechat = /MicroMessenger/i.test(navigator.userAgent)
const isAlipay = /AlipayClient/i.test(navigator.userAgent)
// 内置浏览器提示文案，模板里用到（同时让两个变量被使用，避免 noUnusedLocals 报错）
const inAppHint = computed(() => {
  if (isWechat) return '已识别为微信浏览器'
  if (isAlipay) return '已识别为支付宝浏览器'
  return ''
})

// 轮询定时器
let pollTimer: ReturnType<typeof setInterval> | null = null
const POLL_INTERVAL = 3000 // 3秒
const MAX_POLLS = 60 // 最多等3分钟

let pollCount = 0

// ---------- 创建订单 ----------
async function createOrder() {
  step.value = 'creating'
  errorMsg.value = ''

  try {
    const resp = await fetch('/api/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quizId: quizId.value }),
    })
    const data = await resp.json()

    if (!resp.ok || data.error) {
      throw new Error(data.error ?? '创建订单失败')
    }

    outTradeNo.value = data.out_trade_no
    payUrl.value = data.payurl ?? ''
    qrcode.value = data.qrcode ?? ''
    price.value = data.price ?? '5.00'
    step.value = 'waiting'

    // 移动端直接跳转
    if (isMobile && payUrl.value) {
      window.location.href = payUrl.value
    }

    startPolling()
  } catch (e: unknown) {
    step.value = 'error'
    errorMsg.value = e instanceof Error ? e.message : '网络错误，请重试'
  }
}

// ---------- 轮询订单状态 ----------
function startPolling() {
  pollCount = 0
  pollTimer = setInterval(async () => {
    if (!outTradeNo.value) return
    pollCount++

    if (pollCount > MAX_POLLS) {
      stopPolling()
      step.value = 'error'
      errorMsg.value = '支付超时，请重新发起支付'
      return
    }

    try {
      const resp = await fetch(`/api/query-order?out_trade_no=${outTradeNo.value}`)
      const data = await resp.json()
      if (data.paid) {
        stopPolling()
        onPaySuccess()
      }
    } catch {
      // 轮询失败忽略，继续
    }
  }, POLL_INTERVAL)
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function onPaySuccess() {
  store.markPaid(quizId.value)
  step.value = 'paid'
  setTimeout(() => {
    router.replace(`/q/${quizId.value}/result`)
  }, 1200)
}

// 用户在移动端支付完成后回到页面时手动查询
async function checkPayment() {
  if (!outTradeNo.value) return
  try {
    const resp = await fetch(`/api/query-order?out_trade_no=${outTradeNo.value}`)
    const data = await resp.json()
    if (data.paid) {
      stopPolling()
      onPaySuccess()
    } else {
      errorMsg.value = '暂未检测到支付成功，稍等片刻或重新检查'
    }
  } catch {
    errorMsg.value = '查询失败，请稍后再试'
  }
}

onMounted(() => {
  // 如已有订单号（页面刷新）继续轮询
  if (outTradeNo.value && step.value === 'waiting') {
    startPolling()
  }
})

onBeforeUnmount(() => {
  stopPolling()
})

function retry() {
  outTradeNo.value = ''
  payUrl.value = ''
  qrcode.value = ''
  step.value = 'idle'
  errorMsg.value = ''
}

function backToQuiz() {
  router.replace(`/q/${quizId.value}`)
}
</script>

<template>
  <div class="pay-page">
    <div class="pay-card">
      <!-- 头部 -->
      <div class="pay-header">
        <div class="pay-icon">🔓</div>
        <h2 class="pay-title">解锁完整报告</h2>
        <p class="pay-desc">支付后即可查看你的专属测评结果</p>
      </div>

      <!-- 价格展示 -->
      <div class="price-block">
        <span class="price-label">¥</span>
        <span class="price-num">{{ price }}</span>
      </div>

      <!-- 价值说明 -->
      <ul class="value-list">
        <li>✅ 16维度专属类型报告</li>
        <li>✅ 每个维度的优势/注意/建议</li>
        <li>✅ 给你的行动建议 + 一句话表达</li>
      </ul>

      <!-- 等待支付 + 二维码 -->
      <div v-if="step === 'waiting'" class="qr-section">
        <div v-if="!isMobile && qrcode" class="qr-wrap">
          <img :src="qrcode" alt="支付二维码" class="qr-img" />
          <p class="qr-tip">请使用微信或支付宝扫码支付</p>
        </div>

        <div v-if="isMobile" class="mobile-pay-wrap">
          <p class="mobile-tip">已跳转至支付页面，支付成功后请点击下方按钮</p>
          <button class="btn btn-check" @click="checkPayment">✅ 我已支付完成</button>
          <a v-if="payUrl" :href="payUrl" class="btn btn-redirect">重新打开支付页</a>
        </div>

        <p class="waiting-hint">
          <span class="dot-loader" />
          等待支付确认中…
        </p>
      </div>

      <!-- 支付成功 -->
      <div v-if="step === 'paid'" class="paid-success">
        <div class="success-icon">🎉</div>
        <p>支付成功！正在跳转结果…</p>
      </div>

      <!-- 错误提示 -->
      <div v-if="step === 'error'" class="error-block">
        <p class="error-msg">{{ errorMsg }}</p>
        <button class="btn btn-primary" @click="retry">重新发起支付</button>
      </div>

      <!-- 操作按钮区 -->
      <div v-if="step === 'idle' || step === 'creating'" class="btn-area">
        <button
          class="btn btn-primary"
          :disabled="step === 'creating'"
          @click="createOrder"
        >
          <span v-if="step === 'creating'" class="dot-loader small" />
          <span v-else>立即支付 ¥{{ price }}</span>
        </button>
        <button class="btn btn-ghost" @click="backToQuiz">返回重新作答</button>
      </div>

      <!-- 已在等待时显示取消选项 -->
      <div v-if="step === 'waiting'" class="cancel-area">
        <button class="btn btn-ghost small" @click="retry">重新发起支付</button>
      </div>

      <p v-if="inAppHint" class="pay-note">{{ inAppHint }}</p>
      <p class="pay-note">支持微信支付 / 支付宝 · 安全加密传输</p>
    </div>
  </div>
</template>

<style scoped>
.pay-page {
  min-height: 100vh;
  background: linear-gradient(160deg, #ff9a9e33 0%, #f5f3ff 60%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}

.pay-card {
  background: #fff;
  border-radius: 28px;
  box-shadow: 0 16px 48px rgba(76, 39, 110, 0.12);
  padding: 32px 24px 28px;
  max-width: 380px;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
}

.pay-header {
  text-align: center;
  margin-bottom: 20px;
}

.pay-icon {
  font-size: 52px;
  margin-bottom: 10px;
  animation: bounce 0.8s ease;
}

@keyframes bounce {
  0% { transform: scale(0.5); opacity: 0; }
  60% { transform: scale(1.12); }
  100% { transform: scale(1); opacity: 1; }
}

.pay-title {
  font-size: 22px;
  font-weight: 800;
  color: #1a1a2e;
  margin: 0 0 6px;
}

.pay-desc {
  font-size: 13px;
  color: #9784c0;
  margin: 0;
}

.price-block {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-bottom: 16px;
}

.price-label {
  font-size: 22px;
  font-weight: 700;
  color: #FF4757;
}

.price-num {
  font-size: 48px;
  font-weight: 900;
  color: #FF4757;
  line-height: 1;
}

.value-list {
  list-style: none;
  padding: 0;
  margin: 0 0 24px;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.value-list li {
  font-size: 13.5px;
  color: #4a4060;
  background: #f9f6ff;
  border-radius: 10px;
  padding: 8px 14px;
}

/* QR code */
.qr-section {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.qr-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.qr-img {
  width: 200px;
  height: 200px;
  border-radius: 12px;
  border: 1px solid #ece5fa;
}

.qr-tip {
  font-size: 12px;
  color: #9784c0;
  margin: 0;
}

.mobile-pay-wrap {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mobile-tip {
  font-size: 13px;
  color: #5a4a8a;
  text-align: center;
  margin: 0;
}

.waiting-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #9784c0;
  margin: 0;
}

/* dot loader */
.dot-loader {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid #cdb7f0;
  border-top-color: #764ba2;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.dot-loader.small {
  width: 16px;
  height: 16px;
  border-width: 2px;
  border-color: rgba(255,255,255,0.4);
  border-top-color: #fff;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* success */
.paid-success {
  text-align: center;
  padding: 20px 0;
}

.success-icon {
  font-size: 48px;
  margin-bottom: 8px;
  animation: bounce 0.6s ease;
}

.paid-success p {
  color: #5a4a8a;
  font-weight: 600;
  font-size: 15px;
  margin: 0;
}

/* error */
.error-block {
  width: 100%;
  text-align: center;
  margin-bottom: 16px;
}

.error-msg {
  color: #e84560;
  font-size: 13px;
  margin: 0 0 12px;
}

/* buttons */
.btn-area {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 8px;
}

.cancel-area {
  width: 100%;
  margin-bottom: 8px;
}

.btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 50px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.15s, opacity 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-decoration: none;
}

.btn:active { transform: scale(0.97); }
.btn:disabled { opacity: 0.6; cursor: not-allowed; }

.btn-primary {
  background: linear-gradient(135deg, #FF6B9D, #764ba2);
  color: #fff;
  box-shadow: 0 6px 20px rgba(118, 75, 162, 0.35);
}

.btn-check {
  background: #2ED573;
  color: #fff;
  box-shadow: 0 4px 14px rgba(46, 213, 115, 0.35);
}

.btn-redirect {
  background: #fff;
  color: #764ba2;
  border: 2px solid #e8e0f5;
  font-size: 14px;
}

.btn-ghost {
  background: transparent;
  color: #9784c0;
  border: none;
  font-size: 13px;
  padding: 8px;
}

.btn-ghost.small {
  font-size: 12px;
}

.pay-note {
  font-size: 11px;
  color: #c0b0d8;
  margin: 8px 0 0;
  text-align: center;
}
</style>

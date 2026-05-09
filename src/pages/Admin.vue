<script setup lang="ts">
import { ref, onMounted } from 'vue'

// 已注册的题库 id 与名称（同步 quizzes/index.ts）
const QUIZ_LIST = [
  { id: 'relationship', label: '测测你和他/她应该如何发展' },
  { id: 'personality', label: 'MBTI 人格类型' },
]

// ---------- 登录态 ----------
const authed = ref(false)
const inputPwd = ref('')
const loginError = ref('')
const storedToken = ref(localStorage.getItem('admin_token') ?? '')

async function login() {
  loginError.value = ''
  try {
    const resp = await fetch('/api/admin-config', {
      headers: { Authorization: `Bearer ${inputPwd.value}` },
    })
    if (resp.ok) {
      storedToken.value = inputPwd.value
      localStorage.setItem('admin_token', inputPwd.value)
      authed.value = true
      await loadConfig()
    } else {
      loginError.value = '密码错误'
    }
  } catch {
    loginError.value = '连接失败，请检查网络'
  }
}

function logout() {
  authed.value = false
  storedToken.value = ''
  localStorage.removeItem('admin_token')
  inputPwd.value = ''
}

// ---------- 价格配置 ----------
type PriceConfig = Record<string, string>
const config = ref<PriceConfig>({})
const editConfig = ref<PriceConfig>({})
const loading = ref(false)
const saving = ref(false)
const saveMsg = ref('')
const saveMsgType = ref<'success' | 'error' | 'warn'>('success')
const serverNote = ref('')

async function loadConfig() {
  loading.value = true
  try {
    const resp = await fetch('/api/admin-config', {
      headers: { Authorization: `Bearer ${storedToken.value}` },
    })
    if (resp.status === 401) {
      logout()
      return
    }
    const data = await resp.json()
    config.value = data.config ?? {}
    serverNote.value = data.note ?? ''
    // 初始化编辑副本：每个题库都有一个价格输入项
    const draft: PriceConfig = {}
    for (const q of QUIZ_LIST) {
      draft[q.id] = config.value[q.id] ?? config.value['_default'] ?? '5.00'
    }
    draft['_default'] = config.value['_default'] ?? '5.00'
    editConfig.value = draft
  } catch {
    saveMsg.value = '加载配置失败'
    saveMsgType.value = 'error'
  } finally {
    loading.value = false
  }
}

async function saveConfig() {
  saving.value = true
  saveMsg.value = ''

  // 格式验证
  for (const [k, v] of Object.entries(editConfig.value)) {
    if (!/^\d+(\.\d{1,2})?$/.test(v)) {
      saveMsg.value = `"${k}" 价格格式不正确，请使用如 5.00 或 10 的格式`
      saveMsgType.value = 'error'
      saving.value = false
      return
    }
  }

  const pwd = prompt('请输入管理密码确认保存：')
  if (!pwd) {
    saving.value = false
    return
  }

  try {
    const resp = await fetch('/api/admin-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pwd, config: editConfig.value }),
    })
    const data = await resp.json()

    if (resp.status === 401) {
      saveMsg.value = '密码错误'
      saveMsgType.value = 'error'
    } else if (data.success) {
      saveMsg.value = data.message ?? '保存成功！'
      saveMsgType.value = 'success'
      config.value = { ...editConfig.value }
    } else {
      // 返回了手动操作指引
      saveMsgType.value = 'warn'
      saveMsg.value = data.message ?? '请手动更新环境变量'
      if (data.key && data.value) {
        manualKey.value = data.key
        manualValue.value = data.value
        showManual.value = true
      }
    }
  } catch {
    saveMsg.value = '保存失败，请检查网络'
    saveMsgType.value = 'error'
  } finally {
    saving.value = false
  }
}

// ---------- 手动配置引导 ----------
const showManual = ref(false)
const manualKey = ref('')
const manualValue = ref('')
const copied = ref(false)

async function copyManualValue() {
  try {
    await navigator.clipboard.writeText(manualValue.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    alert(manualValue.value)
  }
}

// ---------- 自动恢复登录 ----------
onMounted(async () => {
  if (storedToken.value) {
    const resp = await fetch('/api/admin-config', {
      headers: { Authorization: `Bearer ${storedToken.value}` },
    })
    if (resp.ok) {
      authed.value = true
      await loadConfig()
    } else {
      storedToken.value = ''
      localStorage.removeItem('admin_token')
    }
  }
})
</script>

<template>
  <div class="admin-page">
    <!-- 登录框 -->
    <div v-if="!authed" class="login-card">
      <div class="admin-icon">🔑</div>
      <h2>管理后台</h2>
      <p class="login-hint">请输入管理密码登录</p>
      <input
        v-model="inputPwd"
        type="password"
        placeholder="管理密码"
        class="input-field"
        @keyup.enter="login"
      />
      <p v-if="loginError" class="msg error">{{ loginError }}</p>
      <button class="btn btn-primary" @click="login">登录</button>
    </div>

    <!-- 管理面板 -->
    <div v-else class="admin-card">
      <div class="admin-header">
        <div class="admin-icon">⚙️</div>
        <div>
          <h2>价格配置</h2>
          <p class="sub">配置每套测评的解锁价格</p>
        </div>
        <button class="btn-logout" @click="logout">退出</button>
      </div>

      <div v-if="loading" class="loading">加载中…</div>

      <div v-else>
        <!-- 默认价格 -->
        <div class="section">
          <label class="section-title">🏷️ 默认价格（未单独设置时使用）</label>
          <div class="price-row">
            <span class="quiz-label">所有测评默认</span>
            <div class="input-wrap">
              <span class="unit">¥</span>
              <input
                v-model="editConfig['_default']"
                type="number"
                min="0"
                step="0.01"
                class="price-input"
                placeholder="5.00"
              />
            </div>
          </div>
        </div>

        <!-- 各题库单独定价 -->
        <div class="section">
          <label class="section-title">📋 各题库单独定价</label>
          <div v-for="q in QUIZ_LIST" :key="q.id" class="price-row">
            <span class="quiz-label">{{ q.label }}</span>
            <div class="input-wrap">
              <span class="unit">¥</span>
              <input
                v-model="editConfig[q.id]"
                type="number"
                min="0"
                step="0.01"
                class="price-input"
                placeholder="5.00"
              />
            </div>
          </div>
        </div>

        <!-- 保存按钮 -->
        <button class="btn btn-primary" :disabled="saving" @click="saveConfig">
          {{ saving ? '保存中…' : '💾 保存配置' }}
        </button>

        <!-- 消息 -->
        <p v-if="saveMsg" :class="['msg', saveMsgType]">{{ saveMsg }}</p>

        <!-- 手动操作指引 -->
        <div v-if="showManual" class="manual-block">
          <p class="manual-title">📋 手动更新 Vercel 环境变量</p>
          <ol class="manual-steps">
            <li>前往 <a href="https://vercel.com" target="_blank">vercel.com</a> → 进入你的项目</li>
            <li>Settings → Environment Variables</li>
            <li>找到 <code>{{ manualKey }}</code>，更新值为：</li>
          </ol>
          <div class="copy-block">
            <code class="copy-code">{{ manualValue }}</code>
            <button class="btn-copy" @click="copyManualValue">
              {{ copied ? '✅ 已复制' : '📋 复制' }}
            </button>
          </div>
          <ol class="manual-steps" start="4">
            <li>点击 Save → 重新部署项目</li>
          </ol>
        </div>

        <!-- 服务器说明 -->
        <p v-if="serverNote" class="server-note">ℹ️ {{ serverNote }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-page {
  min-height: 100vh;
  background: #f5f3ff;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}

.login-card, .admin-card {
  background: #fff;
  border-radius: 24px;
  box-shadow: 0 12px 40px rgba(76,39,110,0.10);
  padding: 32px 24px;
  width: 100%;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.admin-icon {
  font-size: 40px;
  text-align: center;
}

.login-card h2, .admin-card h2 {
  font-size: 20px;
  font-weight: 800;
  color: #2d1b69;
  margin: 0;
  text-align: center;
}

.login-hint {
  font-size: 13px;
  color: #9784c0;
  text-align: center;
  margin: -8px 0 0;
}

.input-field {
  width: 100%;
  padding: 12px 16px;
  border: 2px solid #e8e0f5;
  border-radius: 12px;
  font-size: 15px;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s;
}

.input-field:focus { border-color: #764ba2; }

.msg {
  font-size: 13px;
  margin: 0;
  padding: 10px 14px;
  border-radius: 10px;
  text-align: center;
}

.msg.error { background: #fff0f0; color: #e84560; }
.msg.success { background: #f0faf0; color: #1f8b3a; }
.msg.warn { background: #fffbe0; color: #b07c00; }

.btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 50px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s, transform 0.15s;
}

.btn:active { transform: scale(0.97); }
.btn:disabled { opacity: 0.6; cursor: not-allowed; }

.btn-primary {
  background: linear-gradient(135deg, #FF6B9D, #764ba2);
  color: #fff;
  box-shadow: 0 6px 20px rgba(118,75,162,0.3);
}

/* admin header */
.admin-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0ebff;
}

.admin-header .admin-icon { font-size: 28px; }

.admin-header div { flex: 1; }

.admin-header h2 { text-align: left; font-size: 18px; }

.sub {
  font-size: 12px;
  color: #9784c0;
  margin: 2px 0 0;
}

.btn-logout {
  background: none;
  border: 1px solid #e8e0f5;
  color: #9784c0;
  font-size: 12px;
  padding: 6px 14px;
  border-radius: 99px;
  cursor: pointer;
}

.loading {
  text-align: center;
  color: #9784c0;
  padding: 20px 0;
}

.section { margin-bottom: 6px; }

.section-title {
  display: block;
  font-size: 13px;
  font-weight: 700;
  color: #5a4a8a;
  margin-bottom: 10px;
}

.price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  background: #fbfaff;
  border-radius: 12px;
  margin-bottom: 8px;
}

.quiz-label {
  font-size: 13px;
  color: #4a4060;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.input-wrap {
  display: flex;
  align-items: center;
  background: #fff;
  border: 2px solid #e8e0f5;
  border-radius: 10px;
  padding: 6px 10px;
  gap: 4px;
  flex-shrink: 0;
}

.unit {
  font-size: 14px;
  font-weight: 700;
  color: #FF4757;
}

.price-input {
  width: 70px;
  border: none;
  outline: none;
  font-size: 16px;
  font-weight: 700;
  color: #2d1b69;
  background: transparent;
}

/* manual */
.manual-block {
  background: #fffbe0;
  border-radius: 14px;
  padding: 14px 16px;
}

.manual-title {
  font-size: 13px;
  font-weight: 700;
  color: #b07c00;
  margin: 0 0 8px;
}

.manual-steps {
  font-size: 12.5px;
  color: #5a4a30;
  margin: 0 0 8px;
  padding-left: 18px;
  line-height: 1.8;
}

.manual-steps a { color: #764ba2; }

.copy-block {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
}

.copy-code {
  flex: 1;
  font-size: 11px;
  color: #2d1b69;
  word-break: break-all;
  min-width: 0;
}

.btn-copy {
  flex-shrink: 0;
  background: #764ba2;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}

.server-note {
  font-size: 11.5px;
  color: #9784c0;
  text-align: center;
  margin: 4px 0 0;
  line-height: 1.5;
}
</style>

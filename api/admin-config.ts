import type { VercelRequest, VercelResponse } from '@vercel/node'

// 管理端密码，通过环境变量配置
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? ''

// 价格配置存储在环境变量 PRICE_CONFIG (JSON字符串)
// 由于 Vercel 无状态，写入需要使用 Vercel 环境变量 API 或外部存储
// 本实现读取时从环境变量读，写入时提示用户需要在 Vercel 面板更新
// 生产中可替换为 Vercel KV 或其他简单 KV 存储

function getConfig(): Record<string, string> {
  try {
    return JSON.parse(process.env.PRICE_CONFIG ?? '{}')
  } catch {
    return {}
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  // GET: 读取当前价格配置（需要管理密码）
  if (req.method === 'GET') {
    const auth = req.headers['authorization'] ?? ''
    if (ADMIN_PASSWORD && auth !== `Bearer ${ADMIN_PASSWORD}`) {
      return res.status(401).json({ error: 'Unauthorized' })
    }
    return res.status(200).json({
      config: getConfig(),
      note: '修改价格后请在 Vercel 项目设置 → Environment Variables 中更新 PRICE_CONFIG，然后重新部署',
    })
  }

  // POST: 验证密码并返回新的配置建议（实际写入需在 Vercel 面板操作）
  if (req.method === 'POST') {
    const { password, config } = req.body ?? {}

    if (!ADMIN_PASSWORD || password !== ADMIN_PASSWORD) {
      return res.status(401).json({ error: 'Wrong password' })
    }

    if (!config || typeof config !== 'object') {
      return res.status(400).json({ error: 'config must be an object' })
    }

    // 验证价格格式
    for (const [key, value] of Object.entries(config)) {
      if (typeof value !== 'string' || !/^\d+(\.\d{1,2})?$/.test(value as string)) {
        return res.status(400).json({
          error: `Invalid price format for key "${key}". Use "5.00" format.`,
        })
      }
    }

    const newConfigStr = JSON.stringify(config)

    // 尝试通过 Vercel API 更新环境变量（如配置了 VERCEL_TOKEN 和 VERCEL_PROJECT_ID）
    const VERCEL_TOKEN = process.env.VERCEL_TOKEN
    const VERCEL_PROJECT_ID = process.env.VERCEL_PROJECT_ID
    const VERCEL_TEAM_ID = process.env.VERCEL_TEAM_ID

    if (VERCEL_TOKEN && VERCEL_PROJECT_ID) {
      try {
        const teamParam = VERCEL_TEAM_ID ? `?teamId=${VERCEL_TEAM_ID}` : ''
        const envResp = await fetch(
          `https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/env${teamParam}`,
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${VERCEL_TOKEN}` },
          }
        )
        const envData = (await envResp.json()) as { envs: Array<{ id: string; key: string }> }
        const existing = envData.envs?.find((e) => e.key === 'PRICE_CONFIG')

        if (existing) {
          // Update existing env var
          await fetch(
            `https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/env/${existing.id}${teamParam}`,
            {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${VERCEL_TOKEN}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ value: newConfigStr }),
            }
          )
        } else {
          // Create new env var
          await fetch(
            `https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/env${teamParam}`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${VERCEL_TOKEN}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                key: 'PRICE_CONFIG',
                value: newConfigStr,
                type: 'plain',
                target: ['production', 'preview'],
              }),
            }
          )
        }

        // Trigger redeployment
        const deployResp = await fetch(
          `https://api.vercel.com/v13/deployments${teamParam}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${VERCEL_TOKEN}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              name: process.env.VERCEL_PROJECT_NAME ?? 'quiz-h5',
              gitSource: {
                type: 'github',
                repoId: process.env.GITHUB_REPO_ID,
                ref: 'main',
              },
            }),
          }
        )

        const deployData = (await deployResp.json()) as { id?: string }
        return res.status(200).json({
          success: true,
          message: '价格配置已更新，正在重新部署...',
          deploymentId: deployData.id,
          newConfig: config,
        })
      } catch (e) {
        console.error('[admin-config] Vercel API error', e)
        // fall through to manual instructions
      }
    }

    // 无法自动更新时，返回手动操作提示
    return res.status(200).json({
      success: false,
      message: '请在 Vercel 项目设置 → Environment Variables 中手动更新以下配置后重新部署',
      key: 'PRICE_CONFIG',
      value: newConfigStr,
      newConfig: config,
    })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

import type { VercelRequest, VercelResponse } from '@vercel/node'
import crypto from 'crypto'

// 虎皮椒支付配置
// https://www.hupijiao.com/developer/doc
const APPID = process.env.HUPIJIAO_APPID!
const SECRET = process.env.HUPIJIAO_SECRET!
const NOTIFY_URL = process.env.NOTIFY_URL! // e.g. https://your-domain.vercel.app/api/notify

// 从环境变量读取价格配置
// 格式：PRICE_CONFIG = {"relationship":"5.00","personality":"3.00","_default":"5.00"}
function getPrice(quizId: string): string {
  try {
    const config = JSON.parse(process.env.PRICE_CONFIG ?? '{}')
    return config[quizId] ?? config['_default'] ?? '5.00'
  } catch {
    return '5.00'
  }
}

// 虎皮椒签名算法：所有参数按字典序排列后拼接secret，再md5
function sign(params: Record<string, string>): string {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&')
  return crypto
    .createHash('md5')
    .update(sorted + SECRET)
    .digest('hex')
    .toUpperCase()
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { quizId, openId } = req.body ?? {}

  if (!quizId) {
    return res.status(400).json({ error: 'quizId is required' })
  }

  if (!APPID || !SECRET) {
    return res.status(500).json({ error: 'Payment not configured' })
  }

  const price = getPrice(quizId)
  const outTradeNo = `quiz_${quizId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

  const params: Record<string, string> = {
    appid: APPID,
    out_trade_no: outTradeNo,
    total_fee: price,
    body: `测评结果解锁 · ${quizId}`,
    detail: `支付后即可查看完整测评报告`,
    notify_url: NOTIFY_URL,
    return_url: `${process.env.SITE_URL ?? ''}/`,
    // 如有openId（微信内H5）可传入
    ...(openId ? { openid: openId } : {}),
  }

  params.sign = sign(params)

  try {
    const resp = await fetch('https://api.hupijiao.com/api/pay/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })

    const data = (await resp.json()) as {
      code: number
      msg: string
      data?: {
        payurl?: string
        qrcode?: string
        urlscheme?: string
        out_trade_no: string
      }
    }

    if (data.code !== 200) {
      console.error('[create-order] hupijiao error', data)
      return res.status(502).json({ error: data.msg ?? 'Payment gateway error' })
    }

    return res.status(200).json({
      out_trade_no: outTradeNo,
      payurl: data.data?.payurl,
      qrcode: data.data?.qrcode,
      urlscheme: data.data?.urlscheme,
      price,
    })
  } catch (e) {
    console.error('[create-order] fetch error', e)
    return res.status(500).json({ error: 'Internal error' })
  }
}

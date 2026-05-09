import type { VercelRequest, VercelResponse } from '@vercel/node'
import crypto from 'crypto'

const APPID = process.env.HUPIJIAO_APPID!
const SECRET = process.env.HUPIJIAO_SECRET!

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
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  const out_trade_no = String(req.query.out_trade_no ?? '')
  if (!out_trade_no) {
    return res.status(400).json({ error: 'out_trade_no is required' })
  }

  if (!APPID || !SECRET) {
    return res.status(500).json({ error: 'Payment not configured' })
  }

  const params: Record<string, string> = {
    appid: APPID,
    out_trade_no,
  }
  params.sign = sign(params)

  try {
    const resp = await fetch('https://api.hupijiao.com/api/pay/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })

    const data = (await resp.json()) as {
      code: number
      msg: string
      data?: {
        out_trade_no: string
        // 1=待支付 2=支付成功 3=已退款 4=已取消
        pay_status: number
        total_fee: string
      }
    }

    if (data.code !== 200) {
      console.error('[query-order] error', data)
      return res.status(502).json({ error: data.msg ?? 'Gateway error' })
    }

    const status = data.data?.pay_status ?? 1
    return res.status(200).json({
      out_trade_no,
      paid: status === 2,
      status,
    })
  } catch (e) {
    console.error('[query-order] fetch error', e)
    return res.status(500).json({ error: 'Internal error' })
  }
}

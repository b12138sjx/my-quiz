import type { VercelRequest, VercelResponse } from '@vercel/node'
import crypto from 'crypto'

const SECRET = process.env.HUPIJIAO_SECRET!

// 验签：虎皮椒回调参数按字典序排列后拼接secret再md5
function verifySign(params: Record<string, string>): boolean {
  const { sign, ...rest } = params
  const sorted = Object.keys(rest)
    .sort()
    .map((k) => `${k}=${rest[k]}`)
    .join('&')
  const expected = crypto
    .createHash('md5')
    .update(sorted + SECRET)
    .digest('hex')
    .toUpperCase()
  return expected === sign
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // 虎皮椒回调用 POST form 或 GET 均有可能
  const params = { ...(req.query as Record<string, string>), ...(req.body ?? {}) }

  if (!SECRET) {
    console.error('[notify] SECRET not set')
    return res.status(200).send('fail')
  }

  if (!verifySign(params)) {
    console.error('[notify] signature mismatch', params)
    return res.status(200).send('fail')
  }

  const { out_trade_no, pay_status, total_fee } = params

  // pay_status: 2 = 支付成功
  if (pay_status === '2') {
    // 在实际项目中这里可以写数据库标记订单为已支付
    // 本项目轻量化：由前端轮询 query-order 即可
    console.log(`[notify] 订单支付成功 out_trade_no=${out_trade_no} total_fee=${total_fee}`)
  }

  // 虎皮椒要求回复 success 或 fail
  return res.status(200).send('success')
}

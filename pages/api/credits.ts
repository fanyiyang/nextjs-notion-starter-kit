import { type NextApiRequest, type NextApiResponse } from 'next'

// only on this test branch: whether the AI Gateway answers, and the credit
export default async function credits(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (process.env.VERCEL_ENV !== 'preview') return res.status(404).end()
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${req.headers['x-vercel-oidc-token']}`
  }
  const call = async (path: string, body?: object) => {
    const response = await fetch(`https://ai-gateway.vercel.sh/v1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body && JSON.stringify(body)
    })
    const { balance, total_used: used, error } = await response.json()
    return { status: response.status, balance, used, error }
  }
  const chat = await call('chat/completions', {
    model: 'deepseek/deepseek-v4.1-flash-1214',
    max_tokens: 5,
    messages: [{ role: 'user', content: 'Say hi.' }]
  })
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).json({ chat, credits: await call('credits') })
}

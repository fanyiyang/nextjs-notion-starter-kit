import { type NextApiRequest, type NextApiResponse } from 'next'

// only on this test branch: what the AI Gateway credit of the site stands at
export default async function credits(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (process.env.VERCEL_ENV !== 'preview') return res.status(404).end()
  const response = await fetch('https://ai-gateway.vercel.sh/v1/credits', {
    headers: { Authorization: `Bearer ${req.headers['x-vercel-oidc-token']}` }
  })
  const { balance, total_used: used, error } = await response.json()
  res.setHeader('Cache-Control', 'no-store')
  res
    .status(200)
    .json({ status: response.status, balance, used, error: error?.type })
}

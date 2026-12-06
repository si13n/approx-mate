import { expect, test } from '../fixtures/app.fixture'

test('job analysis worker API rejects unsupported methods without a provider call', async ({ request }) => {
  const response = await request.get('/api/job-analysis')
  expect(response.status()).toBe(405)
  expect(response.headers()).toMatchObject({ allow: 'POST', 'cache-control': 'no-store' })
  expect(await response.json()).toEqual({ error: 'METHOD_NOT_ALLOWED' })
})

test('CV match is routed to the Worker and rejects unsupported methods', async ({ request }) => {
  const response = await request.get('/api/cv-match')
  expect(response.status()).toBe(405)
  expect(response.headers()).toMatchObject({ allow: 'POST', 'cache-control': 'no-store' })
  expect(await response.json()).toEqual({ error: 'METHOD_NOT_ALLOWED' })
})

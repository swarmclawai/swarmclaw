import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { test, type TestContext } from 'node:test'
import { getGlobalDispatcher, MockAgent, setGlobalDispatcher } from 'undici'
import { getExtensionManager } from '../extensions'
import { UPLOAD_DIR } from '../storage'
import { buildImageGenTools } from './image-gen'

const prompt = 'A paper crane'
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC'

function setup(t: TestContext, provider: string, model = '') {
  t.mock.method(getExtensionManager(), 'getExtensionSettings', () => ({ provider, model, apiKey: 'sample' }))
  const previous = getGlobalDispatcher()
  const http = new MockAgent()
  http.disableNetConnect()
  setGlobalDispatcher(http)
  t.after(async () => {
    setGlobalDispatcher(previous)
    await http.close()
  })
  const [tool] = buildImageGenTools({ hasExtension: (name) => name === 'image_gen' })
  assert.equal(tool.name, 'generate_image')
  return { http, tool }
}

for (const [provider, host, model] of [
  ['minimax', 'https://api.minimax.io', ''],
  ['minimax-cn', 'https://api.minimax.cn', 'MiniMax-H3-Image-Highspeed'],
]) {
  test(`generate_image saves the requested PNG for ${provider}`, async (t) => {
    const { http, tool } = setup(t, provider, model)
    http.get(host).intercept({
      path: '/v1/images/generations',
      method: 'POST',
      headers: { authorization: 'Bearer sample' },
      body: (body) => {
        assert.deepEqual(JSON.parse(body), {
          model: model || 'MiniMax-H3-Image', prompt, size: '1536x1024', n: 1, response_format: 'b64_json', output_format: 'png',
        })
        return true
      },
    }).reply(200, { data: [{ b64_json: png, size: '1536x1024', revised_prompt: prompt }], output_format: 'png' })

    const filename = `minimax-${randomUUID()}.png`
    const target = path.join(UPLOAD_DIR, filename)
    t.after(() => rm(target, { force: true }))
    const result = await tool.invoke({ prompt, size: '1536x1024', quality: 'high', filename })
    assert.ok(result.includes(`/api/uploads/${filename}`))
    assert.deepEqual(await readFile(target), Buffer.from(png, 'base64'))
    http.assertNoPendingInterceptors()
  })
}

test('generate_image reports MiniMax HTTP and per-image errors', async (t) => {
  const { http, tool } = setup(t, 'minimax')
  const pool = http.get('https://api.minimax.io')
  const route = { path: '/v1/images/generations', method: 'POST' }
  pool.intercept(route).reply(200, { data: [{ error: { code: '1027', message: 'Output image withheld' } }] })
  assert.equal(await tool.invoke({ prompt }), 'Error: MiniMax: Output image withheld')
  pool.intercept(route).reply(422, { type: 'error', error: { type: 'unprocessable_entity_error', message: 'Input rejected (1026)' } })
  assert.equal(await tool.invoke({ prompt }), 'Error: MiniMax 422: Input rejected (1026)')
  pool.intercept(route).reply(500, 'Service unavailable')
  assert.equal(await tool.invoke({ prompt }), 'Error: MiniMax 500: Image generation failed.')
  http.assertNoPendingInterceptors()
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { loadCatalog } from '../src/catalog.ts'
import { matchesQuery, shortSpec } from '../src/client/search.ts'

const sample = {
  id: 'dsh-canvas',
  name: 'Sketch Pad',
  summary: 'Draw in a shared space',
  publisher: { name: 'Example Studio' },
  categories: ['tools'],
  repository: { url: 'https://github.com/example/sketch' },
  package: { registry: 'npm', name: '@studio/canvas' },
  keywords: ['创意编程', 'Code-Art'],
}

async function entry(t, overrides = {}) {
  t.mock.method(globalThis, 'fetch', async url =>
    Response.json(url.endsWith('/plugin-index.json') ? [] : { items: [{ ...sample, ...overrides }] }),
  )
  const rows = await loadCatalog('en')
  assert.equal(rows.length, 1)
  return rows[0]
}

test('the ID, npm name, visible GitHub spec and keywords are exact search terms', async t => {
  const row = await entry(t)
  assert.equal(shortSpec(row.install), 'github:example/sketch')
  for (const q of ['dsh-canvas', '@studio/canvas', 'github:example/sketch', '创意编程', 'code-art']) {
    assert.ok(matchesQuery(row, q), q)
  }
  for (const q of ['@studio', 'dsh-can', 'github:', '创意', 'code-a']) {
    assert.ok(!matchesQuery(row, q), q)
  }
})

test('old entries retain substring search within each field', async t => {
  const row = await entry(t)
  delete row.searchTerms
  for (const q of ['', 'etch', 'shared', 'studio', 'tool']) assert.ok(matchesQuery(row, q))
  assert.ok(!matchesQuery(row, 'pad draw'))
})

test('remote fields are bounded and sanitized without changing the install command', async t => {
  const row = await entry(t, {
    package: { registry: 'npm', name: ' @studio/\u202ecanvas ' },
    keywords: [null, 42, {}, '  ', ' A\u0000B ', 'x'.repeat(120), ...Array(100).fill('ok')],
  })
  assert.ok(matchesQuery(row, '@studio/canvas'))
  assert.ok(matchesQuery(row, 'ab'))
  assert.ok(row.searchTerms.length <= 33)
  assert.ok(!matchesQuery(row, 'x'.repeat(80)))
  assert.ok(row.searchTerms.every(term => term.length && term.length <= 80))
  assert.equal(row.install, 'dsh plugin --profile web add github:example/sketch')
})

test('malformed keywords and non-npm packages do not contribute aliases', async t => {
  const row = await entry(t, { package: { registry: 'other', name: 'not-npm' }, keywords: 'abc' })
  assert.ok(!matchesQuery(row, 'not-npm'))
  assert.ok(!matchesQuery(row, 'abc'))
})

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import i18n, { DEFAULT_LANGUAGE, LANGUAGES } from '../i18n'
import en from './en'
import vi from './vi'

const RESOURCES = { vi, en }
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/

// Danh sách khoá dạng "ns:a.b.c"; gộp các biến thể số nhiều (x_one, x_other) về 1 khoá "x".
function keysOf(resource) {
  const keys = new Set()
  const walk = (node, path) => {
    for (const [key, value] of Object.entries(node)) {
      if (value && typeof value === 'object') walk(value, `${path}${key}.`)
      else keys.add(`${path}${key}`.replace(PLURAL_SUFFIX, ''))
    }
  }
  for (const [ns, content] of Object.entries(resource)) walk(content, `${ns}:`)
  return keys
}

function placeholdersOf(resource) {
  const map = new Map()
  const walk = (node, path) => {
    for (const [key, value] of Object.entries(node)) {
      if (value && typeof value === 'object') walk(value, `${path}${key}.`)
      else {
        const name = `${path}${key}`.replace(PLURAL_SUFFIX, '')
        const found = [...String(value).matchAll(/\{\{\s*(\w+)/g)].map((m) => m[1])
        map.set(name, new Set([...(map.get(name) || []), ...found]))
      }
    }
  }
  for (const [ns, content] of Object.entries(resource)) walk(content, `${ns}:`)
  return map
}

function sourceFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      if (name !== 'locales') sourceFiles(path, out)
    } else if (/\.(js|jsx)$/.test(name) && !/\.test\./.test(name)) out.push(path)
  }
  return out
}

describe('file dịch', () => {
  const base = keysOf(RESOURCES[DEFAULT_LANGUAGE])

  it.each(LANGUAGES.filter((l) => l.code !== DEFAULT_LANGUAGE).map((l) => l.code))(
    '%s có đúng bộ khoá như tiếng Việt (không thiếu, không thừa)',
    (code) => {
      const other = keysOf(RESOURCES[code])
      expect([...base].filter((k) => !other.has(k))).toEqual([])
      expect([...other].filter((k) => !base.has(k))).toEqual([])
    },
  )

  it.each(LANGUAGES.filter((l) => l.code !== DEFAULT_LANGUAGE).map((l) => l.code))(
    '%s dùng đúng các biến {{…}} như tiếng Việt (trừ count của số nhiều)',
    (code) => {
      const basePlaceholders = placeholdersOf(RESOURCES[DEFAULT_LANGUAGE])
      const otherPlaceholders = placeholdersOf(RESOURCES[code])
      const mismatched = []
      for (const [key, vars] of basePlaceholders) {
        const other = otherPlaceholders.get(key) || new Set()
        const a = [...vars].filter((v) => v !== 'count').sort()
        const b = [...other].filter((v) => v !== 'count').sort()
        if (a.join() !== b.join()) mismatched.push(`${key}: vi{${a}} ≠ ${code}{${b}}`)
      }
      expect(mismatched).toEqual([])
    },
  )

  it('mọi khoá viết cứng trong mã nguồn — t("ns:khoá") / i18nKey="ns:khoá" — đều có trong file dịch', () => {
    const missing = []
    const pattern = /(?:\bt\(\s*|i18nKey=\{?\s*)['"`]([a-zA-Z]+:[\w.]+)['"`]/g
    for (const file of sourceFiles(join(process.cwd(), 'src'))) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(pattern)) {
        if (!base.has(match[1])) missing.push(`${file.replace(process.cwd(), '')} → ${match[1]}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('đổi ngôn ngữ thì t() trả đúng bản dịch và <html lang> đổi theo', async () => {
    expect(i18n.t('common:actions.save')).toBe('Lưu')
    await i18n.changeLanguage('en')
    expect(i18n.t('common:actions.save')).toBe('Save')
    expect(document.documentElement.getAttribute('lang')).toBe('en')
  })
})

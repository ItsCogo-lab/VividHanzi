// Copies the Twemoji SVGs named in src/data/wordImages.ts from @twemoji/svg
// into public/word-images/, and removes the ones no longer mapped.
// Usage: npm run data:word-images
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const source = readFileSync(new URL('src/data/wordImages.ts', root), 'utf8')
const codes = new Set([...source.matchAll(/: '([0-9a-f-]+)',/g)].map((match) => match[1]))
const target = new URL('public/word-images/', root)

mkdirSync(target, { recursive: true })
for (const file of readdirSync(target)) {
  if (!codes.has(file.replace(/\.svg$/, ''))) rmSync(new URL(file, target))
}
for (const code of codes) {
  copyFileSync(new URL(`node_modules/@twemoji/svg/${code}.svg`, root), new URL(`${code}.svg`, target))
}
console.log(`${codes.size} pictures in public/word-images/`)

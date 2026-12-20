import { defineConfig } from 'vite'
import { copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

// Package runtime files for same-origin background loading on GitHub Pages.
const assets = '.runtime'
const clang = 'node_modules/@live-codes/clang-wasm'
mkdirSync(assets, { recursive: true })
cpSync(clang + '/assets', assets + '/clang', { recursive: true })
const python = readFileSync('node_modules/@antonz/python-wasi/dist/python.wasm')
writeFileSync(assets + '/python.wasm.gz', gzipSync(python))
copyFileSync('node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm', assets + '/quickjs.wasm')

const notices = []
const packages = JSON.parse(readFileSync('package-lock.json')).packages
for (const dir of Object.keys(packages)) {
  if (!dir || packages[dir].dev || packages[dir].optional) continue
  const files = readdirSync(dir).filter(name => /^(license|ofl|third-party-notices)(\..*)?$/i.test(name))
  notices.push(dir.replace('node_modules/', '') + ' ' + packages[dir].version + ' (' + packages[dir].license + ')')
  for (const name of files) notices.push(readFileSync(dir + '/' + name, 'utf8'))
}
notices.push(readFileSync('node_modules/@antonz/python-wasi/README.md', 'utf8'))
writeFileSync(assets + '/licenses.txt', notices.join('\n\n'))

export default defineConfig({
  base: './',
  publicDir: assets,
  worker: { format: 'es' },
  build: { target: 'es2022' },
})

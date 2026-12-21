import { compileFlags } from './compiler.js'

const limit = 128 * 1024
let output = ''
let warningLength = 0
let started
function write(text) {
  if (output.length + text.length > limit) {
    postMessage({ type: 'error', text: '출력 한도(131,072자)를 초과했습니다.' })
    throw new Error('Output limit exceeded')
  }
  output += text
}
function start(label = '실행 중') {
  started = performance.now()
  postMessage({ type: 'start', label })
}

async function prepareClang(base) {
  const { createToolchain, CLANG_DRIVER_DEFAULT_ARGS, compilerDiagnostics } =
    await import('@live-codes/clang-wasm/toolchain')
  const tools = await createToolchain({
    baseUrl: base + 'clang/',
    onProgress: value => postMessage({ type: 'progress', percent: Math.round(value * 100) }),
  })
  // Clang normally fetches the linker only when compilation starts.
  await tools.runtime.getModule(tools.runtime.assetUrls.lld)
  // A worker handles one source snapshot. Each input gets a fresh WASI instance.
  let artifact, warnings
  return async data => {
    if (!artifact) {
      artifact = await compile(data, tools, CLANG_DRIVER_DEFAULT_ARGS, compilerDiagnostics)
      if (!artifact) return null
      warnings = output
    } else {
      start()
      write(warnings)
    }
    warningLength = warnings.length
    postMessage({ type: 'running' })
    return executeClang(tools, artifact, data.input)
  }
}

async function compile({ lang, code, ...options }, tools, flags, diagnosticsFor) {
  start('컴파일 중')
  const { result, raw, error } = await tools.captureCompilerOutput(() =>
    tools.runtime.compileArtifact(code, {
      language: lang === 'cpp' ? 'CPP' : 'C',
      fileName: 'main.' + lang,
      compileArgs: [...flags, ...compileFlags(options)],
    }))
  const diagnostics = diagnosticsFor(raw)
  if (diagnostics.length) write(diagnostics.join('\n') + '\n')
  if (error) {
    if (!output) throw error
    return null
  }
  return result
}

async function executeClang(tools, result, input) {
  const run = await tools.execute(result, {
    args: [], stdout: write, stderr: write,
    stdin: () => {
      const text = input
      input = ''
      return text || null
    },
  })
  return run.exitCode
}

async function preparePython(base) {
  const { WASI } = await import('@runno/wasi')
  const response = await fetch(base + 'python.wasm.gz')
  if (!response.ok) throw new Error('Python을 불러오지 못했습니다.')
  // Some static hosts send Content-Encoding: gzip for .gz and browsers decode it.
  const data = new Uint8Array(await response.arrayBuffer())
  const compressed = data[0] === 0x1f && data[1] === 0x8b
  const bytes = compressed
    ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : data
  const module = await WebAssembly.compile(bytes)
  return data => python(data, WASI, module)
}

async function python({ code, input }, WASI, module) {
  const now = new Date()
  const encoder = new TextEncoder()
  const wasi = new WASI({
    args: ['python', '-B', '/main.py'],
    env: { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
    fs: { '/main.py': {
      path: '/main.py', mode: 'string', content: code,
      timestamps: { access: now, modification: now, change: now },
    } },
    stdin(size) {
      if (!input.length) return null
      const { read } = encoder.encodeInto(input, new Uint8Array(Math.min(size, 8192)))
      const text = input.slice(0, read)
      input = input.slice(read)
      return text
    },
    stdout: write, stderr: write,
  })
  const instance = await WebAssembly.instantiate(module, wasi.getImportObject())
  start()
  return wasi.start({ module, instance }).exitCode
}

async function prepareJavascript(base, lang) {
  // Start the TypeScript download alongside QuickJS without delaying plain JS.
  if (lang === 'ts') import('typescript').catch(() => {})
  const { newVariant, newQuickJSWASMModuleFromVariant } = await import('quickjs-emscripten-core')
  const { default: wasm } = await import('@jitl/quickjs-wasmfile-release-sync')
  const engine = await newQuickJSWASMModuleFromVariant(newVariant(wasm, {
    wasmLocation: base + 'quickjs.wasm',
  }))
  return data => javascript(data, engine)
}

async function javascript({ lang, code, input }, engine) {
  const ts = lang === 'ts' && (await import('typescript')).default
  start()
  if (ts) {
    const result = ts.transpileModule(code, {
      fileName: 'main.ts',
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
    })
    if (result.diagnostics.length) {
      write(ts.formatDiagnostics(result.diagnostics, {
        getCurrentDirectory: () => '', getNewLine: () => '\n', getCanonicalFileName: s => s,
      }))
      return null
    }
    code = result.outputText
  }
  const vm = engine.newContext()
  try {
    return executeJavascript(vm, code, input, lang)
  } finally {
    vm.dispose()
  }
}

function executeJavascript(vm, code, input, lang) {
  vm.runtime.setMemoryLimit(64 * 1024 * 1024)
  const expose = (name, handle) => {
    vm.setProp(vm.global, name, handle)
    handle.dispose()
  }
  expose('stdin', vm.newString(input))
  expose('print', vm.newFunction('print', (...args) => {
    write(args.map(arg => {
      const value = vm.dump(arg)
      return typeof value === 'object' ? JSON.stringify(value) : String(value)
    }).join(' ') + '\n')
  }))
  vm.unwrapResult(vm.evalCode(
    'globalThis.console = {log: print, info: print, warn: print, error: print};' +
    'globalThis.readline = (() => { const lines = stdin.split(/\\r?\\n/);' +
    'if (!lines.at(-1)) lines.pop(); return () => lines.shift() ?? null; })();'
  )).dispose()
  const result = vm.evalCode(code, 'main.' + lang)
  if (result.error) {
    const err = vm.dump(result.error)
    result.error.dispose()
    write(err?.name ? err.name + ': ' + err.message + '\n' + (err.stack || '') : String(err))
    return 1
  }
  result.value.dispose()
  vm.unwrapResult(vm.runtime.executePendingJobs())
  return 0
}

// The first run shares the in-flight download. No user code runs during preparation.
let prepared
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'prepare') {
      const prepare = { c: prepareClang, cpp: prepareClang, py: preparePython,
        js: prepareJavascript, ts: prepareJavascript }[data.lang]
      prepared = prepare(data.base, data.lang)
      await prepared
      postMessage({ type: 'ready' })
      return
    }
    output = ''
    warningLength = 0
    const run = await prepared
    const exitCode = await run(data)
    postMessage({ type: 'result', output, warningLength, exitCode, ms: Math.round(performance.now() - started) })
  } catch (err) {
    postMessage({ type: 'error', text: output + (err.message || String(err)), preparing: data.type === 'prepare' })
  }
}

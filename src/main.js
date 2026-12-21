import './style.css'
import { icon } from './icons.js'
import { examples, sampleInput } from './examples.js'
import { compileFlags } from './compiler.js'
import { createEditor, configure } from './editor.js'
import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate'

const $ = id => document.getElementById(id)
const mac = navigator.platform.includes('Mac')
const mod = mac ? '⌘' : 'Ctrl'
const prefix = 'codebox:1:'
function read(key) {
  try { return JSON.parse(localStorage.getItem(prefix + key)) } catch { return null }
}
function save(key, value) {
  try { localStorage.setItem(prefix + key, JSON.stringify(value)) }
  catch { $('status').textContent = '브라우저에 저장할 수 없습니다' }
}
let toastTimer
function toast(message) {
  $('toast').hidden = false
  $('toast').textContent = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('toast').hidden = true, 2400)
}
function dialog(title, html) {
  $('title').textContent = title
  $('content').innerHTML = html
  $('dialog').showModal()
}
$('close').onclick = () => $('dialog').close()
$('dialog').onclick = e => { if (e.target === $('dialog')) $('dialog').close() }

const settings = {
  theme: 'light', indent: 4, size: 14, numbers: true,
  wrap: matchMedia('(max-width: 820px)').matches,
  ...read('settings'),
}
let lang, view, worker, timer, shared
const warm = new Map()
const group = { cpp: 'cpp', c: 'cpp', py: 'py', js: 'ts', ts: 'ts' }

function prepare(lang) {
  const runner = new Worker(new URL('./runner.js', import.meta.url), { type: 'module' })
  runner.postMessage({ type: 'prepare', lang, base: new URL('./', document.baseURI).href })
  return runner
}

// Each worker runs at most one program and is then discarded, even on cancellation.
function preload(lang) {
  let runner
  try { runner = prepare(lang) }
  catch { return } // Running manually will retry and surface the error.
  warm.set(lang, runner)
  const discard = () => {
    warm.delete(lang)
    runner.terminate()
  }
  runner.onerror = discard
  runner.onmessage = ({ data }) => {
    if (data.type === 'error') discard()
  }
}
for (const lang of new Set(Object.values(group))) preload(lang)

const isLanguage = key => Object.hasOwn(examples, key)
for (const [key, item] of Object.entries(examples)) $('lang').add(new Option(item.name, key))
function options() {
  if (!examples[lang].standards) return {}
  return {
    standard: $('standard').value,
    warnings: $('warnings').checked,
    optimize: $('optimize').checked,
    strict: $('strict').checked,
  }
}
function updateCommand() {
  $('strict').disabled = !$('warnings').checked
  if ($('strict').disabled) $('strict').checked = false
  const driver = { cpp: 'clang++', c: 'clang', py: 'python3', js: 'qjs', ts: 'TypeScript → QuickJS' }[lang]
  const args = examples[lang].standards ? ['--target=wasm32-wasi', ...compileFlags(options())] : []
  $('command').textContent = [driver, ...args, $('filename').textContent].join(' ')
}
function snapshot() {
  return { lang, code: view.state.doc.toString(), input: $('stdin').value, ...options() }
}
function persist() {
  if (!shared) save(lang, { ...snapshot(), draft: true })
}
function updateCursor(changed = false) {
  const pos = view.state.selection.main.head
  const line = view.state.doc.lineAt(pos)
  $('cursor').textContent = 'Ln ' + line.number + ', Col ' + (pos - line.from + 1)
  if (changed) persist()
}
function savedDraft(key) {
  const data = read(key)
  // Older versions also saved the untouched example when only compiler options changed.
  if (data && !data.draft && data.code === examples[key].code && data.input === sampleInput) {
    return { ...data, code: '', input: '' }
  }
  return data
}
function load(key, data = savedDraft(key)) {
  if (worker) stop()
  view?.destroy()
  lang = key
  const { name, engine, standards } = examples[key]
  if (!shared) save('language', lang)
  $('lang').value = lang
  $('compilerLabel').textContent = standards ? '컴파일러' : '실행 환경'
  $('compilerOptions').hidden = !standards
  $('warnings').checked = data?.warnings ?? true
  $('optimize').checked = data?.optimize ?? false
  $('strict').checked = data?.strict ?? false
  const standard = $('standard')
  standard.replaceChildren()
  if (standards) {
    for (const ver of standards) {
      standard.add(new Option(engine + ' · ' + name + ver, (lang === 'cpp' ? 'gnu++' : 'gnu') + ver))
    }
    if ([...standard.options].some(o => o.value === data?.standard)) standard.value = data.standard
  } else standard.add(new Option(engine, ''))
  standard.disabled = !standards
  $('filename').textContent = 'main.' + lang
  $('stdin').value = data?.input ?? ''
  updateInputLines()
  updateCommand()
  view = createEditor($('editor'), lang, data?.code ?? '', settings, updateCursor)
  updateCursor()
  clearOutput()
}
$('lang').onchange = () => { shared = false; removeShare(); load($('lang').value) }
for (const id of ['standard', 'warnings', 'optimize', 'strict']) {
  $(id).onchange = () => { updateCommand(); persist() }
}
function updateInputLines() {
  const count = $('stdin').value.split('\n').length
  $('inputLines').textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n')
  $('inputLines').scrollTop = $('stdin').scrollTop
}
$('stdin').onscroll = () => { $('inputLines').scrollTop = $('stdin').scrollTop }
$('stdin').oninput = () => { updateInputLines(); persist() }
$('clearInput').onclick = () => {
  $('stdin').value = ''
  updateInputLines()
  $('stdin').focus()
  persist()
}
$('reset').onclick = () => {
  function loadExample() {
    load(lang, { ...options(), code: examples[lang].code, input: sampleInput })
    persist()
  }
  if (!view.state.doc.length && !$('stdin').value) return loadExample()
  dialog('예제 불러오기', '<p>현재 코드와 표준 입력을 예제로 바꿀까요?</p><button class="primary" id="confirm">예제 불러오기</button>')
  $('confirm').onclick = () => { loadExample(); $('dialog').close() }
}
function download() {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([snapshot().code], { type: 'text/plain' }))
  link.download = $('filename').textContent
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
$('download').onclick = download
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast('클립보드에 복사했습니다')
  } catch {
    if (!$('dialog').open) {
      dialog('직접 복사', '<textarea id="manual" readonly></textarea>')
      $('manual').value = text
      $('manual').select()
    } else {
      $('url').select()
      toast(mod + '+C로 복사하세요')
    }
  }
}
$('copy').onclick = () => copy(snapshot().code)
$('copyCommand').onclick = () => copy($('command').textContent)
$('copyOut').onclick = () => copy($('log').textContent)
$('share').onclick = () => {
  const bytes = strToU8(JSON.stringify(snapshot()))
  if (bytes.length > 64000) return toast('공유할 코드와 입력을 64KB 이하로 줄여 주세요')
  const url = location.href.split('#')[0] + '#v1=' + btoa(String.fromCharCode(...deflateSync(bytes)))
  dialog('코드 공유', '<p>링크를 가진 사람은 코드와 표준 입력을 볼 수 있습니다. 비밀번호나 개인 정보가 없는지 확인하세요.</p><input id="url" aria-label="공유 링크" readonly><button id="linkCopy" class="primary">링크 복사</button>')
  $('url').value = url
  $('url').onclick = () => $('url').select()
  $('linkCopy').onclick = () => copy(url)
}
function removeShare() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  $('status').textContent = '브라우저에서 실행'
}
function openPage() {
  shared = false
  if (location.hash.startsWith('#v1=')) {
    try {
      if (location.hash.length > 90000) throw Error()
      const compressed = Uint8Array.from(atob(location.hash.slice(4)), c => c.charCodeAt(0))
      const state = JSON.parse(strFromU8(inflateSync(compressed, { out: new Uint8Array(64001) })))
      if (!isLanguage(state.lang) || typeof state.code !== 'string' || typeof state.input !== 'string') throw Error()
      shared = true
      load(state.lang, state)
      $('status').textContent = '공유 코드 · 자동 저장 꺼짐'
      return
    } catch { toast('공유 링크를 읽을 수 없습니다') }
  }
  removeShare()
  const last = read('language')
  load(isLanguage(last) ? last : 'cpp')
}
window.addEventListener('hashchange', openPage)

function clearOutput() {
  $('empty').hidden = false
  $('log').textContent = ''
  $('log').hidden = $('result').hidden = $('busy').hidden = true
  $('copyOut').disabled = $('clearOut').disabled = true
}
$('clearOut').onclick = clearOutput
function runButton(busy) {
  $('run').classList.toggle('stop', busy)
  $('run').querySelector('span').textContent = busy ? '중지' : '실행'
  $('run').querySelector('kbd').textContent = busy ? 'Esc' : mod + ' + Enter'
  icon($('run'), busy ? 'stop' : 'play')
}
function finish(output = '', exitCode = 1, ms) {
  worker?.terminate()
  worker = null
  clearTimeout(timer)
  runButton(false)
  $('busy').hidden = true
  $('log').hidden = $('result').hidden = false
  $('log').textContent = output
  $('log').scrollTop = 0
  $('clearOut').disabled = false
  $('copyOut').disabled = !output
  const ok = exitCode === 0
  $('output').classList.toggle('error', !ok)
  $('result').textContent = (ok ? '실행 완료' : exitCode === null ? '컴파일 오류' : ms != null ? '실행 오류' : '실행 중단') +
    (ms != null ? '   ·   ' + ms + ' ms' + (exitCode == null ? '' : '   ·   exit ' + exitCode) : '')
}
function timeout(seconds) {
  clearTimeout(timer)
  timer = setTimeout(() => finish('제한 시간(' + seconds + '초)을 초과했습니다.'), seconds * 1000)
}
function stop() { finish('실행을 중지했습니다.') }
function run() {
  if (worker) return stop()
  clearOutput()
  if (document.body.classList.contains('expanded')) $('expand').click()
  $('empty').hidden = true
  $('busy').hidden = false
  $('progress').textContent = examples[lang].engine + ' 준비 중'
  $('controls').scrollIntoView({ block: 'nearest' })
  $('output').scrollIntoView({ block: 'nearest' })
  runButton(true)
  timeout(120)
  try {
    worker = warm.get(group[lang]) ?? prepare(lang)
    warm.delete(group[lang])
    worker.onerror = e => finish(e.message || '실행 환경을 불러오지 못했습니다. 새로고침 후 다시 시도하세요.')
    worker.onmessage = ({ data }) => {
      switch (data.type) {
        case 'progress': $('progress').textContent = 'Clang 준비 중 ' + data.percent + '%'; break
        case 'start': $('progress').textContent = data.label; timeout(15); break
        case 'running': $('progress').textContent = '실행 중'; timeout(15); break
        case 'error': finish(data.text); break
        case 'result': finish(data.output, data.exitCode, data.ms); break
      }
    }
    worker.postMessage(snapshot())
  } catch (e) { finish(e.message) }
}
$('run').onclick = run

function applySettings() {
  document.documentElement.dataset.theme = settings.theme
  document.documentElement.style.setProperty('--size', settings.size + 'px')
  $('indent').textContent = '공백 ' + settings.indent + '칸'
  $('numbers').checked = settings.numbers
  $('lineWrap').checked = settings.wrap
  $('inputLines').hidden = !settings.numbers
  const dark = settings.theme === 'dark'
  icon($('theme'), dark ? 'sun' : 'moon', dark ? '라이트 모드' : '다크 모드')
  if (view) configure(view, settings)
}
$('theme').onclick = () => {
  settings.theme = settings.theme === 'dark' ? 'light' : 'dark'
  applySettings()
  save('settings', settings)
}
$('numbers').onchange = $('lineWrap').onchange = () => {
  settings.numbers = $('numbers').checked
  settings.wrap = $('lineWrap').checked
  applySettings()
  save('settings', settings)
}
$('toggleOptions').onclick = () => {
  const visible = $('options').classList.toggle('visible')
  $('toggleOptions').setAttribute('aria-expanded', String(visible))
}
$('editorSettings').onclick = () => $('settings').click()
$('settings').onclick = () => {
  dialog('편집기 설정', [
    '<label>글자 크기<select id="size">' + [12,13,14,15,16,17,18,20,22,24].map(n => '<option value="' + n + '">' + n + ' px</option>').join('') + '</select></label>',
    '<label>들여쓰기<select id="spaces"><option value="2">공백 2칸</option><option value="4">공백 4칸</option><option value="8">공백 8칸</option></select></label>',
    '<label>자동 줄 바꿈<input id="wrap" type="checkbox"></label>',
    '<p>코드와 입력은 이 브라우저에 자동 저장됩니다. 실행 환경은 WebAssembly이며, 컴파일과 실행 시간은 각각 최대 15초입니다.</p>',
    '<a href="./licenses.txt" target="_blank" rel="noopener">오픈 소스 라이선스</a>',
  ].join(''))
  $('size').value = settings.size
  $('spaces').value = settings.indent
  $('wrap').checked = settings.wrap
  for (const id of ['size','spaces','wrap']) $(id).onchange = () => {
    settings.size = Number($('size').value)
    settings.indent = Number($('spaces').value)
    settings.wrap = $('wrap').checked
    applySettings()
    save('settings', settings)
  }
}
$('keys').onclick = () => dialog('단축키', [
  ['실행', mod + ' + Enter'], ['실행 중지 / 확대 해제', 'Esc'], ['파일 다운로드', mod + ' + S'],
  ['코드 찾기', mod + ' + F'], ['실행 취소', mod + ' + Z'], ['편집기에서 포커스 이동', 'Esc → Tab'],
].map(([label, key]) => '<div class="shortcut">' + label + '<kbd>' + key + '</kbd></div>').join(''))
document.addEventListener('keydown', e => {
  if ($('dialog').open) return
  if (e.key === 'Escape') {
    if (worker) stop()
    else if (document.body.classList.contains('expanded')) $('expand').click()
  }
  if (!(e.ctrlKey || e.metaKey) || e.repeat) return
  if (e.key === 'Enter') { e.preventDefault(); if (!worker) run() }
  if (e.key.toLowerCase() === 's') { e.preventDefault(); download() }
}, true)

$('expand').onclick = () => {
  const expanded = document.body.classList.toggle('expanded')
  icon($('expand'), expanded ? 'shrink' : 'expand', expanded ? '확대 해제' : '편집기 확대')
}
$('fold').onclick = () => {
  const folded = $('io').classList.toggle('folded')
  $('fold').setAttribute('aria-expanded', String(!folded))
  icon($('fold'), folded ? 'left' : 'right', folded ? '입력 펼치기' : '입력 접기')
}
function splitter(id, property, initial, min, max) {
  const node = $(id)
  const across = id === 'vertical'
  let value = initial
  function set(n) {
    value = Math.min(max, Math.max(min, Math.round(n)))
    node.parentElement.style.setProperty(property, value + '%')
    node.setAttribute('aria-valuenow', value)
  }
  node.setAttribute('aria-valuemin', min)
  node.setAttribute('aria-valuemax', max)
  set(initial)
  node.onpointerdown = e => node.setPointerCapture(e.pointerId)
  node.onpointermove = e => {
    if (!node.hasPointerCapture(e.pointerId)) return
    const box = node.parentElement.getBoundingClientRect()
    set(100 * (across ? (e.clientX - box.left) / box.width : (e.clientY - box.top) / box.height))
  }
  node.ondblclick = () => set(initial)
  node.onkeydown = e => {
    if (e.key === (across ? 'ArrowLeft' : 'ArrowUp')) set(value - 2)
    else if (e.key === (across ? 'ArrowRight' : 'ArrowDown')) set(value + 2)
    else return
    e.preventDefault()
  }
}
splitter('vertical', '--left', 76, 45, 85)
splitter('horizontal', '--top', 70, 35, 85)
runButton(false)
applySettings()
openPage()

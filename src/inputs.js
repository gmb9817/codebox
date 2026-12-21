import { icon } from './icons.js'

const $ = id => document.getElementById(id)
const label = i => '입력 ' + (i + 1)
const status = r => r.exitCode === 0 ? '실행 완료' : r.exitCode === null ? '컴파일 오류' : r.ms != null ? '실행 오류' : '실행 중단'

function showOutput(node, { output, warningLength = 0 }) {
  node.textContent = output.slice(warningLength)
  if (warningLength) {
    const warnings = document.createElement('span')
    warnings.className = 'warnings'
    warnings.textContent = output.slice(0, warningLength)
    node.prepend(warnings)
  }
}

function menu(open) {
  $('choices').hidden = !open
  $('mode').setAttribute('aria-expanded', open)
}

export function createInputs({ persist, run, copy, toast }) {
  let items, current, active
  function snapshot() {
    const [input, ...moreInputs] = items.map(item => item.input)
    return moreInputs.length ? { input, moreInputs, selected: items.indexOf(current) } : { input }
  }
  function load(data) {
    const values = [data?.input ?? '', ...(data?.moreInputs ?? [])]
    items = values.map(input => ({ input }))
    const index = Number.isInteger(data?.selected) ? data.selected : 0
    select(items[index] ?? items[0])
  }

  function select(item) {
    current = item
    $('stdin').value = item.input
    const tabs = $('tabs')
    const previous = tabs.scrollLeft
    tabs.replaceChildren(...items.map((entry, i) => {
      const tab = document.createElement('button')
      tab.textContent = label(i)
      tab.setAttribute('role', 'tab')
      tab.setAttribute('aria-selected', entry === current)
      tab.tabIndex = entry === current ? 0 : -1
      tab.onclick = () => {
        select(entry)
        $('tabs').querySelector('[aria-selected=true]').focus({ preventScroll: true })
        persist()
      }
      return tab
    }))
    tabs.scrollLeft = previous
    const tab = tabs.querySelector('[aria-selected=true]')
    const x = tab.getBoundingClientRect().left - tabs.getBoundingClientRect().left
    tabs.scrollLeft += x < 0 ? x : Math.max(0, x + tab.offsetWidth - tabs.clientWidth)
    $('clearInput').title = $('clearInput').ariaLabel = items.length > 1 ? '현재 입력 삭제' : '입력 지우기'
    render()
    reveal()
  }
  $('tabs').onkeydown = e => {
    const i = items.indexOf(current), n = items.length
    const target = { ArrowRight: (i+1)%n, ArrowLeft: (i+n-1)%n, Home: 0, End: n-1 }[e.key]
    if (target == null) return
    e.preventDefault()
    $('tabs').children[target].click()
  }
  function add(input) {
    const item = { input }
    items.push(item)
    select(item)
    $('stdin').focus()
    persist()
  }
  $('add').onclick = () => add('')
  $('duplicate').onclick = () => add(current.input)
  $('clearInput').onclick = () => {
    const group = items, removed = current, i = items.indexOf(current)
    const blank = { input: '' }
    items.splice(i, 1)
    if (!items.length) items.push(blank)
    select(items[Math.min(i, items.length - 1)])
    $('stdin').focus()
    persist()
    toast(items[0] === blank ? '입력을 지웠어요' : label(i) + ' 삭제됨', () => {
      if (items !== group || active) return
      if (items[0] === blank && !blank.input) items.shift()
      removed.result = null
      items.splice(i, 0, removed)
      select(removed)
      persist()
    })
  }
  $('stdin').oninput = () => {
    current.input = $('stdin').value
    if (current.result) {
      current.result = null
      current.changed = true
      render()
    }
    persist()
  }

  function reveal() {
    const row = $('list').querySelector('.current')
    if (!row) return
    const list = $('list')
    const y = row.getBoundingClientRect().top - list.getBoundingClientRect().top
    const overflow = y + row.offsetHeight - list.clientHeight
    if (y < 0 || overflow > 0) list.scrollTop += Math.min(y, overflow)
  }

  function rowFor(item, i) {
    const row = document.createElement('div')
    row.className = 'caseRow' + (current === item ? ' current' : '')
    row.innerHTML = '<button class="showCase"><span class="caption"><span></span><small></small></span><span class="answer"></span></button><button class="rerun"></button>'
    const show = row.firstChild, retry = row.lastChild
    const caption = show.firstChild, answer = show.lastChild
    const r = item.result
    show.setAttribute('aria-pressed', current === item)
    show.title = label(i) + ' 열기'
    caption.firstChild.textContent = label(i)
    const ok = r?.exitCode === 0
    if (r) {
      caption.lastChild.textContent = r.ms != null && r.exitCode != null ? 'exit ' + r.exitCode : status(r)
      caption.lastChild.title = status(r) + (r.ms != null ? ' · ' + r.ms + ' ms' : '')
      if (r.output) showOutput(answer, r)
      else {
        answer.textContent = '출력 없음'
        answer.classList.add('muted')
      }
      if (!ok) row.classList.add('bad')
    } else {
      row.classList.add('pending')
      caption.lastChild.textContent = active === item ? '실행 중' : '대기'
      answer.textContent = active === item ? $('progress').textContent : item.changed ? '다시 실행 필요' : '실행 전'
    }
    icon(caption, !r ? 'waiting' : ok ? 'success' : 'failed')
    show.onclick = () => {
      const selection = window.getSelection()
      if (!selection.isCollapsed && answer.contains(selection.anchorNode)) return
      if ($('io').classList.contains('folded')) $('fold').click()
      select(item)
      persist()
      $('stdin').focus({ preventScroll: true })
      $('input').scrollIntoView({ block: 'nearest' })
    }
    icon(retry, 'play', label(i) + '만 실행')
    retry.disabled = !!active
    retry.onclick = () => { select(item); persist(); run(true) }
    return row
  }
  function render() {
    const multi = items.length > 1
    const count = items.filter(item => item.result).length
    $('total').hidden = $('list').hidden = !multi
    $('total').textContent = count + ' / ' + items.length
    $('total').ariaLabel = items.length + '개 중 결과 ' + count + '개'
    $('empty').hidden = multi || !!active || !!count
    $('busy').hidden = multi || !active
    $('clearOut').disabled = !!active || !count
    $('copyOut').disabled = !items.some(item => item.result?.output)
    $('copyOut').title = $('copyOut').ariaLabel = multi ? '결과 전체 복사' : '결과 복사'
    $('clearOut').title = $('clearOut').ariaLabel = multi ? '결과 전체 지우기' : '결과 지우기'
    $('output').classList.remove('error')
    $('log').hidden = $('result').hidden = multi || !count
    $('log').textContent = $('result').textContent = ''
    $('list').replaceChildren(...(multi ? items.map(rowFor) : []))
    if (!multi && current.result) {
      const r = current.result
      showOutput($('log'), r)
      $('log').scrollTop = 0
      $('output').classList.toggle('error', r.exitCode !== 0)
      $('result').textContent = status(r) + (r.ms == null ? '' : '   ·   ' + r.ms + ' ms' +
        (r.exitCode == null ? '' : '   ·   exit ' + r.exitCode))
    }
    $('run').classList.toggle('stop', !!active)
    $('run').querySelector('span').textContent = active ? '중지' : multi ? '전체 실행' : '실행'
    icon($('run'), active ? 'stop' : 'play')
    $('mode').hidden = !multi || !!active
    $('stdin').readOnly = !!active
    for (const id of ['duplicate','add','clearInput']) $(id).disabled = !!active
  }

  function clear() {
    for (const item of items) {
      item.result = null
      item.changed = false
    }
    render()
  }
  $('clearOut').onclick = clear
  $('copyOut').onclick = () => copy(items.flatMap((item, i) => item.result ?
    [(items.length > 1 ? label(i) + '\n' : '') + item.result.output] : []).join('\n\n'))
  $('mode').onclick = () => menu($('choices').hidden)
  $('all').onclick = () => run()
  $('single').onclick = () => run(true)
  document.addEventListener('click', e => {
    if (!e.target.closest('.runGroup')) menu(false)
  })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('choices').hidden) {
      e.preventDefault()
      menu(false)
      $('mode').focus()
    }
  }, true)
  function start(only) {
    menu(false)
    const queue = only ? [current] : [...items]
    for (const item of queue) {
      item.result = null
      item.changed = false
    }
    return queue
  }
  function progress(text) {
    $('progress').textContent = text
    if (active && items.length > 1) $('list').children[items.indexOf(active)].querySelector('.answer').textContent = text
  }
  function running(item, text = '') {
    active = item
    $('progress').textContent = text
    render()
    if (!item) reveal()
  }
  return { load, snapshot, clear, start, running, progress,
    get multiple() { return items.length > 1 },
    get hasResults() { return items.some(item => item.result) },
  }
}

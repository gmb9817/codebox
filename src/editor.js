import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from '@codemirror/view'
import { history, historyKeymap, defaultKeymap, indentWithTab } from '@codemirror/commands'
import { indentUnit, bracketMatching, indentOnInput, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'
import { cpp } from '@codemirror/lang-cpp'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { tags as t } from '@lezer/highlight'

const language = { cpp, c: cpp, py: python, js: javascript, ts: () => javascript({ typescript: true }) }
const prefs = new Compartment()
const syntax = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.modifier, t.operatorKeyword], color: 'var(--pink)' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.variableName)], color: 'var(--blue)' },
  { tag: [t.number, t.bool, t.constant(t.name)], color: 'var(--orange)' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--purple)' },
  { tag: [t.string, t.special(t.string), t.character], color: 'var(--green)' },
  { tag: [t.meta, t.processingInstruction], color: 'var(--pink)' },
  { tag: [t.operator], color: 'var(--cyan)' },
  { tag: t.comment, color: 'var(--muted)', fontStyle: 'italic' },
])
const preferences = ({ indent, wrap, theme, numbers }) => [
  numbers ? [lineNumbers(), highlightActiveLineGutter()] : [],
  indentUnit.of(' '.repeat(indent)), EditorState.tabSize.of(indent),
  wrap ? EditorView.lineWrapping : [],
  EditorView.darkTheme.of(theme === 'dark'),
]
export function configure(view, settings) {
  view.dispatch({ effects: prefs.reconfigure(preferences(settings)) })
}
export function createEditor(parent, lang, doc, settings, changed) {
  return new EditorView({
    parent, doc,
    extensions: [
      language[lang](), highlightActiveLine(),
      history(), drawSelection(), bracketMatching(), indentOnInput(), closeBrackets(),
      highlightSelectionMatches(), prefs.of(preferences(settings)), syntaxHighlighting(syntax),
      EditorView.contentAttributes.of({ 'aria-label': '소스 코드', spellcheck: 'false' }),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
      EditorView.updateListener.of(update => {
        if (update.selectionSet || update.docChanged) changed(update.docChanged)
      }),
    ],
  })
}

import ist from "ist"
import {eq, doc, p, h1, h2, blockquote} from "prosemirror-test-builder"
import {Plugin, TextSelection} from "prosemirror-state"
import {Node as PMNode} from "prosemirror-model"
import {tempEditor, requireFocus, flush} from "./view.js"

function androidBackspace(d: PMNode, to: number) {
  let keys: string[] = []
  let plugin = new Plugin({props: {handleKeyDown(_view, event) {
    keys.push(event.key)
    return event.key == "Enter" || event.key == "Backspace"
  }}})
  let view = requireFocus(tempEditor({doc: d, plugins: [plugin]}))
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, to)))
  let dom = view.dom
  while (dom.childNodes.length > 1) dom.removeChild(dom.childNodes[1])
  let first = dom.firstChild as HTMLElement
  first.textContent = ""
  first.appendChild(document.createElement("br"))
  flush(view)
  return {keys: keys.join(","), view}
}

describe("Android multi-block backspace", () => {
  it("plain paragraphs", () => {
    ist(androidBackspace(doc(p("one"), p("two"), p("three")), 16).keys, "")
  })
  it("heading then paragraphs", () => {
    let {keys, view} = androidBackspace(doc(h1("one"), p("two"), p("three")), 16)
    ist(keys, "")
    ist(view.state.doc, doc(h1()), eq)
  })
  it("paragraphs then heading", () => {
    ist(androidBackspace(doc(p("one"), p("two"), h1("three")), 16).keys, "")
  })
  it("two heading levels", () => {
    ist(androidBackspace(doc(h1("one"), h2("three")), 10).keys, "")
  })
  it("paragraph then blockquote", () => {
    ist(androidBackspace(doc(p("one"), blockquote(p("three"))), 12).keys, "")
  })
})

// Deleting a selection that starts at the start of a textblock and
// runs to the end of the document can leave a single new empty
// paragraph in the DOM. When the first deleted block differs from it
// (here a heading, in practice a paragraph with a different id
// attribute), the change looks like an inserted block.
function deleteToEnd(d: PMNode, from: number, sendBeforeInput: boolean) {
  let keys: string[] = []
  let plugin = new Plugin({props: {handleKeyDown(_view, event) {
    keys.push(event.key)
    return false
  }}})
  let view = requireFocus(tempEditor({doc: d, plugins: [plugin]}))
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, view.state.doc.content.size - 1)))
  if (sendBeforeInput)
    view.dom.dispatchEvent(new InputEvent("beforeinput", {inputType: "deleteContentBackward", bubbles: true, cancelable: true}))
  let dom = view.dom, start = view.state.doc.resolve(from).index(0)
  while (dom.childNodes.length > start) dom.removeChild(dom.lastChild!)
  dom.appendChild(document.createElement("p")).appendChild(document.createElement("br"))
  flush(view)
  return {keys: keys.join(","), view}
}

describe("Deleting a selection to the end of the document", () => {
  it("isn't read as Enter after a delete input", () => {
    let {keys, view} = deleteToEnd(doc(p("one"), h1("two"), p("three")), 6, true)
    ist(keys, "")
    ist(view.state.doc, doc(p("one"), p()), eq)
  })
  it("is read as Enter without a delete input", () => {
    ist(deleteToEnd(doc(p("one"), h1("two"), p("three")), 6, false).keys, "Enter")
  })
})

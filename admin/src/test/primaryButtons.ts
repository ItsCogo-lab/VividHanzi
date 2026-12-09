/** The main (red) buttons and button-looking links inside `root`: a view should have at most one. */
export function primaryButtons(root: ParentNode = document.body): Element[] {
  return [...root.querySelectorAll('[data-variant="primary"]')]
}

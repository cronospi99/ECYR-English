/**
 * Keeps React working when something else edits the page behind its back. The usual culprit is
 * the browser's own translator (Chrome/Edge "Translate this page", which students use on the
 * English interface): it swaps text for <font> wrappers, so when React later inserts or removes
 * a node next to that text the browser throws "Failed to execute 'insertBefore' / 'removeChild'
 * on 'Node'" and the whole page falls over. Browser extensions can do the same.
 *
 * The fix is the one the React team suggests (facebook/react#11538): when the node React points
 * at is no longer where React left it, do the closest safe thing instead of throwing.
 *  - removeChild: if the node now sits deeper inside this parent (wrapped), remove it from where
 *    it is; if it is already gone, there is nothing to do.
 *  - insertBefore: if the reference node now sits inside a wrapper in this parent, insert before
 *    that wrapper; if it is gone, add at the end.
 * Normal calls (the node is where React expects it) run exactly as before.
 */
let installed = false;

export function guardDomAgainstOutsideEdits(): void {
  if (installed || typeof Node !== 'function' || !Node.prototype) return;
  installed = true;
  const proto = Node.prototype;
  const removeChild = proto.removeChild;
  const insertBefore = proto.insertBefore;

  /** The direct child of `parent` that contains `node`, or null. */
  const childHolding = (parent: Node, node: Node): Node | null => {
    let n: Node | null = node;
    while (n && n.parentNode !== parent) n = n.parentNode;
    return n;
  };

  proto.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode === this) return removeChild.call(this, child) as T;
    if (child.parentNode && this.contains(child)) return removeChild.call(child.parentNode, child) as T;
    return child; // already detached by someone else
  };

  proto.insertBefore = function <T extends Node>(this: Node, node: T, ref: Node | null): T {
    if (!ref || ref.parentNode === this) return insertBefore.call(this, node, ref) as T;
    const holder = childHolding(this, ref);
    return insertBefore.call(this, node, holder) as T; // holder null → append at the end
  };
}

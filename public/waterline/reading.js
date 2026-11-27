// Keep a short phrase together when a paragraph reaches its final line.
const copySelector = 'p,h1,h2,h3,h4,li,dd,figcaption,small,article a';
function protectEnding(element) {
  const node = element.lastChild;
  if (!node || node.nodeType !== Node.TEXT_NODE || element.isContentEditable) return;
  const text = node.data;
  const ending = text.match(/(?:[\p{Script=Han}][，、：；！？。]?){3,4}[）”」]?\s*$/u) ||
    text.match(/(?:[A-Za-zÀ-ž][\w’'–-]*[,;:]?\s+){2}[A-Za-zÀ-ž][\w’'–-]*[.!?,)”]*\s*$/u);
  if (!ending || ending.index < 2) return;
  const span = document.createElement('reading-tail');
  span.className = 'reading-tail';
  span.textContent = node.splitText(ending.index).data;
  node.nextSibling.replaceWith(span);
}
function inspect(root) {
  if (root.matches?.(copySelector)) protectEnding(root);
  root.querySelectorAll?.(copySelector).forEach(protectEnding);
}
inspect(document.body);
new MutationObserver(records => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE && !node.classList.contains('reading-tail')) inspect(node);
      else if (node.nodeType === Node.TEXT_NODE && node.parentElement?.matches(copySelector)) protectEnding(node.parentElement);
    }
  }
}).observe(document.body,{childList:true,subtree:true});
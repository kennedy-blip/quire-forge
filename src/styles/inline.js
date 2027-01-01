// Shared helpers for dynamic values. Never use style="..." attributes.
export function setProp(element, name, value) {
  if (element && typeof element.style === 'object') {
    element.style.setProperty(name, value);
  }
}

export function clearProp(element, name) {
  if (element && typeof element.style === 'object') {
    element.style.removeProperty(name);
  }
}

export function setPropOn(className, name, value) {
  const els = document.querySelectorAll(className);
  for (const el of els) setProp(el, name, value);
}

export function setText(element, value) {
  if (element) element.textContent = String(value);
}

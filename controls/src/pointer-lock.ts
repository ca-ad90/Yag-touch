/**
 * Mobila webbläsare saknar ofta muslåsning. Vi låtsas att den finns, så att yag.im
 * skickar relativa rörelser i de spel som behöver det.
 */
let element: Element | null = null;

export const isLocked = () => element !== null;

export function setLocked(el: Element | null): void {
  if (el === element) return;
  element = el;
  document.dispatchEvent(new Event("pointerlockchange"));
}

export function installPointerLock(): void {
  Object.defineProperty(document, "pointerLockElement", { configurable: true, get: () => element });
  Element.prototype.requestPointerLock = function (this: Element) {
    setLocked(this);
    return Promise.resolve();
  } as typeof Element.prototype.requestPointerLock;
  document.exitPointerLock = () => setLocked(null);
}

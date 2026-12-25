/** The browser's own bar can't read CSS variables, so it gets the page colour of the theme now in use. */
export function paintBar() {
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  if (paper) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper);
}

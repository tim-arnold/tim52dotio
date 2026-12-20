/** Document-relative top, ignoring transforms (ScrollReveal translates sections while they reveal). */
export function docTop(el: HTMLElement): number {
  let y = 0;
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
  return y;
}

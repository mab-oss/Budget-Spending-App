/** Below this width the app uses the phone bottom menu. */
export const NARROW_BREAKPOINT = 900;

/** Height of the bottom menu items, before the phone's safe area. */
export const BOTTOM_BAR_HEIGHT = 56;

export function isNarrowWidth(width: number): boolean {
  return width < NARROW_BREAKPOINT;
}

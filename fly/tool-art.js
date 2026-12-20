// Shared silhouettes for the pack, hotbar and first-person swing.
const shaft = '<path stroke="#63351d" stroke-width="5" d="M4 28L23 9"/><path stroke="#dd9453" stroke-width="2" d="M3 27L22 8"/>'
const shapes = {
  pick: shaft + '<path d="M5 4H18V7H23V11H27V16H30V28H26V21H23V16H19V12H14V9H5Z"/>',
  axe: shaft + '<path d="M9 3H23V7H27V12H30V22H24V19H19V14H14V9H9Z"/>',
  shovel: shaft + '<path d="M15 11L23 3H30V11L22 19H17L15 17Z"/><path fill="none" stroke-width="3" d="M2 25L7 30L12 25L7 20Z"/>',
  sword: shaft + '<path d="M9 18L25 2H30V7L14 23Z"/><path fill="#ffc359" d="M5 16L8 13L19 24L16 27Z"/>',
  shears: '<path d="M10 21L17 8L28 2L20 15L14 23ZM11 3L18 12L22 23L17 24L10 12Z"/><path stroke="#f04e39" stroke-width="4" fill="none" d="M3 21H11V29H3ZM17 21H25V29H17Z"/>',
  hand: '<path fill="#995733" d="M3 13L15 3L28 11V22L16 30L3 23Z"/><path fill="#ffc684" d="M3 13L15 3L28 11L16 20Z"/><path fill="#dd8c57" d="M3 13L16 20V30L3 23Z"/><path fill="#3193ab" d="M3 20L16 27L28 19V25L16 32L3 25Z"/>'
}
export function toolArt (id = 'hand') {
  return '<svg aria-hidden="true" viewBox="0 0 32 32" stroke="#253748" fill="#b0e3ed" stroke-linejoin="round">' + shapes[id] + '</svg>'
}

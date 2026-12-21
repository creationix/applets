// Shared silhouettes for the pack and hotbar.
const shaft = '<path stroke="#63351d" stroke-width="5" d="M4 28L23 9"/><path stroke="#dd9453" stroke-width="2" d="M3 27L22 8"/>'
const shapes = {
  cord:'<path d="M25 26C5 29 1 16 9 8S29 9 24 17S10 20 14 14" fill="none" stroke="#ffce76" stroke-width="5"/>',
  handle:shaft+'<path fill="#83cdb8" d="M6 19L13 26L9 30L2 23Z"/>',
  coil:'<path fill="#64eaff" d="M16 1L25 10V22L16 31L7 22V10Z"/><path stroke="#fd9e55" stroke-width="4" d="M3 12L29 7M3 19L29 14M3 26L29 21"/>',
  shield: '<path d="M3 3H29V19L16 31L3 19Z"/><path fill="#3d6cac" d="M7 7H25V17L16 26L7 17Z"/><path fill="#70fff2" d="M16 8L22 15L16 22L10 15Z"/>',
  magnet: '<path fill="#ff6254" d="M3 4H12V19H20V4H29V24L23 30H9L3 24Z"/><path d="M3 4H12V12H3ZM20 4H29V12H20Z"/>',
  bucket: '<path d="M3 8H29L26 29H6Z"/><path fill="#4d7898" d="M5 10H27L23 16H9Z"/><path fill="none" stroke="#fff" stroke-width="2" d="M5 10L10 3H22L27 10"/>',
  tnt: '<path fill="#f65331" d="M2 6H30V30H2Z"/><path fill="#fff1cc" d="M2 13H30V23H2Z"/><path fill="#212333" d="M5 15H11V17H9V21H7V17H5ZM13 15H19V21H17V17H15V21H13ZM21 15H27V17H25V21H23V17H21Z"/>',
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

window.craftOptions = location.search.slice(1) || 'blast'
if (/CraftTV/.test(navigator.userAgent)) window.craftOptions += '&view=5&shadows=off'
const style = document.createElement('style')
style.textContent = '#share,#fullscreen,#mouse-mode{display:none!important}#pause a{display:block;padding:12px}'
document.head.append(style)

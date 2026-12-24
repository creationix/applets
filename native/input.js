window.craftOptions = location.search.slice(1)
if (/CraftTV/.test(navigator.userAgent)) window.craftOptions += '&view=5&shadows=off'
const style = document.createElement('style')
style.textContent = '#pause a{display:block;padding:12px}'
style.textContent += '#fullscreen,#mouse-mode{display:none!important}'
document.head.append(style)

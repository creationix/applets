// Keep one copy of the story. TV WebViews only send gamepad events to game paths.
;(async () => {
  const embedded = window.frameElement?.id === 'field-guide'
  const manual = document.body.classList.contains('manual')
  const loading = document.getElementById('loading')
  const back = () => {
    if (manual) location.href = '/app/guide/#controls'
    else if (embedded) parent.document.getElementById('close-guide').click()
    else location.href = '/app/'
    return true
  }
  window.tvBack = back
  if (embedded) document.body.classList.add('embedded')
  if (embedded || loading || manual) document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.key!=='Escape') return
    e.preventDefault()
    if (!e.repeat) back()
  })
  if (loading) {
    try {
      const result = await fetch('/')
      const page = new DOMParser().parseFromString(await result.text(), 'text/html')
      if (!result.ok || !page.getElementById('story')) throw Error()
      loading.replaceWith(...page.querySelectorAll('body > header,body > main,body > footer'))
    } catch {
      loading.querySelector('p').textContent = 'Guide unavailable. Reconnect and try again.'
    }
  }
  const header = document.querySelector('header')
  function jump () {
    const section = document.getElementById(location.hash.slice(1))
    if (section) section.scrollIntoView()
  }
  if (loading) jump()
  window.addEventListener('hashchange',jump)
  // Vertical scrolling keeps long stretches of text reachable without a pointer.
  window.guideInput = (step, confirm, cancel) => {
    if (cancel) return back()
    document.body.classList.add('pad')
    if (!step && !confirm) return
    if (Math.abs(step)>1) {
      document.activeElement?.blur()
      scrollBy(0,Math.sign(step)*Math.round(innerHeight*.62))
      return
    }
    const links = [...document.links].filter(a=>a.getClientRects().length)
    const active = links.indexOf(document.activeElement)
    if (confirm && active>=0) return links[active].click()
    const start = header?.getBoundingClientRect().bottom || 0
    const visible = links.findIndex(a=>a.getBoundingClientRect().top>=start && a.getBoundingClientRect().top<innerHeight)
    const i = active>=0 ? active+step : visible>=0 ? visible : 0
    const link = links[(i+links.length)%links.length]
    link?.focus({preventScroll:true})
    if (!link?.closest('header')) link?.scrollIntoView({block:'center'})
  }
  if (!embedded) {
    const script = document.createElement('script')
    script.src = '/fly/menu-pad.js'
    document.body.append(script)
  }
})()

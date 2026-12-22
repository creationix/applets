// Notes from players go to the studio's one inbox. Hosted pages use the
// platform's client. The offline package is a local file that can't import
// it, so it posts the same request itself and reads no answers.
const home = 'https://craft.revision.site'
const hosted = () => /^https?:$/.test(location.protocol)
const client = async () => (await import('/_revision/feedback.js')).feedback

export async function sendNote (text, rating) {
  // A rating with no words still says something.
  const note = text.trim() || 'Rated '+rating+' of 5'
  try {
    if (hosted()) return await (await client()).send(note, rating ? {rating} : {})
    // Offline packages are installed by hand. A store build sets
    // revisionChannel before the page's scripts run.
    const response = await fetch(home+'/_revision/feedback', {
      method:'POST', headers:{'content-type':'application/json'}, credentials:'omit', cache:'no-store',
      body:JSON.stringify({text:note, rating:rating || undefined, channel:globalThis.revisionChannel==='store' ? 'store' : 'test'})
    })
    const body = await response.json().catch(() => ({}))
    return response.ok ? {ok:true, id:body.id} : {ok:false, error:body.error || 'The server answered '+response.status+'.'}
  } catch {
    return {ok:false, error:'Couldn’t reach Tim. Try again when you’re online.'}
  }
}

// Tim's answers to this player's notes, oldest first. None offline.
export async function answers () {
  if (!hosted()) return []
  try { return await (await client()).replies() } catch { return [] }
}
export async function heard (ids) {
  try { await (await client()).heard(ids) } catch {}
}

// Stars, a note and a Send button. Used by the pause menu and the lobby.
export function feedbackForm (root) {
  root.innerHTML = '<div class="stars" role="group" aria-label="Rating, 1 to 5 stars"></div>'+
    '<textarea maxlength="4000" rows="4" aria-label="Your note" placeholder="What should Tim know?"></textarea>'+
    '<button type="button" class="send">Send to Tim</button><p role="status"></p>'+
    '<small>Goes to Tim, who makes Craft, with your rating and the game’s version.</small>'
  const stars = root.querySelector('.stars'), text = root.querySelector('textarea')
  const send = root.querySelector('.send'), status = root.querySelector('[role=status]')
  let rating = 0
  function rate (n) {
    status.textContent = ''
    rating = n===rating ? 0 : n
    stars.querySelectorAll('button').forEach((star,i) => {
      star.textContent = i<rating ? '★' : '☆'
      star.setAttribute('aria-pressed',i<rating)
    })
  }
  for (let n=1;n<=5;n++) {
    const star = document.createElement('button')
    star.type = 'button'
    star.setAttribute('aria-label',n+(n>1 ? ' stars' : ' star'))
    star.onclick = () => rate(n)
    stars.append(star)
  }
  rate(0)
  text.oninput = () => { status.textContent = '' }
  send.onclick = async () => {
    if (!rating && !text.value.trim()) {
      status.textContent = 'Pick some stars or write a note first.'
      return
    }
    send.disabled = true
    status.textContent = 'Sending…'
    const sent = await sendNote(text.value,rating)
    send.disabled = false
    if (sent.ok) {
      text.value = ''
      rate(0)
    }
    status.textContent = sent.ok ? 'Thanks: Tim will see it.' : sent.error
  }
  return { clear () { status.textContent = '' } }
}

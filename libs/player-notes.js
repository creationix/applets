// Notes from players go to the studio's one inbox. Hosted pages use the
// platform's client. The offline package is a local file that can't import
// it, so it posts the same request itself and reads no answers.
import { sharing, hosted } from './sharing.js'

const home = 'https://craft.revision.site'
const client = async () => (await import('/_revision/feedback.js')).feedback

export async function sendNote (text, rating, play) {
  const note = text || 'Rated '+rating+' of 5'
  try {
    if (hosted()) return await (await client()).send(note, {...rating && {rating}, ...play && {play}})
    const response = await fetch(home+'/_revision/feedback', {
      method:'POST', headers:{'content-type':'application/json'}, credentials:'omit', cache:'no-store',
      body:JSON.stringify({text:note, rating:rating || undefined, play, channel:sharing.channel})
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

// Stars, answers to pick and a Send button. Used by the pause menu and the
// lobby. There is no text box: children play this, and may type who they are.
const picks = ['It’s fun','Too hard','Too easy','I got lost','Something broke','It’s slow']
export function feedbackForm (root, play = () => {}) {
  root.innerHTML = '<div class="stars" role="group" aria-label="Rating, 1 to 5 stars"></div>'+
    '<div class="picks" role="group" aria-label="What was it like?"></div>'+
    '<button type="button" class="send">Send to Tim</button><p role="status"></p>'+
    '<small>Goes to Tim, who makes Craft, with the game’s version.</small>'
  const stars = root.querySelector('.stars'), answers = root.querySelector('.picks')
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
  for (const label of picks) {
    const pick = document.createElement('button')
    pick.type = 'button'
    pick.textContent = label
    pick.setAttribute('aria-pressed','false')
    pick.onclick = () => {
      status.textContent = ''
      pick.setAttribute('aria-pressed',pick.getAttribute('aria-pressed')!=='true')
    }
    answers.append(pick)
  }
  const picked = () => [...answers.children].filter(pick => pick.getAttribute('aria-pressed')==='true')
  send.onclick = async () => {
    const chosen = picked()
    if (!rating && !chosen.length) {
      status.textContent = 'Pick some stars or an answer first.'
      return
    }
    send.disabled = true
    status.textContent = 'Sending…'
    const sent = await sendNote(chosen.map(pick => pick.textContent).join(', '),rating,play())
    send.disabled = false
    if (sent.ok) {
      for (const pick of chosen) pick.setAttribute('aria-pressed','false')
      rate(0)
    }
    status.textContent = sent.ok ? 'Thanks: Tim will see it.' : sent.error
  }
  return { clear () { status.textContent = '' } }
}

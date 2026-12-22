import { chapters, pages } from '../libs/quest-book.js'

// The journal shares the workbench modal, mouse lock and pad input.
export function journal (dialog,gear,back) {
  const root = document.createElement('article')
  root.id='journal'
  root.innerHTML='<header><h2>The Shattered Sky</h2><button>Craft</button><button>Close</button></header><aside><strong></strong><span></span></aside><nav></nav><div></div><footer role="status"></footer>'
  dialog.append(root)
  const [craft,close]=root.querySelectorAll('button')
  craft.onclick=back
  close.onclick=()=>dialog.querySelector('header button:last-child').click()
  const list=root.querySelector('div'), status=root.querySelector('footer')
  const book=gear.quest
  let tab=0
  const heading=root.querySelector("h2")
  const tabs=pages.map((name,i)=>{
    const button=document.createElement('button')
    button.textContent=name
    button.onclick=()=>show(i)
    root.querySelector('nav').append(button)
    return button
  })
  function show (page=0,selected) {
    dialog.classList.add('reading')
    tab=page
    const stage=book.chapter()
    const [,name,story,reward]=chapters[Math.min(stage,4)]
    const p=book.target
    const title=stage===5 ? '♛  Sky restored' : (stage+1)+' / 5   '+name
    root.querySelector('strong').textContent=title
    root.querySelector('span').textContent=tab===0 ? (p ? book.title+'   ·   X '+p[0]+'   Y '+p[1]+'   Z '+p[2] :
      stage===5 ? 'The dial names the floating islands. “The Cascades.”' : story) :
      tab===3 ? gear.record.badges.length+' earned · '+gear.record.placed+' blocks placed' :
      (book.marketOpen() ? 'Village market open' : 'Visit a village square to shop')+' · '+gear.stats.gems+' gems'
    if (tab>=4) {
      const {town:t,trust,near}=gear.town.view()
      heading.textContent=t?.name || 'No village yet'
      root.querySelector('strong').textContent='Town council'
      root.querySelector('span').textContent=near
        ? 'Day '+t.day+' · '+t.people+' people · Trust '+trust+' · '+(t.festival?'Lantern festival':t.risk>=5?'Danger near town':'Roads open')
        : !t ? 'Villages lie a short walk from where you landed' : t.lost ? 'Nobody lives here now' : 'Visit X '+t.x+' Z '+t.z+' to participate'
    } else heading.textContent='The Shattered Sky'
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',i===tab))
    list.replaceChildren()
    const rows=book.rows(tab)
    rows.forEach(([icon,label,desc,note,action],i)=>{
      const card=document.createElement('button')
      card.innerHTML='<i></i><strong></strong><em></em><small></small>'
      card.children[0].textContent=icon
      card.children[1].textContent=label
      card.children[2].textContent=note
      card.children[3].textContent=desc
      card.classList.toggle('earned',/^[✓★]|Equipped/.test(note))
      card.onfocus=()=>{status.textContent=desc}
      card.onclick=()=>{
        if (action) {
          const result=action()
          show(tab,i)
          status.textContent=result
        } else status.textContent=desc
      }
      list.append(card)
    })
    const current=tab===0 ? rows.findIndex(r=>!r[3].startsWith('✓')) : 0
    const chosen=list.children[selected??Math.max(0,current)]
    chosen?.focus()
    chosen?.scrollIntoView({block:'nearest'})
    if (tab===4) status.textContent='Set priorities, fund projects and deliver supplies.'
    if (tab===0) status.textContent=stage===5 ? 'Double-tap Jump to fly for free. Your world is yours to keep.' :
      gear.survival ? 'Reward · '+reward : 'Switch to Survival to advance the story.'
  }
  function navigate (step) {
    const focus=document.activeElement
    const i=[...list.children].indexOf(focus)
    const top=[craft,close,...tabs]
    if (i<0) {
      if (step>1) list.firstElementChild.focus()
      else top[(top.indexOf(focus)+Math.sign(step)+top.length)%top.length].focus()
      return
    }
    const cols=getComputedStyle(list).gridTemplateColumns.split(' ').length
    const j=i+Math.sign(step)*(Math.abs(step)>1 ? cols : 1)
    if (j<0) tabs[tab].focus()
    else list.children[Math.min(list.children.length-1,j)].focus()
  }
  gear.town.onReply=text=>{
    if (dialog.open && dialog.classList.contains('reading') && tab>=4) {
      const i=[...list.children].indexOf(document.activeElement)
      show(tab,Math.max(0,i))
      status.textContent=text
    }
  }
  return {show,navigate,get open(){return dialog.classList.contains('reading')}}
}

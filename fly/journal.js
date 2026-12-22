import { villagers } from '../libs/council.js'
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
      stage===5 ? 'Pip reads the name of the floating islands on the dial. “The Cascades.”' : story) :
      tab===3 ? gear.record.badges.length+' earned · '+gear.record.placed+' blocks placed' :
      (book.marketOpen() ? 'Village market open' : 'Visit X 13, Z 15 to shop')+' · '+gear.stats.gems+' gems'
    if (tab>=4) {
      const {town:t,trust,near}=gear.town.view()
      heading.textContent=t.name
      root.querySelector('strong').textContent=tab===4?'Town council':'Village square'
      root.querySelector('span').textContent=near
        ? 'Day '+t.day+' · '+t.people+' people · Trust '+trust+' · '+(t.festival?'Lantern festival':t.risk>=5?'Danger near town':'Roads open')
        : 'Visit X '+t.x+' Z '+t.z+' to participate'
    } else heading.textContent='The Shattered Sky'
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',i===tab))
    list.replaceChildren()
    const rows=book.rows(tab)
    rows.forEach(([icon,label,desc,note,action],i)=>{
      const card=document.createElement('button')
      card.innerHTML='<i></i><strong></strong><em></em><small></small>'
      if (tab===5 && !i) card.classList.add('speech')
      if (card.classList.contains('speech')) {
        const coat=villagers[gear.town.chat.who][2]
        card.style.setProperty('--coat','#'+coat.toString(16).padStart(6,'0'))
      } else card.children[0].textContent=icon
      if (desc==='Decide for the valley') card.classList.add('decision')
      card.children[1].textContent=label
      card.children[2].textContent=note
      card.children[3].textContent=desc
      card.classList.toggle('earned',/^[✓★]|Equipped/.test(note))
      card.onfocus=()=>{status.textContent=desc}
      card.onclick=()=>{
        if (action) {
          const result=action()
          if (tab===0 && result==='Talk') return show(5)
          show(tab,tab===5 ? 0 : i)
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
    if (tab===5) status.textContent='Choose a question or another villager.'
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
    let j=i+Math.sign(step)*(Math.abs(step)>1 ? cols : 1)
    if (tab===5 && i===0 && step>1) j=1
    if (tab===5 && i>0 && i<=cols && step< -1) j=0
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

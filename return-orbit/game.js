import {initial,action,pulse,turn,separate,ready,limits,tick,zone,width} from './motion.js'
import {renderer} from './scene.js'

const $ = id => document.getElementById(id)
const s = initial()
const render = renderer(document.querySelector('canvas'))
const feet = ['collect','dock']
const dark = ['valve','release','split','chute','glide','landed']
const title = $('title'), go = $('go'), pad = $('pad')
const f = n => n.toFixed(1)
const signed = n => (n>0?'+':'')+f(n)
const direction = n => n<0?'←':'→'
const put = (id,value) => {
  const el = $(id)
  if (el.dataset.view===value) return
  el.dataset.view = value
  el.innerHTML = value
}
const cause = () => {
  const v = s.last
  return {speed:'과속 '+f(Math.abs(v.speed))+' > 0.55 m/s',spin:'회전 차 '+Math.abs(v.spin)+' > 3°/s',
    error:'각도 차 '+f(Math.abs(v.error))+' > 6°',open:s.recovery?'안전 간격 미확보':'집게 열림'}[v.cause]
}
function course() {
  const e = s.error, r = s.spin
  if (s.recovery && s.gap<.65) return '제동으로 0.65 m 이상 후퇴'
  if (Math.abs(s.speed)>.55) return s.speed>0?'제동 탭 · 접근 속도를 0.5 이하로':'추진 탭 · 후퇴 속도 줄이기'
  if (s.phase==='collect' && Math.abs(e)>6) return '집게를 '+direction(-e)+' 밀어 홈 맞추기'
  if (s.phase==='dock') {
    const desired = s.recovery || Math.abs(e)<=5 ? 0 : -Math.sign(e)*(Math.abs(e)>14?12:4)
    if (r!==desired) return '자세 '+direction(desired-r)+' '+Math.abs((desired-r)/4)+'칸 · '+(desired?'주황 돌기를 민트 쪽으로':'상대 회전 멈추기')
    if (s.recovery) return '자세를 한 칸씩 왕복 · 회전 확인'
    if (Math.abs(e)>5) return '각도 차 5° 때 반대로 밀어 회전 정지'
  }
  if (s.gap>.55) return s.speed<=0?'추진 탭 · 0.5 m/s로 접근':'간격 0.55 m 안에서 '+(s.gear?'결합':'집기')
  return s.gear ? (s.rebounds?'재결합 가능':'결합 가능')+' · 지금 잠가!' : '고리 정렬 완료 · 집기!'
}
function talk(person,words,picture) {
  put('who',person)
  put('say',words)
  const src = 'art/'+picture+'.png'
  if ($('face').getAttribute('src')!==src) $('face').src=src
}
function flight() {
  const dock = s.phase==='dock'
  const ok = ready(s)&&!s.recovery
  const far = s.gap>.55
  const items = [['gap','간격 m'],['speed','속도 m/s'],['error','각도 °']]
  if (dock) items.push(['spin','회전 °/s'])
  put('meters',items.map(([key,label])=>'<div class="'+(Math.abs(s[key])<=limits[key]?'good':'')+'"><small>'+label+'</small>'+
    (key==='gap'?s.gap.toFixed(2):signed(s[key]))+'</div>').join(''))
  if (s.recoil) talk('카이　 /　 열혈 −1','한 번 더! 줄은 안 끊어졌어.','d1_failure')
  else if (s.burst) talk('카이　 /　 열혈 +1','잡았다, 회전! 다시 붙는다!','d1_roar')
  else if (s.recovery) talk('마루　 /　 래치 반발','떨어져서 회전부터 맞춰.','maru_focus')
  else if (ok) talk('카이','돼!!!','d1_roar')
  else if (dock) talk('마루　 /　 수동 장비 탑재','같이 돌랬지, 눈이 돌랬냐?','maru_focus')
  else talk('마루　 /　 수동 장치 회수','안 된다. 성공 확률 0.1%.','maru_focus')
  put('guide',s.recoil ? cause()+' · '+(s.last.cause==='speed'?'제동!':'후퇴 후 자세 보정') : course())
  $('guide').className = s.recoil?'alert':''
  put('pad','◀　▶<small>'+(dock?'회전':'집게')+' · 밀기<br>A / D</small><div class="ticks"></div>')
  put('go',(dock?'결합':'집기')+'<small>'+(s.recovery?'복구 중':far?'거리 밖':ok?'SPACE':'위험')+'</small>')
  go.className = ok?'':'dim'
  go.disabled = far || s.recovery
}
const lines = {
  tether:['02　안전줄','카이','놓쳤어! 줄부터 감자.','d1_failure','줄 감기','안전줄이 장비를 붙들었다','줄을 감고 제동 후 다시 집기'],
  cargo:['02　수거 완료','카이　 /　 열혈 +1','돼!!! 밸브랑 낙하산 확보!','d1_victory','도킹 진입','03 잔해 회피 → 04 중력 점프 생략','05　민트 돌기에 주황 돌기를 맞춰라'],
  locked:['05　결합 완료','카이　 /　 열혈 +1','0.1%씩 천 번 하면 되지!','d1_roar','귀환선 탑승','✓ 정렬　　 ✓ 속도　　 ✓ 상대 회전','래치 잠금 · 두 선체가 함께 돈다'],
  cabin:['06　귀환 · 이야기','마루','확률 계산은 내가 할게.','maru_focus','재진입','수동 장치 연결 완료','쿵, 쿵. 우리만의 귀환 신호.'],
  valve:['07　전원 소실','카이','계기판이 죽었어. 밸브로 간다!','d1_crisis','◀　수동 밸브　▶','선체 결합 유지　 /　 기계식 바늘','손잡이를 왼쪽으로 밀어 수평 맞추기'],
  release:['07　분리 불량','마루','이걸 놓으면 다시 물려. 넌 가.','maru_focus','마루의 손잡이　▼','왼손으로 래치를 붙들고 있다','오른손의 분리 손잡이를 아래로 당기기'],
  split:['07　모듈 분리','마루','내가 잡고 있을게.','maru_focus','분리 중','마루가 모듈에 남았다','…'],
  chute:['08　단독 하강','카이','마루? … 대답해 봐!','d1_crisis','낙하산 레버','안전핀 해제 준비','레버를 눌러 낙하산 전개'],
  glide:['08　바다 착수','카이','두 곶 사이로… 천천히.','d1_crisis','','',''],
  landed:['08　단독 착수','카이','마루, 나 왔어.','finale_cut4','엔딩 크레딧','',''],
  credits:['귀환 궤도　 /　 엔딩','마루　 /　 별도 구조정','안 된다. 난 승무원 칸이다.','maru_success','다시 출항','','']
}
let prev = ''
function ui() {
  const p=s.phase
  title.hidden=p!=='title'
  if (!title.hidden) {prev=p;return}
  const flying=feet.includes(p), rope=p==='glide', off=dark.includes(p)
  if (p!==prev) {
    $('flight').className=(off?'dark ':'')+(rope?'rope':flying?'':'single')
    pad.hidden=!(rope||flying)
    $('push').hidden=$('brake').hidden=!flying
    go.className=$('guide').className=''
    go.disabled=false
    prev=p
  }
  put('heat',off?'': '열혈　'+Array.from({length:5},(_,i)=>'<i class="'+(i<s.heat?'on':'')+'"></i>').join(''))
  put('chapter',flying?(p==='dock'?'05　회전 도킹':'02　고장 위성 수거'):lines[p][0])
  if (flying) return flight()
  let [,person,words,pic,button,info,hint]=lines[p]
  talk(person,words,pic)
  let key='SPACE'
  if (p==='tether') info=cause()+'　 /　 열혈 −1'
  if (p==='valve') {
    key='좌우 드래그　 /　 A · D'
    hint=Math.abs(s.needle)<4?'손을 놓고 수평 유지':direction(-s.needle)+' 밸브를 밀어 바늘을 가운데로'
    if(s.reserve) info='진입 지연 · 예비 수역으로 전환'
  }
  if (p==='release') key='아래로 드래그　 /　 S × 4'
  if (p==='split') key=''
  if (rope) {
    const diff=zone(s)-s.x
    info=(s.reserve?'예비':'주')+' 수역　 /　 '+(Math.abs(diff)<=width(s)?'부표 사이':'부표 쪽으로 '+direction(diff))
    hint=s.burst?s.miss+' · 바람을 타고 예비 수역 재접근':Math.abs(diff)<=width(s)?'줄을 놓고 흔들림이 멎기를 기다려':'해당 줄을 아래로 당겨 부표 사이로'
    put('pad','◀ 왼쪽 줄<small>당기기 ↓　A</small>')
    button='오른쪽 줄 ▶'
    key='당기기 ↓　D'
  }
  if (p==='landed') {
    info=(s.reserve?'예비':'주')+' 수역　 /　 단독 착수'
    hint=s.age<1?'물보라가 가라앉는다':s.age<2?'쿵.':'…'
  }
  if (p==='credits') {
    info=f(s.clock)+'초　 /　 도킹 반발 '+s.rebounds+'회　 /　 회복 '+s.recoveries+'회'
    hint='카이와 마루　·　귀환 기록 끝'
  }
  go.disabled=p==='split'||(p==='landed'&&s.age<2.5)
  put('go',button+'<small>'+key+'</small>')
  put('meters',info)
  put('guide',hint)
}
let drag=null
function light(b) {
  b.animate([{filter:'brightness(1.55)',transform:'scale(.94)'},{filter:'brightness(1)',transform:'scale(1)'}],{duration:180})
}
function down(e) {
  if (e.button!==0) return
  const b=e.currentTarget
  e.preventDefault()
  if (b!==canvas) light(b)
  if (b===$('push')||b===$('brake')) pulse(s,b===$('push')?1:-1)
  else if (b===pad || ['release','valve','glide'].includes(s.phase)) {
    if (drag) return
    b.setPointerCapture(e.pointerId)
    drag={id:e.pointerId, x:e.clientX,y:e.clientY,phase:s.phase,b}
  } else action(s)
  ui()
}
for (const b of document.querySelectorAll('button')) b.addEventListener('pointerdown',down)
const canvas=document.querySelector('canvas')
canvas.addEventListener('pointerdown',e=>{
  if (!['release','valve'].includes(s.phase)) return
  const rect=canvas.getBoundingClientRect()
  const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
  if (s.phase==='release'?x>.59&&y>.25:x>.25&&x<.75&&y>.53) down(e)
})
window.addEventListener('pointermove',e=>{
  if (!drag||drag.id!==e.pointerId||drag.phase!==s.phase) return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if (s.phase==='release') {
    separate(s,dy/44)
    drag.y=e.clientY
  } else if (s.phase==='glide') {
    const steps=Math.floor(dy/9)
    if (steps>0) {
      turn(s,steps*(drag.b===pad?-1:1))
      drag.y+=steps*9
    }
  } else {
    const steps=Math.trunc(dx/8)
    if (steps) {
      turn(s,steps)
      drag.x+=steps*8
    }
  }
})
for(const type of ['pointerup','pointercancel','lostpointercapture','blur']) window.addEventListener(type,e=>{
  if (type==='blur'||drag?.id===e.pointerId) drag=null
})
window.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey) return
  switch(e.code) {
    case 'KeyA': case 'ArrowLeft': turn(s,-1); break
    case 'KeyD': case 'ArrowRight': turn(s,1); break
    case 'KeyW': case 'ArrowUp': pulse(s,1); break
    case 'KeyS': case 'ArrowDown': s.phase==='release'?separate(s,.25):pulse(s,-1);break
    case 'Space': case 'Enter': action(s);break
    default:return
  }
  e.preventDefault()
  const control=['KeyA','ArrowLeft','KeyD','ArrowRight'].includes(e.code)?(s.phase==='valve'||(s.phase==='glide'&&['KeyD','ArrowRight'].includes(e.code))?go:pad):
    ['KeyW','ArrowUp'].includes(e.code)?$('push'):['KeyS','ArrowDown'].includes(e.code)&&s.phase!=='release'?$('brake'):go
  light(control)
  ui()
})
let last=performance.now()
document.addEventListener('visibilitychange',()=>{last=performance.now();drag=null})
function frame(t) {
  let dt=Math.max(0,Math.min(.15,(t-last)/1000))
  last=t
  if (!document.hidden) {
    while(dt>0) {
      const step=Math.min(dt,1/120)
      tick(s,step)
      dt-=step
    }
    ui()
    if(s.phase!=='title') render(s)
  }
  requestAnimationFrame(frame)
}
window.readOrbit=()=>structuredClone(s)
requestAnimationFrame(frame)

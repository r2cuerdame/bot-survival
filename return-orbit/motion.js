export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const wrap = n => (n + 540) % 360 - 180
export const limits = {gap: .55, speed: .55, error: 6, spin: 3}
export function initial() {
  return {phase:'title', age:0, clock:0, heat:2, failures:0, rebounds:0, recoveries:0,
    gap:2.5, speed:1, theta:0, error:0, spin:0, flash:0, recoil:0, recovery:false,
    tilt:28, needle:28, pull:0, x:-48, vx:0, height:100, fall:22, rope:0,
    reserve:false, passes:0, last:null, result:null, burst:0, gear:false}
}
export function enter(s,phase) {
  s.phase = phase
  s.age = 0
}
export function ready(s) {
  return Object.keys(limits).every(k => Math.abs(s[k]) <= limits[k])
}
const reason = s => Math.abs(s.speed)>limits.speed ? 'speed' :
  Math.abs(s.spin)>limits.spin ? 'spin' : Math.abs(s.error)>limits.error ? 'error' : 'open'
function reject(s) {
  s.last = {cause:reason(s), speed:s.speed, spin:s.spin, error:s.error, gap:s.gap, time:s.clock}
  s.failures++
  s.heat = Math.max(0,s.heat-1)
  s.recoil = 2.2
  s.speed = -.5
  s.gap = Math.max(.01,s.gap)
  if (s.phase==='collect') enter(s,'tether')
  else {
    s.rebounds++
    s.recovery = true
    s.corrected = false
  }
}
export function pulse(s,sign) {
  if (!['collect','dock'].includes(s.phase)) return
  s.speed = clamp(s.speed+sign*.5,-2,2)
  s.flash = sign*.35
}
export function turn(s,steps) {
  if (s.phase==='dock') {
    s.spin = clamp(s.spin+4*steps,-48,48)
    s.corrected = true
  }
  if (s.phase==='collect') s.error = wrap(s.error+steps*3)
  if (s.phase==='valve') s.needle = clamp(s.needle+steps*4,-52,52)
  if (s.phase==='glide') {
    s.rope = Math.sign(steps)
    s.tension = .32
    s.vx = clamp(s.vx + steps*12,-62,62)
  }
}
export function separate(s,amount) {
  if (s.phase!=='release') return
  s.pull = clamp(s.pull+amount,0,1)
  if (s.pull>=1) enter(s,'split')
}
export function action(s) {
  switch (s.phase) {
    case 'title': enter(s,'collect'); break
    case 'tether':
      s.gap = 2
      s.speed = 1
      s.recoil = 0
      enter(s,'collect')
      break
    case 'collect':
    case 'dock':
      if (s.gap>limits.gap || s.recovery) break
      if (!ready(s)) {reject(s); break}
      s.heat = Math.min(5,s.heat+1)
      s.gap = s.speed = s.error = s.spin = s.recoil = 0
      s.gear = true
      enter(s,s.phase==='collect'?'cargo':'locked')
      break
    case 'cargo':
      Object.assign(s,{gap:3,speed:0,error:-18,spin:-12,theta:18})
      enter(s,'dock')
      break
    case 'locked': enter(s,'cabin'); break
    case 'cabin': enter(s,'valve'); break
    case 'chute': enter(s,'glide'); break
    case 'landed': if(s.age>=2.5) enter(s,'credits'); break
    case 'credits': Object.assign(s,initial()); break
  }
}
export const zone = s => s.reserve ? 59 : 0
export const width = s => s.reserve ? 26 : 15
export function tick(s,dt) {
  s.age += dt
  if (!['title','landed','credits'].includes(s.phase)) s.clock += dt
  s.flash = Math.sign(s.flash)*Math.max(0,Math.abs(s.flash)-dt)
  s.recoil = Math.max(0,s.recoil-dt)
  s.burst = Math.max(0,s.burst-dt)
  if (['collect','dock','tether','locked'].includes(s.phase)) {
    if (s.phase==='dock'||s.phase==='locked') s.theta = wrap(s.theta+12*dt)
    s.error = wrap(s.error+s.spin*dt)
    s.gap = clamp(s.gap-s.speed*dt,0,3.45)
    if (s.gap>=3.45 && s.speed<0) s.speed = 0
    if (s.gap===0 && s.speed>0) {
      if (!ready(s)||s.recovery) reject(s)
      else s.speed = 0
    }
    if (s.recovery && s.gap>=.65 && Math.abs(s.spin)<=3 && s.corrected) {
      s.recovery = false
      s.heat++
      s.recoveries++
      s.burst = 1.4
      s.recoil = 0
    }
  }
  if (s.phase==='valve') {
    s.tilt += (s.needle-s.tilt)*(1-Math.exp(-dt*4))
    s.hold = Math.abs(s.tilt)<4 && Math.abs(s.needle)<4 ? (s.hold||0)+dt : 0
    if (s.age>10) s.reserve = true
    if (s.hold>.55) enter(s,'release')
  }
  if (s.phase==='split' && s.age>=2.4) enter(s,'chute')
  if (s.phase==='glide') {
    s.tension = Math.max(0,(s.tension||0)-dt)
    if (!s.tension) s.rope = 0
    s.vx *= Math.exp(-dt*1.35)
    s.x = clamp(s.x+s.vx*dt,-96,112)
    s.tilt += (.36*s.vx-s.tilt)*(1-Math.exp(-dt*4))
    s.fall += (9-s.fall)*(1-Math.exp(-dt*1.5))
    s.height -= s.fall*dt
    if (s.height<=0) {
      const miss = Math.abs(s.x-zone(s))>width(s) ? '수역 밖' :
        Math.abs(s.tilt)>5 ? '기체 기울어짐' :
        Math.abs(s.vx)>8 || s.fall>10 ? '속도 초과' : ''
      if (miss) {
        s.miss = miss
        s.passes++
        s.reserve = true
        s.height = 55
        s.burst = 2
      } else {
        s.result = {x:s.x, tilt:s.tilt, vx:s.vx, fall:s.fall, reserve:s.reserve}
        enter(s,'landed')
      }
    }
  }
}

import {clamp,zone,width} from './motion.js'

const rad=Math.PI/180, tau=Math.PI*2
const ink='#061320', gold='#ffab37', mint='#5effe3', white='#e9f5ef'
export function renderer(canvas) {
  const c=canvas.getContext('2d',{alpha:false})
  const images={}
  for(const key of ['finale_cut4','d1_duo_stage','maru_success','maru_focus']) {
    images[key]=new Image()
    images[key].src='art/'+key+'.png'
  }
  let h,mid
  const at=(x,y,a,fn)=>{
    c.save()
    c.translate(x,y)
    c.rotate(a*rad)
    fn()
    c.restore()
  }
  function grad(y,b,...colors) {
    const g=c.createLinearGradient(0,y,0,b)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  function paint(color,line,w=2) {
    if(color){c.fillStyle=color;c.fill()}
    if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
  }
  function box(x,y,w,l,col,r=0,line) {
    c.beginPath()
    c.roundRect(x,y,w,l,r)
    paint(col,line)
  }
  function dot(x,y,r,col,line,w) {
    c.beginPath();c.arc(x,y,r,0,tau);paint(col,line,w)
  }
  function path(points,col,line,w) {
    c.beginPath()
    for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
    if(col)c.closePath()
    paint(col,line,w)
  }
  const line=(pts,col,w)=>path(pts,null,col,w)
  function word(str,x,y,size=13,color=white) {
    c.textAlign='center'
    c.font='900 '+size+'px "Malgun Gothic",sans-serif'
    c.fillStyle=color
    c.fillText(str,x,y)
  }
  const metal=(y,l)=>grad(y,y+l,'#f1f6e6','#8faaba','#465d78','#24314a')
  function sky(s) {
    box(0,0,360,h,grad(0,h,'#030915','#0a2645','#386ba0'))
    for(let i=1;i<=155;i++) {
      const x=(i*131.39+s.clock*.9)%362,y=(i*i*13.79)%h
      dot(x,y,i%9?.6:1.3,i%7?'#bddfffaa':'#fff')
      if(i%29===0) line([x-4,y,x+4,y],'#d6ffff88',.7)
    }
    at(178,h*.73,s.phase==='locked'?0:Math.sin(s.clock*.7)*3-8,()=>{
      c.shadowColor='#6deaff'
      c.shadowBlur=22
      dot(0,526,540,grad(-14,120,'#ffffff','#75d4f2','#1b6ba8','#0b2a58'),'#d1ffff',3)
      c.shadowBlur=0
      for(let i=0;i<125;i++){
        const x=(i*71.33+s.clock*2)%520-260,y=x*x/1010+(i*i*23.07)%160
        line([x-12,y,x,y-1,x+16,y+1,x+28,y],'#eefcff44',2+i%6)
      }
    })
  }
  function nozzle(x,y,lit) {
    at(x,y,0,()=>{
      box(-15,-11,30,39,metal(-11,39),6,ink)
      box(-17,8,34,11,'#fa722d',2,ink)
      box(-13,21,26,9,'#101a29',2,'#7893aa')
      if(lit) {
        c.shadowColor='#00d9ff';c.shadowBlur=16
        path([-11,27,11,27,5,52,0,72,-6,52],grad(27,72,'white','#60faff','#229aff00'))
      }
    })
  }
  function port(a,r,probe,lock) {
    c.save()
    c.rotate(45*rad)
    c.scale(1,.78)
    if(!probe) {
      dot(0,-10,r+6,'#435674',ink,4)
      dot(0,0,r+5,metal(-r,2*r),ink,3)
      dot(0,0,r-5,'#182537',ink)
      dot(0,0,r-14,'#425061','#a9c0c9',2)
      dot(0,0,r-23,grad(-r,r,'#010611','#154364'),ink,4)
    }
    c.rotate((a-45)*rad)
    const color=probe?gold:mint
    dot(0,0,r,null,ink,6)
    dot(0,0,r,null,color,2.5)
    for(let i=0;i<24;i++) at(0,0,i*15,()=>{
      if(!probe) box(-3,-r+4,6,8,i%3?'#597587':'#d6faff',1)
      else line([0,-r-1,0,-r+(i%3?4:8)],gold,2)
    })
    if(probe){
      path([-10,-r+12,0,-r-12,10,-r+12],gold,ink,2)
      line([-8,0,8,0],gold,2);line([0,-8,0,8],gold,2)
      for(const side of [-1,1]) at(0,0,side*90,()=>{
        box(-11,-r-(lock?20:12),22,19,metal(-r-16,22),3,ink)
        box(-9,-r-(lock?20:12),18,6,lock?mint:gold,2)
      })
    }else{
      path([-15,-r-14,-8,-r+4,8,-r+4,15,-r-14,7,-r-14,0,-r-5,-7,-r-14],mint,ink)
    }
    c.restore()
  }
  function orbit(s) {
    sky(s)
    const salvage=!s.gear||s.phase==='cargo', locked=['locked','cargo'].includes(s.phase)
    const x=227,y=mid-46
    const depth=s.gap/(8.7-.6*s.gap)
    const dx=x-depth*181,dy=y+depth*148
    at(x,y,43,()=>{
      box(-46,-240,92,227,metal(-230,230),10,ink)
      for(let i=-214;i<-35;i+=33) box(-54,i,108,12,metal(i,12),3,ink)
      for(const a of [-1,1]) {
        at(a*57,-89,90*a,()=>{
          box(-26,-146,52,140,'#263968',2,'#8cabbf')
          for(let j=1;j<10;j++)line([-25,-j*14,25,-j*14],'#657fb2',1)
          line([0,-146,0,-6],'#93b9d9',2)
        })
      }
      if(salvage) {
        box(-50,-52,100,76,metal(-52,76),10,ink)
        box(-37,-38,74,52,'#e39229',6,ink)
        dot(0,0,23,ink,mint,6)
      }
    })
    if(!salvage) at(x,y,0,()=>port(s.theta,69,false,locked))
    if(salvage) {
      c.beginPath();c.moveTo(x+33,y+24);c.quadraticCurveTo(294,dy+95,dx-30,dy+62)
      paint(null,ink,6);paint(null,gold,2)
    }
    line([x,y,dx,dy],'#fff9',1)
    for(let i=.5;i<s.gap;i+=.5) dot(x-181*i/(8.7-.6*i),y+148*i/(8.7-.6*i),2,white)
    at(dx,dy,43,()=>{
      const length=salvage?37:48
      for(const side of [-1,1]){
        box(side*25-7,length-24,14,60,metal(length-24,60),4,ink)
        nozzle(side*39,length+39,s.flash>0)
        if(s.flash<0)at(side*39,length+40,180,()=>nozzle(0,0,true))
      }
      box(-36,length,72,94,metal(length,94),12,ink)
      box(-38,length+13,76,17,'#ea5b2e',4,ink)
      for(const side of [-1,1]){
        box(side*31-2,length+35,4,41,'#93a5a7',2)
        for(let j=0;j<4;j++) dot(side*28,length+40+j*9,1.5,ink)
        dot(side*26,length+22,3,mint,ink,1)
      }
      box(-21,length+36,42,47,'#17263b',5,ink)
      for(let j=0;j<4;j++) box(-15,length+43+j*9,30,3,'#608490')
      if(salvage)at(0,0,s.error-43,()=>{
        for(const side of [-1,1]){
          const g=locked?19:34+Math.min(10,s.gap*9)
          const p=[0,43,g*side,20,g*side,-8,(g-12)*side,-19]
          line(p,ink,13);line(p,gold,8)
          dot(g*side,20,6,'#9cbace',ink)
        }
        line([-10,0,10,0],white,2)
        line([0,-10,0,10],white,2)
      })
    })
    if(!salvage) at(dx,dy,0,()=>port(s.theta+s.error,49+depth*14,true,locked||s.recoil>2.02))
    if(s.recoil>1.55||locked&&s.age<.65){
      const t=locked?s.age:2.2-s.recoil
      for(let i=0;i<22;i++)at(x,y,137*i,()=>{
        const r=42+t*(48+i*6)
        line([0,r,0,r+13*(1-t)],locked?mint:gold,2)
      })
    }
    box(12,13,130,30,'#071320ed',5)
    word(locked?'◆  잠금 완료':salvage?'◎  수동 장치':'▽ 표적　▲ 내 기체',77,33,13,locked?mint:white)
    if(!locked) {
      const speed=s.speed,g=clamp(speed*39,-60,60)
      box(13,51,32,150,'#071320b0',15)
      line([20,126,38,126],white,1.5)
      if(speed) {
        line([29,126,29,126-g],speed>.55?'#ff7046':mint,4)
        at(29,126-g,speed<0?180:0,()=>path([-7,3,0,-8,7,3],speed>.55?'#ff7046':mint))
      }
    }
  }
  function memory(s) {
    const t=s.age-(s.phase==='cargo'?.8:0), alone=s.phase==='landed'
    const img=images.finale_cut4
    const scale=Math.max(360/img.width,h/img.height)
    const w=img.width*scale,l=img.height*scale
    const left=Math.min(0,320-.84*w),top=Math.min(0,mid*.56-l*.23)
    c.drawImage(img,left,top,w,l)
    if(!alone){
      box(0,0,360,h,'#08214655')
      c.save()
      c.translate(left,top)
      c.scale(w/654,l/748)
      c.beginPath()
      c.moveTo(352,125);c.lineTo(616,85);c.lineTo(642,359)
      c.lineTo(401,344);c.closePath()
      c.moveTo(533,103);c.lineTo(555,65);c.lineTo(593,227);c.lineTo(520,233);c.closePath()
      c.clip('evenodd')
      box(333,70,330,300,grad(74,350,ink,'#1e455b','#c3e2ec'))
      for(let i=0;i<80;i++)dot(350+i*43%300,90+i*i*2.47%260,1.6,white)
      c.restore()
      const duo=images.d1_duo_stage
      c.drawImage(duo,326,210,190,210,210,mid-61+Math.sin(t*3)*3,150,166)
    }
    if(alone&&t<1.2)for(let i=0;i<90;i++) {
      const u=t*1.2+i%8/26
      dot(i*131%360,h+10-(h*.85+i%80)*4*u*(1-u),2+i%6,'#f4ffffcb')
    }
    for(const [a,x] of [[alone?1:.4,182],[1.16,292]]) {
      if(alone&&x===292)continue
      if(t>=a&&t<a+.55) {
        dot(x,mid,10+(t-a)*50,null,'#fff4be',3)
        word('쿵',x,mid-36,24,'#fff')
      }
    }
  }
  function cockpit(s) {
    const sea=['glide','chute'].includes(s.phase)
    const split=s.phase==='split'?clamp(s.age/2,0,1):0
    const y=mid-12
    at(180,y,s.tilt,()=>{
      box(-500,-600,1000,600,sea?grad(-180,0,'#2587bb','#ffedc6'):grad(-180,0,'#04090f','#331a17','#e56320','#fff494'))
      box(-500,0,1000,600,grad(0,210,'#94e6f1','#2478a4','#19365a'))
      for(let i=0;i<120;i++) {
        const a=(119*i+s.age*9)%640-320,b=i*i*7.17%280
        line([a,b,a+8+b/12,b],i%3?'#cefdff88':'#fff8d488',1.6)
      }
      if(sea) {
        const t=1-s.height/100
        const center=(zone(s)-s.x)*.92
        for(const side of [-1,1])at(center,0,0,()=>{
          path([side*55,12,side*110,-18,side*180,-31,side*500,-60,side*500,13],'#46606b')
          path([side*55,12,side*129,0,side*185,-24,side*500,10,side*500,21],'#627e73')
          const bx=side*width(s)*.92,by=32+t*57
          box(bx-4,by-16,8,18,'#fc5429',3,ink)
          box(bx-4,by-10,8,4,white)
          line([bx-10,by,bx+10,by],white,2)
        })
      } else {
        for(let i=0;i<55;i++){
          const x=(i*83+s.age*180)%700-350
          const b=(i*23%210)-160
          line([x,b,x+42,b+4],'#ff993a88',2)
        }
      }
    })
    if(!sea) {
      at(180,y-42,0,()=>{
        box(-138,-17,129,36,metal(-17,36),5,ink)
        box(-53,-24,28,50,'#e3852b',5,ink)
        at(split*205,-split*70,split*30,()=>{
          box(10,-19,134,40,metal(-19,40),5,ink)
          box(48,-34,70,70,metal(-34,70),12,ink)
          box(28,-25,18,51,'#dd7130',2,ink)
          box(-18,-13,38,27,split?'#202932':gold,3,ink)
          for(let i=-14;i<15;i+=9) line([i,10,i+6,-10],ink,4)
        })
      })
    }
    for(const side of [-1,1]) at(180,0,0,()=>{
      if(side===-1)c.scale(-1,1)
      path([180,0,102,0,154,54,159,h-52,120,h,180,h],'#192632',ink,4)
      line([103,0,154,54,159,h-52,120,h],'#907355',5)
      for(let i=60;i<h-60;i+=44) dot(170,i,4,'#66717b',ink)
      line([24,y,98,y],ink,5)
      line([24,y,98,y],white,2)
    })
    box(0,h-27,360,30,metal(h-27,50),2,ink)
    if(sea) {
      line([180,y-8,180,y+100],'#fff9',2)
      path([169,y,191,y,180,y+13],gold,ink)
      if(s.phase==='glide'){
        for(const side of [-1,1]){
          const t=s.rope===side
          const pts=[180+side*98,0,180+side*(t?102:130),h*.5,180+side*113,h-(t?0:32)]
          line(pts,ink,8);line(pts,t?gold:white,4)
        }
        for(let i=-4;i<=4;i++)dot(180+i*30,-18+Math.min(1,s.age*2)*22,24,i%2?white:'#dc5030',ink)
      }
    } else if(s.phase==='valve') {
      const b=h-55
      dot(180,b,62,'#191e26',ink,6)
      for(let i=-6;i<=6;i++) at(180,b,i*10,()=>line([0,-57,0,-47],i?'#d8c8a8':gold,3))
      at(180,b,s.needle,()=>{
        path([-4,0,0,-46,4,0],gold)
        box(-63,-9,126,18,gold,6,ink)
        for(let i=-57;i<58;i+=14)line([i,7,i+8,-7],ink,6)
      })
      dot(180,b,14,metal(b-14,28),ink)
    }
    if (['release','split'].includes(s.phase)) {
      at(180+split*205,y+24-split*70,split*30,()=>{
        box(75,-47,24,112,'#192129',6,'#cbab7e')
        const right=-29+s.pull*78
        box(52,right-9,70,19,gold,6,ink)
        for(let j=58;j<116;j+=14) line([j,right+6,j+8,right-6],ink,6)
        const arm=(pts,x,y)=>{
          line(pts,ink,18);line(pts,'#aaa69a',10)
          dot(x,y,12,metal(y-9,21),ink)
          line([x-12,y-8,x-15,y+5,x-8,y+12],gold,5)
          line([x+12,y-8,x+15,y+5,x+8,y+12],gold,5)
        }
        arm([-33,24,-65,8,-33,-60],-33,-60)
        arm([32,24,51,36,84,right],84,right)
        box(-41,-5,82,77,metal(-5,95),28,ink)
        box(-40,38,80,23,'#ad4928',10,ink)
        dot(0,34,15,'#273544',ink);dot(0,34,10,gold)
        line([-8,-20,-18,-55],gold,5);dot(-18,-55,5,gold,ink)
        box(-36,-39,72,52,metal(-39,77),19,ink)
        box(-29,-28,58,30,ink,10,'#ab8139')
        for(const a of [-1,1])line([a*7,-11,a*21,-15],gold,5)
        if(!split)word('▼',105,right+28,18,gold)
      })
    }
    if(s.phase==='valve'&&s.age<1) box(0,0,360,h,'rgba(0,0,0,'+(.96*(1-s.age))+')')
  }
  function credits(s){
    sky(s)
    box(39,mid-120,282,240,'#fcf3d9',10,ink)
    word('해상 구조 기록　 /　 02',180,mid-92,17,ink)
    c.drawImage(images.maru_success,65,mid-76,102,125)
    word('□ 장비',234,mid-42,18,ink)
    word('□ 승무원',242,mid+16,18,ink)
    const u=clamp((s.age-.65)*2,0,1)
    line([211,mid-46+u*58,284,mid-70+u*58],'#b35124',6)
    if(u===1)word('✓',208,mid+17,26,'#257059')
    word('승무원 둘, 귀환 완료.',180,mid+87,18,ink)
  }
  return s=>{
    const w=canvas.clientWidth,l=canvas.clientHeight
    const ratio=Math.min(2,devicePixelRatio)
    const px=Math.round(w*ratio),py=Math.round(l*ratio)
    if(canvas.width!==px||canvas.height!==py){
      canvas.width=px;canvas.height=py
      h=l*360/w;mid=h/2
      c.setTransform(px/360,0,0,py/h,0,0)
      c.lineCap=c.lineJoin='round'
    }
    if(['dock','locked','collect','tether'].includes(s.phase)) orbit(s)
    else if(s.phase==='cargo' && s.age<.8) orbit(s)
    else if(['cargo','cabin','landed'].includes(s.phase)) memory(s)
    else if(s.phase==='credits') credits(s)
    else cockpit(s)
  }
}

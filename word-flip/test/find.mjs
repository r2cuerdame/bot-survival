const BLOCK='곰물불벽강범담논산독'.split(''),PASS='문북별감공벌꿈꿀달굴묵국돌돈'.split('')
const V=new Set([...BLOCK,...PASS]),B=new Set(BLOCK)
const I='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split(''),F=['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'],M='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('')
const sp=c=>{const n=c.charCodeAt(0)-44032;return[I[n/588|0],M[(n%588)/28|0],F[n%28]]}
const jo=(a,b,c)=>String.fromCharCode(44032+I.indexOf(a)*588+M.indexOf(b)*28+F.indexOf(c))
const R={ㄱ:'ㄴ',ㄴ:'ㄱ',ㄹ:'ㄹ',ㅁ:'ㅁ',ㅇ:'ㅇ'},RV={ㅗ:'ㅜ',ㅜ:'ㅗ'}
const flip=c=>{const[a,b,f]=sp(c);return R[a]&&RV[b]&&R[f]?jo(R[f],RV[b],R[a]):null}
const adv=(w,k)=>{while(k<w.length&&!B.has(w[k]))k++;return k}
function moves(w){const o=[];for(let i=0;i<w.length;i++){const f=flip(w[i]);if(f&&V.has(f)&&f!==w[i]){const n=[...w];n[i]=f;o.push([`${w[i]}>${f}`,n])}
for(let j=i+1;j<w.length;j++){const a=sp(w[i]),b=sp(w[j]);if(a[2]===b[2])continue;const x=jo(a[0],a[1],b[2]),y=jo(b[0],b[1],a[2]);if(V.has(x)&&V.has(y)){const n=[...w];n[i]=x;n[j]=y;o.push([`${w[i]}${w[j]}>${x}${y}`,n])}}}return o}
export function solve(w){const s=[w,adv(w,0)],seen=new Map([[w.join('')+s[1],1]]);let q=[[...s,[]]],sols=[],d=0
while(q.length&&!sols.length){const nq=[];for(const[a,k,p]of q){if(k>=a.length){sols.push(p);continue}for(const[m,n]of moves(a)){const nk=adv(n,k),key=n.join('')+nk;if(!seen.has(key)||seen.get(key)===d+1){if(!seen.has(key))seen.set(key,d+1);nq.push([n,nk,[...p,m]])}}}if(sols.length)break;q=nq;d++}
return{len:sols[0]?.length??-1,sols:sols.length,first:sols[0],states:seen.size}}
if(process.argv[2]){console.log(JSON.stringify(solve(process.argv[2].split(''))))}else{
const A=[...V];console.log('flips',A.map(c=>[c,flip(c)]).filter(x=>V.has(x[1])).map(x=>x.join('>')).join(' '))
const res=[];for(const a of A)for(const b of A){const r=solve([a,b]);if(r.len>0)res.push([a+b,r])}
console.log('two');for(const[w,r]of res.sort((x,y)=>y[1].len-x[1].len).slice(0,45))console.log(w,r.len,r.sols,r.states,r.first.join(' '))
const t=[];for(const a of A)for(const b of A)for(const c of A){const r=solve([a,b,c]);if(r.len>=3)t.push([a+b+c,r])}
console.log('three',t.length);for(const[w,r]of t.sort((x,y)=>y[1].len-x[1].len||x[1].sols-y[1].sols).slice(0,60))console.log(w,r.len,r.sols,r.states,r.first.join(' '))}

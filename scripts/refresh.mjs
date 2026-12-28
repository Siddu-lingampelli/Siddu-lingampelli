// Run with Node 22+ at repository root. Only the two generated SVGs are updated.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const login='Siddu-lingampelli'
const query=`query Profile($login:String!, $cursor:String) {
 user(login:$login) {
   followers { totalCount }
   repositories(first:100,after:$cursor,ownerAffiliations:[OWNER],privacy:PUBLIC) {
     nodes { stargazerCount primaryLanguage { name } }
     pageInfo { hasNextPage endCursor }
   }
   contributionsCollection {
     contributionCalendar {
       weeks { contributionDays { date contributionCount } }
     }
   }
 }
}`
async function load(){
 const token=process.env.GITHUB_TOKEN
 if(!token) throw Error('GITHUB_TOKEN is required for a live refresh.')
 const repos=[]
 let cursor=null,user
 do {
  const res=await fetch('https://api.github.com/graphql',{
    method:'POST',signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'Siddu-profile'},
    body:JSON.stringify({query,variables:{login,cursor}})
  })
  if(!res.ok)throw Error('GitHub returned '+res.status)
  const body=await res.json()
  if(body.errors?.length)throw Error(body.errors.map(x=>x.message).join(', '))
  user=body.data.user
  repos.push(...user.repositories.nodes)
  const page=user.repositories.pageInfo
  cursor=page.hasNextPage?page.endCursor:null
 }while(cursor)
 const days=user.contributionsCollection.contributionCalendar.weeks.flatMap(w=>w.contributionDays.map(d=>[d.date,d.contributionCount])).slice(-365)
 const langs=new Map()
 for(const repo of repos){
   const name=repo.primaryLanguage?.name
   if(name)langs.set(name,(langs.get(name)||0)+1)
 }
 return {repos:repos.length,stars:repos.reduce((n,r)=>n+r.stargazerCount,0),followers:user.followers.totalCount,
    languages:[...langs].sort((a,b)=>b[1]-a[1]||b[0].localeCompare(a[0])),days}
}
const p=process.argv[2]?JSON.parse(await readFile(process.argv[2],'utf8')):await load()
const {days}=p
assert(days.length===365&&p.repos>0&&p.languages.length>0)
days.forEach(([day,n],i)=>{
 assert(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isInteger(n)&&n>=0)
 if(i)assert.equal(Date.parse(day)-Date.parse(days[i-1][0]),86400000)
})
const sum=days.reduce((n,d)=>n+d[1],0)
const mint='#85ffdf',white='#f3f6fa',muted='#bfbcd7',line='#302d4c'
const svg=(w,h,content)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Arial,Helvetica,sans-serif">${content}</svg>`
const box=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="15" fill="#101127" stroke="${line}" stroke-width="1.5"/>`
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const text=(x,y,s,size=19,color=muted,weight=400,anchor='start')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escape(s)}</text>`
const icons=[
'M8 6l-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
'M5 3v13m0 0a3 3 0 1 0 .1 0m0-2c0-6 13 1 13-6m0 0a3 3 0 1 0-.1 0',
'M12 2l3.1 6.4 7 1-5 4.9 1.1 7L12 18l-6.2 3.3 1.1-7-5-4.9 7-1Z',
'M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M9 11a4 4 0 1 0-.01 0M16 4a4 4 0 0 1 0 7m2 3a5 5 0 0 1 4 5v2'
]
const counts=[p.repos,sum,p.stars,p.followers],labels=['Repositories','Contributions','Stars','Followers']
const colors=[mint,'#ffba8e','#ffe49a','#caabff']
const stats=svg(1200,100,box(1,1,1198,98)+labels.map((label,i)=>{
 const x=i*300+46
 return (i?`<path d="M${300*i} 22v56" stroke="${line}" stroke-width="2"/>`:'')+
 `<path transform="translate(${x} 31) scale(1.5)" stroke="${colors[i]}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" d="${icons[i]}"/>`+
 text(x+56,48,counts[i].toLocaleString('en-US'),34,white,700)+text(x+56,76,label,21)
}).join(''))
const weeks=[]
for (const [day,n] of days){
 if(!weeks.length||new Date(day).getUTCDay()===0)weeks.push({start:day,count:0})
 const w=weeks.at(-1)
 w.count+=n
 w.end=day
}
assert.equal(weeks.reduce((a,w)=>a+w.count,0),sum)
const date=d=>new Date(d).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const max=Math.max(...weeks.map(w=>w.count),1)
const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const seed=(i,k)=>Math.abs(Math.sin(i*127+k*41)*7731)%1
let scene=`<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#0b0e23"/><stop offset=".5" stop-color="#211947"/><stop offset=".82" stop-color="#713663"/><stop offset="1" stop-color="#ed7765"/></linearGradient><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#4c3167"/><stop offset="1" stop-color="#171431"/></linearGradient></defs>
<rect x="1" y="1" width="1198" height="310" rx="16" fill="#0f1025"/>
<path d="M1 17Q1 1 17 1H1183Q1199 1 1199 17V234H1Z" fill="url(#sky)"/>
<style>@keyframes glint{50%{opacity:.24}}@media (prefers-reduced-motion:no-preference){.signal{animation:glint 3s infinite}}</style>`
scene+=seq(91,i=>rect(18+Math.floor(seed(i,2)*1165),64+Math.floor(seed(i,9)*119),2,2,'#d5b4ee'))
scene+='<path d="M212 94a22 22 0 1 1-30 27 20 20 0 0 0 30-27" fill="#ffe1ab"/>'
scene+=text(26,40,'Contribution skyline',28,white,700)+text(1170,38,'Weekly activity  ·  '+date(days[0][0])+' – '+date(days.at(-1)[0]),19,muted,400,'end')
scene+=seq(87,i=>{
 const h=Math.round(8+seed(i,4)*36)
 return rect(i*13.7+1,234-h,14,h,'#342449')+rect(i*13.7+5,234-h-5,5,5,'#342449')
})
const step=1166/weeks.length
let lastMonth=-60
weeks.forEach(({count,start,end},i)=>{
 const x=Math.round(18+i*step),y=219-Math.round(count/max*144),h=234-y
 const label=date(start)+' – '+date(end)+' · '+count+(count===1?' contribution':' contributions')
 scene+='<g data-week="'+i+'" data-label="'+label+'"><title>'+label+'</title>'
 scene+=rect(x,y,step-2,h,count?'url(#wall)':'#18142d')
 if(count){
   scene+=rect(x,y,step-2,3,'#ffbb81')+rect(x,y+3,2,h-3,'#a45374')
   for(let k=0;k<Math.floor((h-4)/7);k++)for(let c=0;c<3;c++){
    const r=seed(i*3+c,k)
    scene+=rect(x+4+c*5,y+6+k*7,3,4,r<.35?'#37274c':r<.56?'#e597ba':r<.88?'#ffc885':'#8bf9eb')
   }
   if(count>max*.56)scene+=rect(x+9,y-10,2,10,'#302449')+'<g class="signal">'+rect(x+8,y-12,4,4,'#ff887b')+'</g>'
 }
 scene+='</g>'
 if(Number(start.slice(-2))<8 && x-lastMonth>57 && x<1154){
   scene+=text(x,263,new Date(start).toLocaleDateString('en-US',{month:'short',timeZone:'UTC'}),18)
   lastMonth=x
 }
})
scene+=text(25,295,days.filter(d=>d[1]).length+' active days',18,'#ffca9d')+text(1170,295,'Peak week  ·  '+max+' contributions',18,'#ffca9d',400,'end')
const langs=p.languages.length<=4?p.languages:[...p.languages.slice(0,3),['Other',p.languages.slice(3).reduce((a,l)=>a+l[1],0)]]
const total=langs.reduce((s,l)=>s+l[1],0)
scene+=box(1,325,1198,111)+text(25,370,'Languages',24,white,700)+text(25,400,total+' repositories',18)
let pos=262
for (let i=0;i<langs.length;i++){
 const [name,n]=langs[i],w=906*n/total,x=263+i*226
 scene+=rect(pos,353,w-2,13,colors[i])+rect(x,391,11,11,colors[i])+text(x+19,403,name.slice(0,12)+'  '+(100*n/total).toFixed(1)+'%',18,white,400)
 pos+=w
}
await writeFile('profile/stats.svg',stats)
await writeFile('profile/activity.svg',svg(1200,437,scene))
console.log('Rendered',sum,'contributions across',weeks.length,'weeks through',days.at(-1)[0])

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
const mint='#6cf7b8',white='#f3f6fa',muted='#b6bfce',line='#33404c'
const svg=(w,h,content)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Arial,Helvetica,sans-serif">${content}</svg>`
const box=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="15" fill="#0b1017" stroke="${line}" stroke-width="1.5"/>`
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const text=(x,y,s,size=19,color=muted,weight=400,anchor='start')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escape(s)}</text>`
const icons=[
'M8 6l-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
'M5 3v13m0 0a3 3 0 1 0 .1 0m0-2c0-6 13 1 13-6m0 0a3 3 0 1 0-.1 0',
'M12 2l3.1 6.4 7 1-5 4.9 1.1 7L12 18l-6.2 3.3 1.1-7-5-4.9 7-1Z',
'M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M9 11a4 4 0 1 0-.01 0M16 4a4 4 0 0 1 0 7m2 3a5 5 0 0 1 4 5v2'
]
const counts=[p.repos,sum,p.stars,p.followers],labels=['Repositories','Contributions','Stars','Followers']
const stats=svg(1200,110,box(1,1,1198,108)+labels.map((name,i)=>{
 const x=38+i*300
 return (i?`<path d="M${i*300} 25v60" stroke="${line}" stroke-width="2"/>`:'')+`<path transform="translate(${x} 36) scale(1.55)" fill="none" stroke="${mint}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="${icons[i]}"/>`+text(x+62,52,counts[i].toLocaleString('en-US'),35,white,700)+text(x+62,81,name,22)
}).join(''))
const offset=new Date(days[0][0]).getUTCDay()
const end=new Date(days.at(-1)[0]).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const max=Math.max(1,...days.map(d=>d[1]))
const columns=[]
for(let i=0;i<days.length;i++){
 const [date,n]=days[i], week=Math.floor((i+offset)/7),row=(i+offset)%7
 const x=78+week*12.75-row*7.7,y=117+row*12+week*.52
 const h=n?Math.round(9+69*Math.log1p(n)/Math.log1p(max)):2
 const col=n?['#49d49a','#66eba8','#78ffb5','#b0ffcb'][Math.min(3,Math.floor(Math.log2(n))) ]:'#26363c'
 const shape='M0 0l11.4 .46-6.8 10.6-11.4-.46Z'
 columns.push({row,week,svg:`<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})" data-date="${date}" data-count="${n}"><title>${date} · ${n}</title><path d="M-6.8 10.6l11.4 .46v-${h}l-11.4-.46Z" fill="${n?'#149b68':'#162328'}"/><path d="M4.6 11.06l6.8-10.6v-${h}l-6.8 10.6Z" fill="${n?'#096646':'#101c23'}"/><path d="${shape}" transform="translate(0 -${h})" fill="${col}"/></g>`})
}
columns.sort((a,b)=>a.row-b.row||a.week-b.week)
let chart=box(1,1,783,275)+text(26,41,'Contributions',26,white,700)+text(756,39,'365 days to '+end,17,muted,400,'end')+columns.map(c=>c.svg).join('')
chart+=text(27,252,sum+' contributions',17)+text(755,252,days.filter(d=>d[1]>0).length+' active days',17,muted,400,'end')
const palette=['#6af3b3','#ac99ff','#ffe784','#70ccff']
const langs=p.languages.length<=4?p.languages:[...p.languages.slice(0,3),['Other',p.languages.slice(3).reduce((a,l)=>a+l[1],0)]]
const total=langs.reduce((a,l)=>a+l[1],0)
chart+=box(802,1,397,275)+'<defs><clipPath id="bar"><rect x="827" y="29" width="347" height="17" rx="8"/></clipPath></defs>'
let x=827
langs.forEach(([lang,n],i)=>{
 const width=n/total*347,y=88+i*41
 chart+=`<rect x="${x}" y="29" width="${width+.2}" height="17" clip-path="url(#bar)" fill="${palette[i]}"/><rect x="827" y="${y-15}" width="16" height="16" rx="4" fill="${palette[i]}"/>`+text(856,y,lang.slice(0,19),20,white)+text(1174,y,(100*n/total).toFixed(1)+'%',20,white,400,'end')
 x+=width
})
chart+=text(827,252,'Primary language · '+total+' repositories',17)
await writeFile('profile/stats.svg',stats)
await writeFile('profile/activity.svg',svg(1200,277,chart))
console.log('Rendered through '+end+' · '+sum+' contributions')

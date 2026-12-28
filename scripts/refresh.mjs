// Run with Node 22+ at repository root. Only the generated activity graphic is updated.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const login='Siddu-lingampelli'
const query=`query Profile($login:String!) {
 user(login:$login) {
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
  const res=await fetch('https://api.github.com/graphql',{
    method:'POST',signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'Siddu-profile'},
    body:JSON.stringify({query,variables:{login}})
  })
  if(!res.ok)throw Error('GitHub returned '+res.status)
  const body=await res.json()
  if(body.errors?.length)throw Error(body.errors.map(x=>x.message).join(', '))
 const user=body.data.user
 const days=user.contributionsCollection.contributionCalendar.weeks.flatMap(w=>w.contributionDays.map(d=>[d.date,d.contributionCount])).slice(-365)
 return {days}
}
const p=process.argv[2]?JSON.parse(await readFile(process.argv[2],'utf8')):await load()
const {days}=p
assert(days.length===365)
days.forEach(([day,n],i)=>{
 assert(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isInteger(n)&&n>=0)
 if(i)assert.equal(Date.parse(day)-Date.parse(days[i-1][0]),86400000)
})
const sum=days.reduce((n,d)=>n+d[1],0)
const weekly=[]
for (const [date,n] of days) {
 if(!weekly.length||new Date(date).getUTCDay()===0)weekly.push({date,n:0})
 weekly.at(-1).n+=n
 weekly.at(-1).end=date
}
assert.equal(weekly.reduce((a,w)=>a+w.n,0),sum)
const max=Math.max(1,...weekly.map(w=>w.n))
const ink='#191914',orange='#f34c1b',paper='#f6f4ec'
const short=d=>new Date(d).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const text=(x,y,s,size,fill=ink,weight=400,anchor='start',font='monospace')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${font}" font-size="${size}" fill="${fill}" font-weight="${weight}">${s}</text>`
const data=[[sum,'CONTRIBUTIONS'],[days.filter(d=>d[1]).length,'ACTIVE DAYS'],[p.repos,'PUBLIC REPOS']]
let chart=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="289" viewBox="0 0 1200 289"><title>Public activity · ${short(days[0][0])} to ${short(days.at(-1)[0])}</title><rect width="1200" height="289" fill="${paper}"/><path d="M22 1H1178M22 287H1178" stroke="#a7a59d"/></svg>`.replace('</svg>','')
chart+=text(28,46,'Activity',33,ink,700,'start','Arial,Helvetica,sans-serif')+text(1170,45,short(days[0][0])+' – '+short(days.at(-1)[0]),20,ink,400,'end')
chart+=data.map(([n,l],i)=>text(28,112+i*64,n,39,ink,700,'start','Arial,Helvetica,sans-serif')+text(114,108+i*64,l,18)).join('')
const dx=848/weekly.length
let last=-1
weekly.forEach(({date,end,n},i)=>{
 const x=322+i*dx, h=Math.max(3,Math.round(143*n/max))
 const span=short(date)+' – '+short(end)+' · '+n+' contribution'+(n===1?'':'s')
 chart+=`<g data-label="${span}"><title>${span}</title><rect x="${x}" y="${223-h}" width="${dx-4}" height="${h}" fill="${n===max?orange:n?ink:'#b4ada0'}"/><rect x="${x-2}" y="65" width="${dx}" height="163" fill="transparent"/></g>`
 if(n===max)chart+=text(x+6,215-h,n,16,orange,700,'middle')
 if(+date.slice(-2)<8&&x-last>48&&x<1142){
 chart+=text(x,251,new Date(date).toLocaleDateString('en-US',{month:'short',timeZone:'UTC'}),17)
 last=x
 }
})
await writeFile('profile/activity.svg',chart+'</svg>')
console.log(sum,'contributions,',weekly.length,'weeks')

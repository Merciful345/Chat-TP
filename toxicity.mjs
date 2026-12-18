import {readFileSync} from 'node:fs'
import {scanForms, words} from './normalize-ar.mjs'

const readJSON = file => JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8').replace(/^\uFEFF/,''))
export const policy = readJSON('./moderation-policy.json')
const dictionary = readJSON('./insultos_ar.json')

if(policy.actions.length!==5 || policy.actions[0]!=='allow' ||
   policy.actions.some(action=>!['allow','warn','block'].includes(action)) ||
   !Array.isArray(policy.disabledCategories) || !Array.isArray(policy.exceptions) ||
   ![policy.auditFrom,policy.alertFrom].every(n=>Number.isInteger(n)&&n>=1&&n<=5) ||
   !Number.isSafeInteger(policy.maxRecords)||policy.maxRecords<1 ||
   !Number.isFinite(policy.retentionDays)||policy.retentionDays<=0){
  throw new Error('Política de moderación inválida')
}

const exceptions = new Set(policy.exceptions.map(words))
const addressed = /(?:^| )(?:sos|eres|pareces|son|alto|tremendo|pedazo de|sos re)(?: (?:un|una|unos|unas))?$/
const evidence = /\b(?:me (?:dijo|escribio|mando|grito|llamo|amenazo)|recibi (?:un insulto|una amenaza)|quiero (?:reportar|denunciar)|reporto|denuncio)\b/i

const entries=dictionary.filter(e=>!policy.disabledCategories.includes(e.category)).map(e=>{
  const alternatives=[...new Set([e.base,...e.variants].map(words))].join('|')
  if(!alternatives || ![1,2,3,4].includes(e.severity)||!['any','direct'].includes(e.context)){
    throw new Error('Entrada inválida: '+e.id)
  }
  return {...e,match:new RegExp('(?:^| )('+alternatives+')(?= |$)','gu'),
    regexes:e.patterns.map(pattern=>new RegExp(pattern,'u'))}
})

function oneEdit(a,b){
  if(Math.abs(a.length-b.length)>1)return false
  if(a.length>b.length)return oneEdit(b,a)
  let i=0
  while(i<a.length&&a[i]===b[i])i++
  if(i===a.length)return b.length===a.length+1
  if(a.length!==b.length)return a.slice(i)===b.slice(i+1)
  if(a.slice(i+1)===b.slice(i+1))return true
  return a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
}

const fuzzy=entries.filter(e=>e.category==='insulto'&&e.severity>=2&&e.context==='any'&&/^[a-z]{7,18}$/.test(words(e.base)))
  .map(e=>({entry:e,word:words(e.base)}))

export function classifyToxicity(text){
  if(typeof text!=='string'||text.length>5000)throw new Error('Texto inválido para moderación')
  if(exceptions.has(words(text)))return {severity:0,action:'allow',categories:[],matches:[],blocked:false}
  // Only explicitly attributed quotations are excluded. Text outside them is still analyzed.
  const analysis=text.replace(/"[^"\r\n]+"|“[^”\r\n]+”|«[^»\r\n]+»/g,(quote,offset)=>{
    const prefix=words(text.slice(Math.max(0,offset-180),offset))
    return evidence.test(prefix)&&/(?:dijo|escribio|mando|grito|llamo|amenazo|insulto|amenaza|reportar|denunciar|reporto|denuncio)(?: que)?$/.test(prefix)?' QUOTE ':quote
  })
  const forms=scanForms(analysis)
  const matches=new Map()
  for(const entry of entries){
    for(const form of forms){
      const exact=[...form.matchAll(entry.match)].some(match=>{
        if(entry.context==='any')return true
        const before=form.slice(0,match.index).trimEnd()
        const after=form.slice(match.index+match[0].length).trimStart()
        return (!before&&!after)||addressed.test(before)||/^(?:de mierda|de cuarta)(?: |$)/.test(after)
      })
      if(exact||entry.regexes.some(regex=>regex.test(form))){
        matches.set(entry.id,entry)
        break
      }
    }
  }

  if(!matches.size){
    const directed=forms[0].match(/\b(?:sos|eres|pareces) (?:una? )?([a-z]{7,18})\b/u)
    if(directed){
      const candidates=fuzzy.filter(({word})=>oneEdit(directed[1],word))
      const families=new Set(candidates.map(({word})=>word.replace(/[oa]s?$/,'')))
      if(families.size===1)matches.set(candidates[0].entry.id,candidates[0].entry)
    }
  }

  const found=[...matches.values()]
  const severity=Math.max(0,...found.map(entry=>entry.severity))
  const action=policy.actions[severity]
  return {severity,action,blocked:action==='block',
    categories:[...new Set(found.filter(e=>e.severity===severity).map(e=>e.category))],
    matches:[...matches.keys()]}
}

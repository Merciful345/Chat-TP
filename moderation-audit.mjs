import {readFileSync,writeFileSync,renameSync,chmodSync} from 'node:fs'
import {policy} from './toxicity.mjs'

export function openAudit(file){
  let records
  let nextPrune=0
  try{records=JSON.parse(readFileSync(file,'utf8'))}
  catch(error){if(error.code!=='ENOENT')throw error;records=[]}

  function persist(now){
    records=records.filter(r=>r.time>now-policy.retentionDays*86400000).slice(-policy.maxRecords)
    writeFileSync(file+'.tmp',JSON.stringify(records),{mode:0o600})
    if(process.platform!=='win32')chmodSync(file+'.tmp',0o600)
    renameSync(file+'.tmp',file)
    nextPrune=records.length?records[0].time+policy.retentionDays*86400000:Infinity
  }
  persist(Date.now())
  return (user,result)=>{
    const time=Date.now()
    if(result.severity>=policy.auditFrom){
      records.push({time,user,severity:result.severity,action:result.action,categories:result.categories,entries:result.matches})
      persist(time)
    }else if(time>=nextPrune)persist(time)
    if(result.severity>=policy.alertFrom){
      console.error(JSON.stringify({event:'moderation.alert',user,severity:result.severity,categories:result.categories}))
    }
  }
}


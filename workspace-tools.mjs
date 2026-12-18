import {randomUUID} from 'node:crypto'

export function workspaceFor(items, visible, viewer, canReview=false){
  const ids=new Set(visible.map(room=>room.id))
  return items.filter(item=>ids.has(item.room)).map(item=>{
    if(item.kind==='announcement'){
      const {receipts,audience,...announcement}=item
      return {...announcement,canRead:audience.includes(viewer),readAt:receipts[viewer]??null,
        ...(canReview?{readers:audience.map(id=>({id,readAt:receipts[id]??null}))}:{})}
    }
    if(item.kind!=='poll'&&item.kind!=='quiz')return item
    const {votes,correct,...publicPoll}=item
    const voters=Object.entries(votes)
    if(item.kind==='quiz'){
      const myVote=votes[viewer]??null
      return {...publicPoll,myVote,responses:voters.length,
        ...(myVote!==null||item.closed||viewer===item.author?{correct}:{})}
    }
    return {...publicPoll,myVote:votes[viewer]??null,counts:item.options.map((_,index)=>voters.filter(([,vote])=>vote===index).length),
      ...(item.anonymous?{}:{voters:voters.map(([id,option])=>({id,option}))})}
  })
}

export function applyWorkspace(items, room, person, users, payload, blocked){
  const {op,kind,id}=payload
  const invalid={workspaceError:'Revisá los datos e intentá nuevamente.'}
  const forbidden={workspaceError:'No tenés permiso para cambiar este elemento.'}
  const unsafe={workspaceError:'El texto no pasó la moderación. Revisalo antes de continuar.'}
  const manager=['administrador','supervisor'].includes(person.role)
  const member=id=>users.some(user=>user.email&&user.id===id&&(!room.members||room.members.includes(id)))
  const valid=(value,max)=>typeof value==='string'&&value.length<=max&&!!value.trim()
  const validList=(values,min,max,limit)=>Array.isArray(values)&&values.length>=min&&values.length<=max&&values.every(value=>valid(value,limit))
  const safe=values=>!values.some(value=>blocked(value))
  const item=items.find(entry=>entry.room===room.id&&entry.id===id)
  if(op==='create'){
    if(!['poll','quiz','task','note','approval','announcement'].includes(kind)||!valid(payload.title,120))return invalid
    if(kind==='announcement'&&!manager)return forbidden
    const newItem={id:randomUUID(),room:room.id,kind,author:person.id,title:payload.title.trim(),time:Date.now()}
    const extra=[newItem.title]
    if(kind==='poll'||kind==='quiz'){
      if(!validList(payload.options,2,8,120)||typeof payload.anonymous!=='boolean')return invalid
      const options=payload.options.map(value=>value.trim())
      if(new Set(options.map(value=>value.toLowerCase())).size!==options.length)return invalid
      extra.push(...options)
      Object.assign(newItem,{options,anonymous:payload.anonymous,votes:{},closed:false})
      if(kind==='quiz'){
        if(!Number.isInteger(payload.correct)||payload.correct<0||payload.correct>=options.length)return invalid
        newItem.correct=payload.correct
      }
    }else if(kind==='task'){
      if(payload.assignee&&payload.assignee!==person.id&&!manager)return forbidden
      if(!validList(payload.subtasks,0,12,120)||(payload.assignee&&!member(payload.assignee))||
         (payload.due!==null&&(!Number.isSafeInteger(payload.due)||payload.due<0||payload.due>8640000000000000)))return invalid
      const details=payload.details??''
      const priority=payload.priority??'not_urgent'
      if(typeof details!=='string'||details.length>2000||!['urgent','mild','not_urgent'].includes(priority))return invalid
      extra.push(...payload.subtasks)
      if(details.trim())extra.push(details)
      Object.assign(newItem,{assignee:payload.assignee||null,assignedBy:payload.assignee?person.id:null,
        assignedAt:payload.assignee?Date.now():null,due:payload.due,done:false,details:details.trim(),priority,
        sourceMessage:payload.sourceMessage||null,
        subtasks:payload.subtasks.map(text=>({id:randomUUID(),text:text.trim(),done:false}))})
    }else{
      if(!valid(payload.body,2000))return invalid
      extra.push(payload.body)
      if(kind==='approval'&&(!member(payload.approver)||payload.approver===person.id||
        !users.some(user=>user.id===payload.approver&&['supervisor','administrador'].includes(user.role))))return invalid
      Object.assign(newItem,{body:payload.body.trim(),revision:0})
      if(kind==='approval')Object.assign(newItem,{approver:payload.approver,status:'pending'})
      if(kind==='announcement'){
        if(payload.expires!==null&&(!Number.isSafeInteger(payload.expires)||payload.expires<=Date.now()||payload.expires>8640000000000000))return invalid
        Object.assign(newItem,{expires:payload.expires,audience:users.filter(user=>user.id!==person.id&&member(user.id)).map(user=>user.id),receipts:{}})
      }
    }
    if(!safe(extra))return unsafe
    items.push(newItem)
    return true
  }
  if(!item)return invalid
  const owns=item.author===person.id||manager
  const voting=item.kind==='poll'||item.kind==='quiz'
  if(voting&&op==='vote'){
    if(item.closed||!Number.isInteger(payload.option)||payload.option<0||payload.option>=item.options.length)return invalid
    if(item.kind==='quiz'&&(person.id===item.author||item.votes[person.id]!==undefined))return forbidden
    item.votes[person.id]=payload.option
  }else if(voting&&op==='close'){
    if(!owns)return forbidden
    item.closed=true
  }else if(item.kind==='task'&&(op==='toggleTask'||op==='toggleSubtask'||op==='assign')){
    if(!owns&&!(op!=='assign'&&item.assignee===person.id))return forbidden
    if(op==='assign'){
      if(payload.assignee&&payload.assignee!==person.id&&!manager)return forbidden
      if(payload.assignee&&!member(payload.assignee))return invalid
      const assignee=payload.assignee||null
      if(item.assignee!==assignee)Object.assign(item,{assignee,assignedBy:assignee?person.id:null,assignedAt:assignee?Date.now():null})
    }else if(op==='toggleTask'){
      item.done=!item.done
    }else{
      const subtask=item.subtasks.find(sub=>sub.id===payload.subtask)
      if(!subtask)return invalid
      subtask.done=!subtask.done
    }
  }else if(item.kind==='note'&&op==='updateNote'){
    if(item.revision!==payload.revision)return {workspaceError:'La nota cambió. Volvé a abrirla para ver la última versión.'}
    if(!valid(payload.body,2000))return invalid
    if(!safe([payload.body]))return unsafe
    item.body=payload.body.trim()
    item.revision++
    item.updatedBy=person.id
    item.updatedAt=Date.now()
  }else if(item.kind==='approval'&&op==='decide'){
    if(item.approver!==person.id||!manager)return forbidden
    if(item.status!=='pending'||!['approved','rejected'].includes(payload.decision))return invalid
    item.status=payload.decision
    item.decidedAt=Date.now()
  }else if(item.kind==='announcement'&&op==='acknowledge'){
    if(!item.audience.includes(person.id))return forbidden
    if(item.receipts[person.id])return true
    if(item.expires!==null&&item.expires<=Date.now())return {workspaceError:'El comunicado venció.'}
    item.receipts[person.id]=Date.now()
  }else return invalid
  return true
}

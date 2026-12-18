import React,{useEffect,useState} from 'react'
import {BarChart3,ClipboardList,FileText,CheckCircle2,Plus} from 'lucide-react'
import {TaskFields,taskPayload} from './GroupWorkflow.jsx'

const tools=[
  {id:'poll',label:'Encuestas',singular:'encuesta',icon:BarChart3},
  {id:'quiz',label:'Cuestionarios',singular:'pregunta',icon:CheckCircle2},
  {id:'task',label:'Tareas',singular:'tarea',icon:ClipboardList},
  {id:'note',label:'Notas',singular:'nota',icon:FileText},
  {id:'approval',label:'Aprobaciones',singular:'solicitud',icon:CheckCircle2}
]
const localDate=value=>new Date(value).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short'})
const lines=value=>value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)

export default function WorkspaceTools({items,room,viewer,users,act,initialKind='poll',focusItem,onMessage}){
  const [kind,setKind]=useState(initialKind)
  const [creating,setCreating]=useState(false)
  const [editing,setEditing]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const manager=['supervisor','administrador'].includes(viewer.role)
  const writable=!room.archived
  const visible=items.filter(item=>item.kind===kind).toReversed()
  const members=users.filter(user=>user.role&&(!room.members||room.members.includes(user.id)))
  const tool=tools.find(option=>option.id===kind)
  useEffect(()=>{if(focusItem)document.getElementById('work-'+focusItem)?.scrollIntoView({block:'nearest'})},[focusItem])
  const name=id=>users.find(user=>user.id===id)?.name||'Cuenta no disponible'
  const owns=item=>manager||item.author===viewer.id
  const assignable=manager?members:members.filter(user=>user.id===viewer.id)
  const memberOptions=assignable.map(user=><option key={user.id} value={user.id}>{user.name}</option>)

  function perform(payload,onSuccess=()=>{}){
    if(busy)return
    setError('')
    setBusy(true)
    act('workspace',undefined,payload.id,payload,result=>{
      setBusy(false)
      if(result.workspaceError)setError(result.workspaceError)
      else onSuccess()
    },()=>{setBusy(false);setError('No se pudo confirmar el cambio. Volvé a intentar.')})
  }

  function create(event){
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    const payload={op:'create',kind,title:form.get('title')}
    if(kind==='poll'||kind==='quiz')Object.assign(payload,{options:lines(form.get('options')),anonymous:kind==='quiz'||form.has('anonymous')})
    if(kind==='quiz')payload.correct=Number(form.get('correct'))-1
    if(kind==='task')Object.assign(payload,taskPayload(form))
    if(kind==='note'||kind==='approval')payload.body=form.get('body')
    if(kind==='approval')payload.approver=form.get('approver')
    perform(payload,()=>setCreating(false))
  }

  return <div className="work-panel">
    <div className="work-header">
      <div><h2>Herramientas del grupo</h2><p>{room.name}</p></div>
      {writable&&<button className="primary" onClick={()=>{setCreating(!creating);setEditing(null);setError('')}}>
        {creating?'Cancelar':<><Plus/> Crear {tool.singular}</>}
      </button>}
    </div>
    <div className="work-tabs" aria-label="Herramientas">
      {tools.map(({id,label,icon:Icon})=><button key={id} className={kind===id?'active':''} aria-pressed={kind===id}
        onClick={()=>{setKind(id);setCreating(false);setEditing(null);setError('')}}><Icon/>{label}</button>)}
    </div>
    {error&&<p className="moderation" role="alert">{error}</p>}
    {!writable&&<p className="work-empty">Este grupo está archivado. Las herramientas quedan en modo lectura.</p>}
    {creating&&writable&&<form className="work-card work-form" onSubmit={create}>
      <label>{kind==='poll'||kind==='quiz'?'Pregunta':'Título'}<input name="title" required maxLength={120} autoFocus/></label>
      {(kind==='poll'||kind==='quiz')&&<>
        <label>Opciones, una por línea<textarea name="options" required rows={4} maxLength={970}/></label>
        {kind==='poll'?<label className="work-check"><input name="anonymous" type="checkbox"/> Voto anónimo</label>:
        <label>Número de opción correcta<input name="correct" type="number" min={1} max={8} required/></label>}
      </>}
      {kind==='task'&&<TaskFields members={assignable}/>}
      {(kind==='note'||kind==='approval')&&<label>{kind==='note'?'Contenido':'Detalle de la solicitud'}
        <textarea name="body" required rows={5} maxLength={2000}/>
      </label>}
      {kind==='approval'&&<label>Quién aprueba<select name="approver" required defaultValue="">
        <option value="" disabled>Elegí a un integrante</option>
        {members.filter(user=>user.id!==viewer.id&&['supervisor','administrador'].includes(user.role)).map(user=><option key={user.id} value={user.id}>{user.name}</option>)}
      </select></label>}
      <button className="primary" disabled={busy}>Publicar {tool.singular}</button>
    </form>}
    {!visible.length&&!creating&&<p className="work-empty">Todavía no hay {tool.label.toLowerCase()} en este grupo.</p>}
    <div className="work-items">{visible.map(item=><section id={'work-'+item.id} className={'work-card'+(item.id===focusItem?' work-focus':'')} key={item.id}>
      <div className="work-item-heading"><h3>{item.title}</h3><small>{name(item.author)} · {localDate(item.time)}</small></div>
      {item.kind==='poll'&&<>
        <p>{item.anonymous?'Voto anónimo':'Voto visible'} · {item.closed?'Cerrada':'Abierta'} · {item.counts.reduce((a,b)=>a+b,0)} votos</p>
        <div className="work-options">{item.options.map((option,index)=><div key={option}>
          <button disabled={!writable||item.closed||busy} className={item.myVote===index?'active':''} aria-pressed={item.myVote===index}
            onClick={()=>perform({op:'vote',id:item.id,option:index})}><span>{option}</span><b>{item.counts[index]}</b></button>
          {!item.anonymous&&item.voters?.some(vote=>vote.option===index)&&<small>{item.voters.filter(vote=>vote.option===index).map(vote=>name(vote.id)).join(', ')}</small>}
        </div>)}</div>
        {!item.closed&&writable&&owns(item)&&<button disabled={busy} onClick={()=>perform({op:'close',id:item.id})}>Cerrar encuesta</button>}
      </>}
      {item.kind==='quiz'&&<>
        <p>{item.closed?'Cerrada':'Abierta'} · {item.responses} respuestas</p>
        <div className="work-options">{item.options.map((option,index)=><button key={option}
          disabled={!writable||item.closed||busy||item.author===viewer.id||item.myVote!==null}
          className={item.myVote===index||item.correct===index?'active':''} onClick={()=>perform({op:'vote',id:item.id,option:index})}>
          <span>{option}</span>{item.correct===index&&<b>Correcta</b>}
        </button>)}</div>
        {item.myVote!==null&&<p>{item.myVote===item.correct?'Respuesta correcta.':'Tu respuesta no fue correcta.'}</p>}
        {!item.closed&&writable&&owns(item)&&<button disabled={busy} onClick={()=>perform({op:'close',id:item.id})}>Cerrar pregunta</button>}
      </>}
      {item.kind==='task'&&<>
        <p><b>{item.done?'Completada':'Pendiente'}</b> · {item.assignee?name(item.assignee):'Sin asignar'}</p>
        {item.details&&<p className="work-body">{item.details}</p>}
        {item.sourceMessage&&onMessage&&<button onClick={()=>onMessage(item.sourceMessage)}>Ver mensaje de origen</button>}
        {item.due!==null&&<p className={!item.done&&item.due<Date.now()?'work-overdue':''}>Vence el {localDate(item.due)}{!item.done&&item.due<Date.now()?' · Vencida':''}</p>}
        {writable&&owns(item)&&(manager||!item.assignee||item.assignee===viewer.id)&&<label className="work-reassign">Reasignar<select aria-label={'Reasignar '+item.title} value={item.assignee||''} disabled={busy}
          onChange={e=>perform({op:'assign',id:item.id,assignee:e.target.value})}><option value="">Sin asignar</option>{memberOptions}</select></label>}
        {item.subtasks.map(sub=><label className="work-check" key={sub.id}><input type="checkbox" checked={sub.done}
          disabled={!writable||busy||!(owns(item)||item.assignee===viewer.id)} onChange={()=>perform({op:'toggleSubtask',id:item.id,subtask:sub.id})}/>{sub.text}</label>)}
        {writable&&(owns(item)||item.assignee===viewer.id)&&<button className="primary" disabled={busy}
          onClick={()=>perform({op:'toggleTask',id:item.id})}>{item.done?'Reabrir tarea':'Completar tarea'}</button>}
      </>}
      {item.kind==='note'&&(editing?.id===item.id&&writable?
        <form className="work-form" onSubmit={e=>{e.preventDefault();perform({op:'updateNote',...editing},()=>setEditing(null))}}>
          <label>Contenido de la nota<textarea required maxLength={2000} rows={5} value={editing.body}
            onChange={e=>setEditing({...editing,body:e.target.value})}/></label>
          <div className="row"><button className="primary" disabled={busy}>Guardar nota</button><button type="button" onClick={()=>{setEditing(null);setError('')}}>Cancelar</button></div>
        </form>:<>
          <p className="work-body">{item.body}</p>
          {item.updatedAt&&<small>Última edición por {name(item.updatedBy)} · {localDate(item.updatedAt)}</small>}
          {writable&&<button onClick={()=>{setError('');setEditing({id:item.id,body:item.body,revision:item.revision})}}>Editar nota</button>}
        </>)}
      {item.kind==='approval'&&<>
        <p className="work-body">{item.body}</p>
        <p><b>{item.status==='pending'?'Pendiente':item.status==='approved'?'Aprobada':'Rechazada'}</b> · {name(item.approver)}{item.decidedAt?' · '+localDate(item.decidedAt):''}</p>
        {writable&&item.status==='pending'&&item.approver===viewer.id&&<div className="row">
          <button className="primary" disabled={busy} onClick={()=>perform({op:'decide',id:item.id,decision:'approved'})}>Aprobar</button>
          <button disabled={busy} onClick={()=>perform({op:'decide',id:item.id,decision:'rejected'})}>Rechazar</button>
        </div>}
      </>}
    </section>)}</div>
  </div>
}


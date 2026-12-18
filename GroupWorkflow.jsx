import React,{useState} from 'react'
import {Megaphone} from 'lucide-react'

const readableDate=time=>new Date(time).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short'})

export function taskPayload(form){
  return {
    assignee:form.get('assignee'),
    due:form.get('due')?new Date(form.get('due')).getTime():null,
    details:form.get('details')||'',
    priority:form.get('priority')||'not_urgent',
    subtasks:String(form.get('subtasks')||'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  }
}

export function TaskFields({members,required=false,details=''}) {
  return <>
    <label>Detalle<textarea name="details" aria-label="Detalle de la tarea" rows={3} maxLength={2000} defaultValue={details}/></label>
    <div className="work-fields">
      <label>Responsable<select name="assignee" aria-label="Responsable" required={required} defaultValue="">
        <option value="" disabled={required}>{required?'Elegí un integrante':'Sin asignar'}</option>
        {members.map(user=><option key={user.id} value={user.id}>{user.name}</option>)}
      </select></label>
      <label>Prioridad<select name="priority" aria-label="Prioridad de la tarea">
        <option value="not_urgent">No urgente</option><option value="mild">Leve</option><option value="urgent">Urgente</option>
      </select></label>
    </div>
    <label>Vencimiento<input name="due" type="datetime-local"/></label>
    <label>Subtareas, una por línea<textarea name="subtasks" aria-label="Subtareas, una por línea" rows={3} maxLength={1460}/></label>
  </>
}

export function WorkflowForm({kind,members,source,act,onSuccess}){
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const isTask=kind==='task'
  function submit(event){
    event.preventDefault()
    if(busy)return
    const form=new FormData(event.currentTarget)
    const payload={op:'create',kind,title:form.get('title')}
    if(isTask){
      Object.assign(payload,taskPayload(form))
      if(source)payload.sourceMessage=source.id
    }else{
      payload.body=form.get('body')
      payload.expires=form.get('expires')?new Date(form.get('expires')).getTime():null
    }
    setError('')
    setBusy(true)
    act('workspace',undefined,null,payload,result=>{
      setBusy(false)
      if(result.workspaceError)setError(result.workspaceError)
      else onSuccess(payload)
    },()=>{setBusy(false);setError('No se pudo confirmar la operación.')})
  }
  return <form className="work-form workflow-form" onSubmit={submit}>
    <label>Título<input name="title" required autoFocus maxLength={120}/></label>
    {isTask?<>{source&&<p>Vinculada al mensaje seleccionado.</p>}<TaskFields members={members} required details={source?.text?.slice(0,2000)||''}/></>:<>
      <label>Comunicado<textarea name="body" aria-label="Texto del comunicado" rows={6} maxLength={2000} required/></label>
      <label>Vencimiento opcional<input name="expires" type="datetime-local"/></label>
      <p>Los integrantes actuales podrán confirmar que leyeron y entendieron el comunicado.</p>
    </>}
    {error&&<p className="moderation" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{isTask?'Asignar tarea':'Publicar comunicado'}</button>
  </form>
}

export function Announcements({items,users,now,readOnly,manager,act,onCreate}){
  const [busy,setBusy]=useState(null),[error,setError]=useState('')
  const name=id=>users.find(user=>user.id===id)?.name||'Cuenta no disponible'
  function acknowledge(item){
    if(busy)return
    setBusy(item.id)
    setError('')
    act('workspace',undefined,item.id,{op:'acknowledge'},result=>{
      setBusy(null)
      if(result.workspaceError)setError(result.workspaceError)
    },()=>{setBusy(null);setError('No se pudo registrar la confirmación.')})
  }
  return <div className="work-panel announcements-panel">
    <div className="work-header"><div><h2>Comunicados oficiales</h2><p>Información importante del grupo y confirmaciones de lectura.</p></div>
      {manager&&!readOnly&&<button className="primary" onClick={onCreate}><Megaphone/> Nuevo comunicado</button>}
    </div>
    {error&&<p className="moderation" role="alert">{error}</p>}
    {!items.length&&<p className="work-empty">Todavía no hay comunicados en este grupo.</p>}
    <div className="work-items">{items.map(item=>{
      const expired=item.expires!==null&&item.expires<=now
      return <section className="work-card official-announcement" key={item.id} id={'announcement-'+item.id}>
        <div className="work-item-heading"><h3>{item.title}</h3><small>{name(item.author)} · {readableDate(item.time)}</small></div>
        <p className="work-body">{item.body}</p>
        {item.expires!==null&&<small>{expired?'Venció':'Vence'} · {readableDate(item.expires)}</small>}
        {item.readAt!==null?<p className="announcement-read">Lectura confirmada · {readableDate(item.readAt)}</p>:
          item.canRead&&!expired&&!readOnly?<button className="primary" disabled={!!busy} onClick={()=>acknowledge(item)}>Leído y entendido</button>:null}
        {item.readers&&<details className="announcement-receipts">
          <summary>{item.readers.filter(reader=>reader.readAt!==null).length} de {item.readers.length} confirmaron</summary>
          <ul>{item.readers.map(reader=><li key={reader.id}><b>{name(reader.id)}</b><span>{reader.readAt!==null?readableDate(reader.readAt):'Pendiente'}</span></li>)}</ul>
        </details>}
      </section>
    })}</div>
  </div>
}

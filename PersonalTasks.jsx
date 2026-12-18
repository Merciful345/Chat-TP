import React,{useState} from 'react'
import {Plus,SquarePen,Trash2} from 'lucide-react'
import {useConfirm} from './ConfirmDialog.jsx'

const priorities={
  urgent:{label:'Urgente',rank:0},
  mild:{label:'Leve',rank:1},
  not_urgent:{label:'No urgente',rank:2}
}
const taskPriority=task=>Object.hasOwn(priorities,task.priority)?task.priority:'not_urgent'

function localInputDate(time){
  if(time===null)return ''
  const date=new Date(time)
  return new Date(time-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}

export default function PersonalTasks({tasks,assigned=[],act,openAssigned}){
  const ask=useConfirm()
  const [draft,setDraft]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [filter,setFilter]=useState('pending')
  const all=[...tasks,...assigned]
  const visible=all.filter(task=>filter==='all'||task.done===(filter==='done'))
    .toSorted((a,b)=>Number(a.done)-Number(b.done)||
      priorities[taskPriority(a)].rank-priorities[taskPriority(b)].rank||
      (a.due??Infinity)-(b.due??Infinity)||b.time-a.time)
  const pending=all.filter(task=>!task.done).length

  function open(task){
    setDraft(task?{...task,priority:taskPriority(task),dueInput:localInputDate(task.due)}:
      {title:'',details:'',dueInput:'',priority:'not_urgent'})
    setError('')
  }
  function submit(op,task){
    if(busy)return
    setBusy(true)
    setError('')
    const details=op==='save'?{title:task.title,details:task.details,priority:task.priority,
      due:task.dueInput?new Date(task.dueInput).getTime():null}:{}
    const shared=!!task.room
    const payload=shared?{op:'toggleTask',room:task.room}:{op,revision:task.revision,...details}
    act(shared?'workspace':'personalTask',undefined,task.id,payload,result=>{
      setBusy(false)
      if(result.taskError||result.workspaceError)setError(result.taskError||result.workspaceError)
      else{
        if(op==='save'&&!task.id)setFilter('pending')
        setDraft(null)
      }
    },()=>{setBusy(false);setError('No se pudo confirmar el cambio. Volvé a intentar.')})
  }

  return <div className="work-panel work-panel-sidebar personal-tasks">
    <div className="work-header"><div><h2>Tareas personales</h2><p>{pending} {pending===1?'pendiente':'pendientes'} · Propias y asignadas</p></div>
      {!draft&&<button className="primary" onClick={()=>open()}><Plus/> Nueva tarea</button>}
    </div>
    {error&&<p className="moderation" role="alert">{error}</p>}
    {draft?<form className="work-card work-form" onSubmit={event=>{event.preventDefault();submit('save',draft)}}>
      <label>Título<input autoFocus required maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>Detalle<textarea aria-label="Detalle" rows={4} maxLength={2000} value={draft.details} onChange={e=>setDraft({...draft,details:e.target.value})}/></label>
      <label>Prioridad<select aria-label="Prioridad" value={draft.priority} onChange={e=>setDraft({...draft,priority:e.target.value})}>
        {Object.entries(priorities).map(([value,priority])=><option value={value} key={value}>{priority.label}</option>)}
      </select></label>
      <label>Vencimiento<input type="datetime-local" value={draft.dueInput} onChange={e=>setDraft({...draft,dueInput:e.target.value})}/></label>
      <div className="row"><button className="primary" disabled={busy||!draft.title.trim()}>Guardar tarea</button>
      <button type="button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>Cancelar</button></div>
    </form>:<>
      <div className="work-tabs" aria-label="Filtrar tareas">{[['pending','Pendientes'],['done','Completadas'],['all','Todas']].map(([id,label])=>
        <button key={id} className={filter===id?'active':''} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
      {!visible.length&&<p className="work-empty">{filter==='done'?'Todavía no tenés tareas completadas.':filter==='pending'?'No tenés tareas pendientes.':'Todavía no tenés tareas.'}</p>}
      <div className="work-items">{visible.map(task=><section className="work-card" key={task.id}>
        <label className={'work-check task-title'+(task.done?' task-done':'')}>
          <input type="checkbox" checked={task.done} disabled={busy||!!task.archived} onChange={()=>submit('toggle',task)}/><b>{task.title}</b>
        </label>
        <span className={'task-priority task-priority-'+taskPriority(task)}>{priorities[taskPriority(task)].label}</span>
        {task.details&&<p className="work-body">{task.details}</p>}
        {task.room&&<p className="task-origin">Asignada por {task.assignerName||'el grupo'} · {task.roomName}{task.archived?' · Archivado':''}</p>}
        {task.due!==null&&<p className={!task.done&&task.due<Date.now()?'work-overdue':''}>
          {!task.done&&task.due<Date.now()?'Vencida':'Vencimiento'} · {new Date(task.due).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short'})}
        </p>}
        {task.room?<button onClick={()=>openAssigned(task)}>Abrir en el grupo</button>:<div className="row">
          <button disabled={busy} onClick={()=>open(task)}><SquarePen/> Editar</button>
          <button disabled={busy} aria-label={'Eliminar tarea '+task.title} onClick={async()=>{
            if(await ask({title:'Eliminar tarea personal',description:'Se eliminará «'+task.title+'» de tu lista.',action:'Eliminar tarea',danger:true}))submit('remove',task)
          }}><Trash2/></button>
        </div>}
      </section>)}</div>
    </>}
  </div>
}

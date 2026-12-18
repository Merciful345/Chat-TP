import React,{useState} from 'react'
import {Plus,SquarePen,Trash2} from 'lucide-react'
import {useConfirm} from './ConfirmDialog.jsx'

export default function PersonalNotes({notes,act}){
  const ask=useConfirm()
  const [draft,setDraft]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [query,search]=useState('')
  const matches=notes.filter(note=>(note.title+' '+note.body).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    .toSorted((a,b)=>b.updatedAt-a.updatedAt)

  function open(note){
    setDraft(note?{...note}:{title:'',body:''})
    setError('')
  }
  function submit(operation,note){
    if(busy)return
    setBusy(true)
    setError('')
    act('personalNote',undefined,note.id,{op:operation,title:note.title,body:note.body,revision:note.revision},result=>{
      setBusy(false)
      if(result.noteError)setError(result.noteError)
      else setDraft(null)
    },()=>{setBusy(false);setError('No se pudo guardar el cambio. Volvé a intentar.')})
  }
  return <div className="work-panel work-panel-sidebar personal-notes">
    <div className="work-header"><div><h2>Notas personales</h2><p>Solo vos podés verlas.</p></div>
      {!draft&&<button className="primary" onClick={()=>open()}><Plus/> Nueva nota</button>}
    </div>
    {error&&<p className="moderation" role="alert">{error}</p>}
    {draft?<form className="work-card work-form" onSubmit={event=>{event.preventDefault();submit('save',draft)}}>
      <label>Título<input autoFocus required maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>Contenido<textarea aria-label="Contenido" rows={6} maxLength={10000} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
      <div className="row"><button className="primary" disabled={busy||!draft.title.trim()}>Guardar nota</button>
      <button type="button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>Cancelar</button></div>
    </form>:<>
      {!!notes.length&&<input className="account-search" placeholder="Buscar notas" aria-label="Buscar notas" value={query} onChange={e=>search(e.target.value)}/>}
      {!matches.length&&<p className="work-empty">{notes.length?'Sin resultados.':'Todavía no tenés notas.'}</p>}
      <div className="work-items">{matches.map(note=><section className="work-card" key={note.id}>
        <h3>{note.title}</h3>
        {note.body&&<p className="work-body">{note.body}</p>}
        <small>{new Date(note.updatedAt).toLocaleString('es-AR',{dateStyle:'medium',timeStyle:'short'})}</small>
        <div className="row">
          <button disabled={busy} onClick={()=>open(note)}><SquarePen/> Editar</button>
          <button disabled={busy} aria-label={'Eliminar nota '+note.title} onClick={async()=>{
            if(await ask({title:'Eliminar nota personal',description:'Se eliminará «'+note.title+'» de tu lista.',action:'Eliminar nota',danger:true}))submit('remove',note)
          }}><Trash2/></button>
        </div>
      </section>)}</div>
    </>}
  </div>
}

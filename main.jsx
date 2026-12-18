import {categories,templates as shared,eventsList,groups} from './templates.mjs'
import React,{useState as state,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {io} from 'socket.io-client'
import {MessagesSquare,Megaphone,ClipboardPlus,Smile,SmilePlus,Bold,Italic,BellOff,PanelLeftClose,Info,Moon,Minus,NotebookPen,Pin,Bell,LogOut,CalendarDays,Users,Search,SquarePen,BookOpen,Paperclip,SendHorizontal,Reply,Trash2,Bookmark,Star,Clock,LifeBuoy,ListChecks,Video,Zap,ChevronDown,PanelRight,ArrowDown,Ellipsis,X,ChevronLeft,Headphones,GraduationCap,Coffee,ChartNoAxesCombined,Plus,Folder,Check,MessageCircle} from 'lucide-react'
import WorkspaceTools from './WorkspaceTools.jsx'
import PersonalNotes from './PersonalNotes.jsx'
import PersonalTasks from './PersonalTasks.jsx'
import PublicDemo from './PublicDemo.jsx'
import {Announcements,WorkflowForm} from './GroupWorkflow.jsx'
import {ConfirmProvider,useConfirm} from './ConfirmDialog.jsx'
import './style.css'
const backendOrigin=(import.meta.env.VITE_CHAT_BACKEND_URL||'').trim().replace(/\/+$/,'')
const socket=io(backendOrigin||undefined,{autoConnect:false,auth:{token:sessionStorage.chatSession}})
const roles=['agente','supervisor','administrador']
const presenceLabels={available:'Disponible',busy:'Ocupado',dnd:'No molestar',away:'Ausente',invisible:'Invisible',offline:'Desconectado'}
const presenceIcons={available:Check,dnd:Minus,away:Moon}

function PresenceSymbol({state}){
 const Glyph=presenceIcons[state]
 return <span className={'presence-symbol presence-'+state} aria-hidden="true" title={presenceLabels[state]}>
 {Glyph&&<Glyph strokeWidth={state==='away'?2:3}/>}
 </span>
}
function sendRestriction(result){
 if(result.error==='send_rate')return 'Estás enviando mensajes muy rápido. Reintentá en '+result.retryAfter+' s.'
 if(result.error==='send_repeat')return 'Ya enviaste este mensaje. Esperá '+result.retryAfter+' s antes de repetirlo.'
 if(result.error==='direct_disabled')return 'Los mensajes privados están deshabilitados. Usá un grupo de trabajo para conversar.'
}

const messageTones={
 chime:{label:'Campanita',wave:'sine',start:660,end:880,duration:.23,volume:.13},
 pulse:{label:'Pulso suave',wave:'sine',start:420,end:510,duration:.17,volume:.21},
 crystal:{label:'Cristal',wave:'triangle',start:1047,end:1397,duration:.32,volume:.10},
 drop:{label:'Gota',wave:'triangle',start:760,end:465,duration:.28,volume:.16}
}

function playMessageTone(audio,choice='chime'){
 if(audio?.state!=='running')return
 const sound=messageTones[choice]||messageTones.chime
 const start=audio.currentTime
 const gain=audio.createGain()
 gain.gain.setValueAtTime(0.001,start)
 gain.gain.exponentialRampToValueAtTime(sound.volume,start+0.02)
 gain.gain.exponentialRampToValueAtTime(0.001,start+sound.duration-.01)
 gain.connect(audio.destination)
 const tone=audio.createOscillator()
 tone.type=sound.wave
 tone.frequency.setValueAtTime(sound.start,start)
 tone.frequency.setValueAtTime(sound.end,start+sound.duration*.38)
 tone.connect(gain)
 tone.start(start)
 tone.stop(start+sound.duration)
 tone.onended=()=>{tone.disconnect();gain.disconnect()}
}

function AccountForm({onLogin}){
 const [register,setRegister]=state(false),[error,setError]=state(''),[busy,setBusy]=state(false)
 async function submit(event){
   event.preventDefault()
   const details=Object.fromEntries(new FormData(event.currentTarget))
   setBusy(true)
   setError('')
   try{
     const response=await fetch(backendOrigin+'/api/cuenta',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({...details,legacy:register?localStorage.token:undefined})})
     const isJson=(response.headers.get('content-type')||'').includes('application/json')
     if(response.status===404||response.status===405||(!isJson&&response.ok)){
       setError('Esta dirección muestra el chat, pero no tiene configurado el servicio de cuentas.')
       return
     }
     if(!isJson){
       setError('El servicio de cuentas no respondió correctamente.')
       return
     }
     const result=await response.json()
     if(!response.ok){setError(result.error||'No se pudo iniciar sesión.');return}
     if(register)localStorage.removeItem('token')
     onLogin(result.token)
   }catch{setError('No se pudo conectar con el servidor.')}
   finally{setBusy(false)}
 }
 return <main className="sign-in">
 <div className="sign-in-brand" aria-hidden="true"/>
 <div className="sign-in-card"><div className="sign-in-logo" aria-hidden="true"/>
 <h1>{register?'Activar cuenta':'Iniciar sesión'}</h1>
 <form onSubmit={submit}>
 {register&&<><label>Nombre<input name="name" maxLength={36} autoComplete="name" required/></label>
 <label>Código de invitación<input name="code" autoComplete="off" required/></label></>}
 <label>Correo<input name="email" placeholder="nombre@empresa.com" type="email" autoComplete="username" required/></label>
 <label>Contraseña<input name="password" type="password" minLength={10} maxLength={128} autoComplete={register?'new-password':'current-password'} required/></label>
 {error&&<p role="alert">{error}</p>}
 <button className="primary" disabled={busy}>{register?'Activar cuenta':'Entrar'}</button>
 <button type="button" onClick={()=>{setRegister(!register);setError('')}}>{register?'Ya tengo cuenta':'Tengo un código de invitación'}</button>
 </form></div></main>
}
const time=t=>new Date(t).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})
const date=t=>new Date(t).toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
const colors=['#dad7ff','#c4eae6','#fcd9c1','#cfdefc','#f7cee2','#e1dbfa']
function Icon({i,title,on}){return <button type="button" title={title} aria-label={title} onClick={on}>{i}</button>}
function stored(key,initial){
 const [v,set]=state(()=>JSON.parse(localStorage.getItem(key))??initial)
 useEffect(()=>{localStorage.setItem(key,JSON.stringify(v))},[v])
 return [v,id=>set(old=>old.includes(id)?old.filter(x=>x!==id):[id,...old])]
}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const urlPattern = /(?<![\p{L}\p{N}@/])(?:https?:\/\/|www\.)[^\s<>"“”«»`]+/giu

function linkedMessage(text){
 const parts=[]
 let offset=0
 for(const match of text.matchAll(urlPattern)){
   let label=match[0].replace(/[.,!?;:]+$/u,'')
   while(label.endsWith(')')&&label.split(')').length>label.split('(').length){
     label=label.slice(0,-1)
   }
   try{
     const target=new URL(/^www\./i.test(label)?'https://'+label:label)
     if(!['http:','https:'].includes(target.protocol)||target.username||target.password)continue
     parts.push(text.slice(offset,match.index))
     parts.push(<a className="message-link" href={target.href} target="_blank" rel="noopener noreferrer" key={match.index}>{label}</a>)
     offset=match.index+label.length
   }catch{continue}
 }
 return [...parts,text.slice(offset)]
}

function formatText(text,render){
 const blocks=[]
 let offset=0
 for(const match of text.matchAll(/(?<![\p{L}\p{N}*])(?:\*\*([^*\n]+)\*\*|\*([^*\n]+)\*)(?![\p{L}\p{N}*])/gu)){
   blocks.push(<React.Fragment key={'text-'+offset}>{render(text.slice(offset,match.index))}</React.Fragment>)
   blocks.push(match[1]!==undefined?<strong key={match.index}>{render(match[1])}</strong>:<em key={match.index}>{render(match[2])}</em>)
   offset=match.index+match[0].length
 }
 blocks.push(<React.Fragment key={'text-'+offset}>{render(text.slice(offset))}</React.Fragment>)
 return blocks
}

function messageContent(message, users, viewer){
 const names=new Map()
 for(const id of message.mentions||[]){
   const person=users.find(user=>user.id===id)
   if(person)names.set(person.name,id===viewer||names.get(person.name)===true)
 }
 if(!names.size)return formatText(message.text||'',linkedMessage)
 const escaped=[...names.keys()].sort((a,b)=>b.length-a.length)
   .map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))
 const pattern=new RegExp(`(?<![\\p{L}\\p{N}@])@(${escaped.join('|')})(?![\\p{L}\\p{N}_])`,'gu')
 return formatText(message.text||'',text=>linkedMessage(text).flatMap((part,index)=>{
   if(typeof part!=='string')return part
   const result=[]
   let offset=0
   for(const match of part.matchAll(pattern)){
     result.push(part.slice(offset,match.index))
     result.push(<span className={'mention-tag'+(names.get(match[1])?' mention-me':'')} key={index+'-'+match.index}>
       <span className="mention-at">@</span>{match[1]}
     </span>)
     offset=match.index+match[0].length
   }
   result.push(part.slice(offset))
   return result
 }))
}

function PanelResize({side,value,min,max,onResize}){
 const drag=useRef(null)
 const clamp=size=>Math.max(min,Math.min(max,size))
 return <div className={'panel-resize panel-resize-'+side} role="separator" aria-orientation="vertical" tabIndex={0}
   aria-label={side==='left'?'Ancho de conversaciones':'Ancho del panel derecho'} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
   onKeyDown={e=>{
     if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
     e.preventDefault()
     onResize(clamp(value+(e.key==='ArrowRight'?10:-10)*(side==='left'?1:-1)))
   }}
   onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,value}}}
   onPointerMove={e=>{if(drag.current)onResize(clamp(drag.current.value+(e.clientX-drag.current.x)*(side==='left'?1:-1)))}}
   onLostPointerCapture={()=>{drag.current=null}}/>
}

const accountsPath='/admin/cuentas'

function AccountAdmin({act,viewer,users,onBack}){
 const ask=useConfirm()
 const [accounts,setAccounts]=state(null),[selected,select]=state(''),[query,search]=state('')
 const [invite,setInvite]=state(''),[status,report]=state(''),[pending,setPending]=state(false)
 const [roleFilter,setRoleFilter]=state(''),[loadError,setLoadError]=state(false)
 const [overview,setOverview]=state(null),[overviewError,setOverviewError]=state(false)
 function refreshOverview(){
   act('workspaceOverview',undefined,null,{},data=>{setOverview(data);setOverviewError(false)},()=>setOverviewError(true))
 }
 function exportOverview(){
   if(!overview)return
   const rows=[['Indicador','Valor'],['Cuentas activadas',overview.accounts],['Usuarios que escribieron hoy',overview.activeToday],
    ['Mensajes enviados hoy',overview.today],['Grupos activos',overview.activeGroups],[],
    ['Fecha','Mensajes'],...overview.days.map(day=>[new Date(day.date).toLocaleDateString('es-AR'),day.count])]
   const file=new Blob(['\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
   const url=URL.createObjectURL(file)
   const link=document.createElement('a')
   link.href=url
   link.download='actividad-del-chat.csv'
   link.click()
   setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 useEffect(()=>{
   act('listAccounts',undefined,null,{},data=>{setAccounts(data);setLoadError(false)},()=>setLoadError(true))
   refreshOverview()
 },[users.filter(person=>person.role).length])
 const account=accounts?.find(person=>person.id===selected)
 const presence=new Map(users.map(person=>[person.id,person]))
 const roleOf=person=>presence.get(person.id)?.role||person.role
 const results=accounts?.filter(person=>(!roleFilter||roleFilter===roleOf(person))&&normalize(person.name+' '+person.email).includes(normalize(query)))
 const initials=person=>person.name.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()
 async function submit(event){
   event.preventDefault()
   if(pending)return
   const form=event.currentTarget
   const {name,email,password}=Object.fromEntries(new FormData(form))
   if(password&&!await ask({title:'Restablecer contraseña',description:'Se cerrarán las sesiones abiertas de esta cuenta.',action:'Restablecer contraseña',danger:true}))return
   setPending(true)
   report('')
   act('updateAccount',undefined,null,{to:account.id,name,email,...(password?{password}:{})},result=>{
     setPending(false)
     if(result.accountError){report(result.accountError);return}
     setAccounts(result.accounts)
     form.elements.password.value=''
     report('Cambios guardados.')
   },()=>{setPending(false);report('No se pudieron guardar los cambios.')})
 }
 return <main className="account-admin">
 <div className="accounts-header"><img src="/tp-logo.svg" alt="TP"/><button onClick={onBack}><ChevronLeft/> Volver al chat</button></div>
 <div className="accounts-content">
 <div className="accounts-heading"><h1>Administrar cuentas</h1><p>Buscá usuarios, administrá sus permisos y consultá cómo se activó cada cuenta.</p></div>
 <section className="workspace-overview">
 <div className="row workspace-overview-heading"><h2>Actividad del espacio</h2><div className="row">
 <button onClick={refreshOverview}>Actualizar métricas</button><button onClick={exportOverview} disabled={!overview}>Exportar CSV</button>
 </div></div>
 {overviewError&&<p role="status">No se pudo actualizar la actividad.</p>}
 {!overview&&!overviewError&&<p>Cargando actividad…</p>}
 {overview&&<>
 <dl className="workspace-metrics">
 {[[overview.accounts,'Cuentas activadas'],[overview.activeToday,'Usuarios que escribieron hoy'],[overview.today,'Mensajes enviados hoy'],[overview.activeGroups,'Grupos activos']].map(([value,label])=>
 <div key={label}><dt>{label}</dt><dd>{value.toLocaleString('es-AR')}</dd></div>)}
 </dl>
 <h3>Mensajes de los últimos 7 días</h3>
 <ol className="workspace-bars">{overview.days.map(day=><li key={day.date}><b>{day.count}</b>
 <span style={{height:(day.count/Math.max(1,...overview.days.map(d=>d.count))*55+3)+'px'}}/>
 <small>{new Date(day.date+43200000).toLocaleDateString('es-AR',{weekday:'short',day:'numeric'})}</small></li>)}</ol>
 </>}
 </section>
 <div className="accounts-grid">
 <div className="accounts-directory">
 <section><h2>Directorio <small>{accounts?.length??0} cuentas activadas</small></h2>
 <div className="accounts-filters">
 <input className="account-search" aria-label="Buscar cuentas" placeholder="Buscar por nombre o correo" value={query} onChange={e=>search(e.target.value)}/>
 <select aria-label="Filtrar por rol" value={roleFilter} onChange={e=>setRoleFilter(e.target.value)}><option value="">Todos los roles</option>{roles.map(role=><option key={role}>{role}</option>)}</select>
 </div>
 <div className="account-list">{loadError?<p>No se pudo cargar el directorio.</p>:!results?<p>Cargando cuentas…</p>:!results.length?<p>No hay cuentas que coincidan.</p>:results.map(person=>
 <button key={person.id} aria-pressed={selected===person.id} className={selected===person.id?'active':''} onClick={()=>{select(person.id);report('')}}>
 <span className="avatar">{initials(person)}{presence.get(person.id)?.online&&<PresenceSymbol state={presence.get(person.id).presence||'available'}/>}</span>
 <span className="account-list-name"><b>{person.name}</b><small>{person.email}</small></span><small className="account-badge">{roleOf(person)}</small>
 </button>)}</div>
 </section>
 <section><h2>Invitar a una persona</h2>
 <form onSubmit={e=>{e.preventDefault();act('invite',new FormData(e.currentTarget).get('role'),null,{},setInvite)}}>
 <select aria-label="Rol de invitación" name="role">{roles.map(role=><option key={role}>{role}</option>)}</select>
 <button className="primary">Generar código de invitación</button>
 {invite&&<input readOnly aria-label="Código generado" value={invite} onFocus={e=>e.target.select()}/>}
 </form></section>
 </div>
 {account?<section key={account.id} className="account-detail">
 <div className="account-detail-heading"><span className="avatar">{initials(account)}</span><div><h2>{account.name}</h2><p>{account.email}</p></div><span className="account-badge">{roleOf(account)}</span></div>
 <dl className="account-join"><dt>Estado</dt><dd>{presence.get(account.id)?.online?'En línea':'Desconectado'}</dd>
 <dt>Código utilizado</dt><dd>{account.usedInviteCode?<code>{account.usedInviteCode}</code>:account.joinMethod==='setup'?'Configuración inicial':'Sin registro de activación'}</dd>
 {account.joinedAt&&<><dt>Activación</dt><dd>{date(account.joinedAt)} · {time(account.joinedAt)}</dd></>}</dl>
 <h3>Datos de la cuenta</h3>
 <form className="account-edit" onSubmit={submit}>
 <label>Nombre<input name="name" defaultValue={account.name} maxLength={36} required/></label>
 <label>Correo<input name="email" type="email" defaultValue={account.email} maxLength={254} required/></label>
 <label>Nueva contraseña<input name="password" type="password" placeholder="Dejar vacía para conservar la actual" minLength={10} maxLength={128} autoComplete="new-password"/></label>
 {status&&<p role="status">{status}</p>}
 <button className="primary" disabled={pending}>Guardar cuenta</button>
 </form>
 {account.id!==viewer&&<select className="account-role" aria-label="Rol de la cuenta" value={users.find(person=>person.id===account.id)?.role||account.role}
 onChange={e=>act('role',e.target.value,null,{to:account.id})}>{roles.map(role=><option key={role}>{role}</option>)}</select>}
 </section>:<section className="account-empty"><Users/><h2>Seleccioná una cuenta</h2><p>Elegí una persona del directorio para ver su ficha y editar sus datos.</p></section>}
 </div></div></main>
}

function App(){
 const ask=useConfirm()
 const [path,setPath]=state(location.pathname)
 useEffect(()=>{
   const update=()=>setPath(location.pathname)
   window.addEventListener('popstate',update)
   return ()=>window.removeEventListener('popstate',update)
 },[])
 function navigate(destination){
   if(location.pathname!==destination)history.pushState(null,'',destination)
   setPath(destination)
   M('')
 }
 const [contextMenu,setContextMenu]=state(null)
 const [messageTarget,setMessageTarget]=state(null)
 const [messageDraft,setMessageDraft]=state(''),[messageError,setMessageError]=state(''),[messageSaving,saveMessagePending]=state(false)
 const [mentionIds,setMentionIds]=state([]),[caret,setCaret]=state(0),[mentionDismissed,dismissMention]=state(false)
 const [readActivity,toggleActivity]=stored('readActivity',[])
 const [personalPanel,setPersonalPanel]=state('')
 const [workJump,setWorkJump]=state(null),[workspaceTime,setWorkspaceTime]=state(Date.now())
 const [assignmentSource,setAssignmentSource]=state(null)
 useEffect(()=>{
   const timer=setInterval(()=>setWorkspaceTime(Date.now()),60000)
   return ()=>clearInterval(timer)
 },[])
 const [mutedRooms,toggleMute]=stored('mutedRooms',[])
 const [pinnedRooms,toggleRoomPin]=stored('pinnedRooms',[])
 const [typing,setTyping]=state({})
 const lastTyping=useRef(0)
 const [unreadMarker,setUnreadMarker]=state(null)
 const [sideView,setSideView]=state('Plantillas')
 const [leftClosed,setLeftClosed]=state(false)
 const [panelWidths,setPanelWidths]=state(()=>JSON.parse(localStorage.chatPanelWidths||'{"left":290,"right":330}'))
 const [appearance,setAppearance]=state(()=>JSON.parse(localStorage.chatAppearance||'{"theme":"light","density":"normal","background":"pattern"}'))
 const [emojiMenu,setEmojiMenu]=state(false),[reactionMenu,setReactionMenu]=state('')
 const [searchRoom,setSearchRoom]=state(null)
 useEffect(()=>{localStorage.chatPanelWidths=JSON.stringify(panelWidths)},[panelWidths])
 useEffect(()=>{localStorage.chatAppearance=JSON.stringify(appearance)},[appearance])
 const [mutedSound,toggleSound]=stored('mutedSound',[])
 const [soundChoices,setSoundChoices]=state(()=>JSON.parse(localStorage.messageTones||'{}'))
 const [audioStatus,setAudioStatus]=state('waiting')
 const audioRef=useRef(null)
 const [favorites,star]=stored('favorites',[]),[saved,save]=stored('saved',[]),[panel,toggle]=state(true),[term,search]=state(''),[away,scroll]=state(false),[menu,show]=state('')
 const [seen,read]=state(()=>JSON.parse(localStorage.seen||'{}'))
 const [wide,resize]=state(innerWidth>=1160)
 useEffect(()=>{
 const size=()=>resize(innerWidth>=1160)
 const keys=e=>{if(document.querySelector('dialog[open]'))return
 if(e.key==='Escape'){dismissMention(true);setContextMenu(null);M('');Q('');show('');search('');setEmojiMenu(false);setReactionMenu('')}
 if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();document.querySelector('header input')?.focus()}}
 window.addEventListener('resize',size);window.addEventListener('keydown',keys)
 return ()=>{window.removeEventListener('resize',size);window.removeEventListener('keydown',keys)}
 },[])

 const [d,set]=state(),[room,R]=state('0'),[modal,M]=state(''),[q,Q]=state(''),[tab,T]=state('Chat'),[value,V]=state(''),[reply,A]=state(),[category,C]=state('Frecuentes'),[online,O]=state(false),[mobile,B]=state(false),[filter,L]=state('Todos')
 const bottom=useRef(),input=useRef()
 const [editing,edit]=state(),[draft,write]=state('')
 const [moderation,setModeration]=state(null)
 const [sendNotice,setSendNotice]=state(null)
 const [session,setSession]=state(sessionStorage.chatSession)
 const soundUser=d?.me
 const selectedTone=soundChoices[soundUser]||'chime'
 async function enableAudio(){
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio){setAudioStatus('unsupported');return}
   if(!audioRef.current){
     const context=new Audio()
     context.onstatechange=()=>setAudioStatus(context.state==='running'?'ready':'waiting')
     audioRef.current=context
   }
   const context=audioRef.current
   if(context.state!=='running')await context.resume()
   setAudioStatus(context.state==='running'?'ready':'waiting')
 }
 useEffect(()=>{
   const unlock=()=>{if(audioRef.current?.state!=='running')enableAudio().catch(()=>setAudioStatus('waiting'))}
   window.addEventListener('click',unlock)
   window.addEventListener('keydown',unlock)
   return ()=>{
     window.removeEventListener('click',unlock)
     window.removeEventListener('keydown',unlock)
   }
 },[])
 useEffect(()=>{
   if(!soundUser||mutedSound.includes(soundUser))return
   const incoming=({room,direct})=>{
     if(!direct&&mutedRooms.includes(soundUser+':'+room))return
     if(audioRef.current?.state==='running')playMessageTone(audioRef.current,selectedTone)
     else if(audioRef.current)enableAudio().then(()=>playMessageTone(audioRef.current,selectedTone)).catch(()=>setAudioStatus('waiting'))
   }
   socket.on('message:new',incoming)
   return ()=>socket.off('message:new',incoming)
 },[soundUser,mutedSound,mutedRooms,selectedTone])
 const templates=[...shared,...(d?.personal||[])]
 function editor(item){
   edit(item)
   write(item?.text??value)
   M(item?'Editar plantilla':'Nueva plantilla')
 }
 function closeEditor(){
   search('');C('Personales');setSideView('Plantillas')
   if(wide){toggle(true);M('')}else M('Plantillas')
 }

 function endSession(){
   sessionStorage.removeItem('chatSession')
   setSession(null);set(undefined);setPersonalPanel('');setTyping({});clear();M('');R('0');T('Chat');Q('');B(false)
 }
 useEffect(()=>{
   if(!session)return
   const data=x=>{set(x);O(true)}
   const writing=({room,writers})=>setTyping(old=>({...old,[room]:writers}))
   const disconnected=reason=>{O(false);setTyping({});if(reason==='io server disconnect')endSession()}
   const refused=error=>{if(error.message==='auth_required')endSession()}
   socket.auth={token:session}
   socket.on('data',data).on('typing',writing).on('disconnect',disconnected).on('connect_error',refused).connect()
   return ()=>{socket.off('data',data).off('typing',writing).off('disconnect',disconnected).off('connect_error',refused).disconnect()}
 },[session])
 const list=d?.messages.filter(m=>m.room===room)||[]
 const latest=list.at(-1)
 const visible=mobile||innerWidth>760
 useEffect(()=>{scroll(false);bottom.current?.scrollIntoView()},[room,tab,mobile])
 useEffect(()=>{if(!away||latest?.author===d?.me)bottom.current?.scrollIntoView()},[latest?.id])
 useEffect(()=>{
   if(!d||!away||tab!=='Chat'||unreadMarker?.room===room)return
   const pending=list.filter(m=>m.author!==d.me&&m.time>(seen[d.me+':'+room]??Infinity))
   if(pending.length)setUnreadMarker({room,id:pending[0].id,count:pending.length})
 },[d,away,room,tab,unreadMarker,seen])
 useEffect(()=>{
 if(!d)return
 read(old=>{
 const next={...old}
 for(const r of d.rooms)next[d.me+':'+r.id]??=d.messages.findLast(m=>m.room===r.id)?.time||0
 if(visible&&!away&&tab==='Chat')next[d.me+':'+room]=latest?.time||0
 localStorage.seen=JSON.stringify(next);return next
 })
 },[room,visible,away,tab,d])
 useEffect(()=>{
   if(d&&!d.rooms.some(item=>item.id===room)){R('0');T('Chat');M('');V('');setMentionIds([]);A();L('Todos');setContextMenu(null)}
 },[d,room])
 if(!session)return <AccountForm onLogin={token=>{sessionStorage.chatSession=token;setSession(token)}}/>
 if(!d)return <div className="chat-loading" role="status"><span>Conectando al chat…</span><i/><i/><i/></div>
 const {users,rooms,messages,me}=d,user=id=>users.find(u=>u.id===id),other=r=>user(r.members?.find(x=>x!==me)),name=r=>r.name||other(r).name,current=rooms.find(r=>r.id===room)||rooms.find(r=>r.id==='0')
 const admin=user(me).role==='administrador'
 const managesGroups=admin||user(me).role==='supervisor'
 const restrictedChat=!current.name
 const readOnlyChat=current.archived||restrictedChat
 const canManageCurrent=managesGroups&&!readOnlyChat
 function context(event,items){
   if(event.target.closest('a,input,textarea')||window.getSelection()?.toString())return
   event.preventDefault()
   const rect=event.currentTarget.getBoundingClientRect()
   const x=event.clientX||rect.left
   const y=event.clientY||rect.bottom
   setContextMenu({items,x:Math.max(6,Math.min(x,innerWidth-216)),y:Math.max(6,Math.min(y,innerHeight-items.length*39-18))})
 }
 function messageContext(event,message){
   const items=[
     ['Copiar mensaje',()=>navigator.clipboard.writeText(message.text||summary(message)).catch(()=>alert('No se pudo copiar el mensaje.'))],
     [saved.includes(message.id)?'Quitar de guardados':'Guardar mensaje',()=>save(message.id)]
   ]
   if(message.revisions?.length)items.push(['Ver historial',()=>showHistory(message)])
   if(!readOnlyChat){
     items.push(['Responder',()=>{A(message);T('Chat');input.current?.focus()}])
     if(message.author===me)items.push(['Editar mensaje',()=>editMessage(message)])
     if(managesGroups&&current.name)items.push([message.pinnedAt?'Desfijar mensaje':'Fijar mensaje',()=>pinMessage(message)])
     if(canManageCurrent)items.push(['Asignar tarea desde el mensaje',()=>showAssignment(message)])
   }
   context(event,items)
 }
 function editMessage(message){
   setMessageTarget({id:message.id,revision:message.revisions?.length||0})
   setMessageDraft(message.text||'');setMessageError('');saveMessagePending(false);M('Editar mensaje')
 }
 function showHistory(message){setMessageTarget({id:message.id});M('Historial del mensaje')}
 function showAssignment(source=null){setAssignmentSource(source);M('Asignar tarea')}
 function openAssigned(task){
   open(task.room)
   setWorkJump({id:task.id,kind:'task'})
   T('Herramientas')
 }
 function pinMessage(message){act(message.pinnedAt?'unpinMessage':'pinMessage',undefined,message.id)}
 function submitMessageEdit(event){
   event.preventDefault()
   if(!messageDraft.trim()||messageSaving||!messageTarget)return
   saveMessagePending(true)
   setMessageError('')
   act('edit',messageDraft,messageTarget.id,{revision:messageTarget.revision},result=>{
     saveMessagePending(false)
     const restriction=sendRestriction(result)
     if(restriction){setMessageError(restriction);return}
     if(result.error==='toxicity'){setMessageError('Edición bloqueada por posible '+result.categories.join(' o ')+'. Revisá el texto.');return}
     if(result.error==='moderation_unavailable'){setMessageError('La moderación no está disponible. Probá nuevamente.');return}
     M('')
   },()=>{saveMessagePending(false);setMessageError('No se pudo guardar. Verificá si el mensaje cambió o el chat se archivó.')})
 }
 function act(type,text,id,extra={},cb=()=>{},onFailure){
 if(!socket.connected)return onFailure?onFailure():alert('Sin conexión')
 socket.timeout(10000).emit('action',{type,text,id,room,...extra},(err,res)=>{
   if(err||!res)return onFailure?onFailure():alert('No se pudo confirmar la operación')
   if(type==='edit'&&res.error)return cb(res)
   const restriction=sendRestriction(res)
   if(restriction){
     if(extra.start!==undefined)return alert(restriction)
     return setSendNotice({room,text:restriction})
   }
   if(res.error==='toxicity')return setModeration({room,text,categories:res.categories})
   if(res.error==='moderation_unavailable')return setModeration({room,text,unavailable:true})
   if(res.warning)setModeration({room,warning:true})
   if(type==='send')setSendNotice(null)
   cb(res)
 })
 }
 function stopWriting(){if(socket.connected)socket.emit('typing',null);lastTyping.current=0}
 function updateDraft(text){
   V(text)
   if(!text.trim()){stopWriting();return}
   if(!readOnlyChat&&socket.connected&&Date.now()-lastTyping.current>850){
     lastTyping.current=Date.now()
     socket.emit('typing',room)
   }
 }
 function clear(){V('');stopWriting();setMentionIds([]);setSendNotice(null);setEmojiMenu(false);A();C('Frecuentes')}
 function open(id,target){
   setWorkJump(null)
   if(room!==id)clear()
   if(room!==id||!visible){
     const pending=messages.filter(m=>m.room===id&&m.author!==me&&m.time>(seen[me+':'+id]??Infinity))
     setUnreadMarker(pending.length?{room:id,id:pending[0].id,count:pending.length}:null)
   }
   if(rooms.find(r=>r.id===id)?.archived)L('Archivados')
   else if(filter==='Archivados')L('Todos')
   R(id);T('Chat');M('');Q('');setSearchRoom(null);B(true)
   const destination=target||(room!==id||!visible?messages.find(m=>m.room===id&&m.author!==me&&m.time>(seen[me+':'+id]??Infinity))?.id:null)
   if(destination)setTimeout(()=>{document.getElementById(destination)?.scrollIntoView({block:'center'})},80)
 }
 const myPresence=d.profile?.presence||'available'
 function avatar(u){
   const presence=u.id===me?(online?myPresence:'offline'):(u.presence||(u.online?'available':'offline'))
   return <span className="avatar" style={{background:colors[users.indexOf(u)%6]}}>{u.name.split(/ +/).slice(0,2).map(x=>x[0]).join('').toUpperCase()}
   {(presence!=='offline'||u.id===me)&&<PresenceSymbol state={presence}/>}</span>
 }
 function badge(r){let I=[Users,ChartNoAxesCombined,GraduationCap,Headphones,Coffee][r.id]||MessagesSquare;return !r.name?avatar(other(r)):<span className={'badge b'+r.id}><I/></span>}
 const summary=m=>m?.event?.title||m?.text||m?.file?.name||'Sin mensajes'
 const blockedDraft=moderation?.room===room&&moderation.text===value
 function send(extra={}){
 if(!extra.template&&!value.trim())return
 act('send',extra.template?undefined:value,reply?.id,extra.template?extra:{mentions:mentionIds},()=>{
   if(!extra.template&&input.current?.value===value){V('');setMentionIds([]);lastTyping.current=0}
   A();M('');T('Chat');input.current?.focus()
 })}
 function card(m){
 const {start,title,minutes}=m.event,dt=new Date(start)
 return <section><div className="row"><div className="date">{dt.toLocaleString('es',{month:'short'})}<strong>{dt.getDate()}</strong></div><div><b>{title}</b><div>{date(start)}</div>{time(start)} – {time(start+minutes*60000)}</div></div>
 <footer>{['Sí','Quizás','No'].map(v=><button key={v} className={m.votes[me]===v?'active':''} title={users.filter(u=>m.votes[u.id]===v).map(u=>u.name).join(', ')} disabled={!rooms.find(r=>r.id===m.room)?.name||rooms.find(r=>r.id===m.room)?.archived} onClick={()=>act('vote',v,m.id,{room:m.room})}>{v==='Sí'?'Asistiré':v} {Object.values(m.votes).filter(x=>x===v).length||''}</button>)}</footer></section>}
 const last=r=>messages.findLast(m=>m.room===r.id)
 const match=s=>normalize(s).includes(normalize(q))
 const people=users.filter(u=>!current.members||current.members.includes(u.id))
 const mentionMatch=!mentionDismissed&&value.slice(0,caret).match(/(?:^|\s)@([\p{L}\p{N}_.-]*)$/u)
 const mentionSuggestions=mentionMatch?people.filter(person=>person.role&&person.id!==me&&normalize(person.name).includes(normalize(mentionMatch[1]))).slice(0,6):[]
 function insertMention(person){
   if(!mentionMatch)return
   const start=caret-mentionMatch[1].length-1
   const display='@'+person.name+' '
   const next=value.slice(0,start)+display+value.slice(caret)
   if(next.length>5000||(!mentionIds.includes(person.id)&&mentionIds.length>=30))return
   V(next)
   setMentionIds(ids=>ids.includes(person.id)?ids:[...ids,person.id])
   dismissMention(true)
   requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(start+display.length,start+display.length)})
 }
 const ownMessages=new Set(messages.filter(m=>m.author===me).map(m=>m.id))
 const activity=messages.filter(m=>m.author!==me&&(m.mentions?.includes(me)||ownMessages.has(m.reply))).reverse()
 const activityKey=m=>me+':'+m.id
 const myAssignments=(d.workspace||[]).filter(item=>item.kind==='task'&&item.assignee===me).map(task=>{
   const group=rooms.find(r=>r.id===task.room)
   return {...task,roomName:group?.name,archived:group?.archived,assignerName:user(task.assignedBy||task.author)?.name}
 })
 const announcements=(d.workspace||[]).filter(item=>item.kind==='announcement'&&item.room===room).toReversed()
 const activeAnnouncements=announcements.filter(item=>item.expires===null||item.expires>workspaceTime)
 const highlightedAnnouncement=activeAnnouncements.find(item=>item.canRead&&item.readAt===null)||activeAnnouncements[0]
 const workReminders=(d.workspace||[]).filter(item=>{
   if(rooms.find(r=>r.id===item.room)?.archived)return false
   if(item.kind==='task')return item.assignee===me&&!item.done
   if(item.kind==='announcement')return item.canRead&&item.readAt===null&&(item.expires===null||item.expires>workspaceTime)
   return item.kind==='approval'&&item.approver===me&&item.status==='pending'&&managesGroups
 })
 function reminderKind(item){
   if(item.kind==='announcement')return 'Comunicado pendiente de lectura'
   if(item.kind==='approval')return 'Aprobación pendiente'
   if(item.due!==null&&item.due<=workspaceTime)return 'Tarea vencida'
   if(item.due!==null&&item.due<=workspaceTime+86400000)return 'Tarea por vencer'
   return 'Tarea asignada'
 }
 const workKey=item=>me+':work:'+item.id+':'+(item.assignedAt??item.time)+':'+reminderKind(item)
 const activityUnread=activity.filter(m=>!readActivity.includes(activityKey(m))).length+
   workReminders.filter(item=>!readActivity.includes(workKey(item))).length
 const roomMuted=r=>mutedRooms.includes(me+':'+r.id)
 const events=messages.filter(m=>m.event).sort((a,b)=>a.event.start-b.event.start)
 const unread=r=>roomMuted(r)?0:messages.filter(m=>m.room===r.id&&m.author!==me&&m.time>(seen[me+':'+r.id]??Infinity)).length
 const pinnedRoom=r=>pinnedRooms.includes(me+':'+r.id)
 function typingText(r){
   const names=(typing[r.id]||[]).filter(id=>id!==me).map(id=>user(id)?.name).filter(Boolean)
   if(names.length===1)return names[0]+' está escribiendo…'
   if(names.length===2)return names.join(' y ')+' están escribiendo…'
   return names.length>2?names.length+' personas están escribiendo…':''
 }
 function insertDraft(before,after='',fallback=''){
   const field=input.current
   if(!field)return
   const start=field.selectionStart,end=field.selectionEnd
   const selection=value.slice(start,end)||fallback
   const next=value.slice(0,start)+before+selection+after+value.slice(end)
   if(next.length>5000)return
   updateDraft(next)
   requestAnimationFrame(()=>{
     input.current?.focus()
     if(fallback&&start===end)input.current?.setSelectionRange(start+before.length,start+before.length+fallback.length)
     else input.current?.setSelectionRange(start+before.length+selection.length+after.length,start+before.length+selection.length+after.length)
   })
 }
 const filtered=list.filter(m=>tab==='Chat'||(tab==='Eventos'?m.event:tab==='Guardados'?saved.includes(m.id):tab==='Fijados'?m.pinnedAt:m.file))
 const historyMessage=list.find(m=>m.id===messageTarget?.id)
 const choose=async t=>{if(value.trim()&&value!==t.text&&!await ask({title:'Reemplazar borrador',description:'El texto del borrador se reemplazará por la plantilla seleccionada.',action:'Reemplazar'}))return
 V(t.text);setMentionIds([]);requestAnimationFrame(()=>input.current?.focus());M('');T('Chat');search('');bottom.current?.scrollIntoView()}
 const options=items=>items.map(t=><div className={'template '+(value===t.text?'chosen':'')} key={t.id}><button className="option" onClick={()=>choose(t)}>{t.text}</button>{t.category==='Personales'&&<Icon title="Editar plantilla" i={<SquarePen/>} on={()=>editor(t)}/>}<button title={favorites.includes(t.id)?'Quitar de favoritos':'Agregar a favoritos'} onClick={()=>star(t.id)}><Star fill={favorites.includes(t.id)?'#ffbd45':'none'}/></button></div>)
 const library=<div className="library">
 <div className="row"><h3>Plantillas</h3><small>{templates.length}</small></div>
 <div className="find"><Search/><input placeholder="Buscar plantilla" value={term} onChange={e=>search(e.target.value)}/>{term&&<Icon title="Limpiar" i={<X/>} on={()=>search('')}/>}</div>
 <button className="addPersonal" onClick={()=>editor()}><Plus/> Nueva plantilla personal</button>
 {term?(templates.some(t=>normalize(t.text+' '+t.category).includes(normalize(term)))?options(templates.filter(t=>normalize(t.text+' '+t.category).includes(normalize(term)))):<center>Sin coincidencias</center>):['Favoritas','Personales',...Object.keys(categories)].map((k,i)=>{
 const I=[Star,SquarePen,Zap,Clock,LifeBuoy,ListChecks,Headphones,Video][i],items=templates.filter(t=>i?t.category===k:favorites.includes(t.id))
 return <div className="group" key={k}><button className={'cat c'+i} aria-expanded={category===k} onClick={()=>C(category===k?'':k)}><I/>{k}<small>{items.length}</small><ChevronDown/></button>{category===k&&(items.length?options(items):<p>{i?'Creá una plantilla personal para verla acá.':'Marcá una plantilla con la estrella para encontrarla acá.'}</p>)}</div>
 })}
 </div>
 function openSide(view){
   setSideView(view)
   if(wide)toggle(true)
   else M(view==='Plantillas'?'Plantillas':'Panel de conversación')
 }
 const openLibrary=()=>{search('');openSide('Plantillas');if(wide)setTimeout(()=>document.querySelector('.side input')?.focus(),50)}
 const panelModal=modal==='Plantillas'||modal==='Panel de conversación'
 const panelBody=<>
 <div className="side-tools row"><select aria-label="Vista del panel derecho" value={sideView} onChange={e=>setSideView(e.target.value)}>
 {['Plantillas','Información','Miembros','Archivos','Enlaces','Fijados','Tareas','Actividad'].map(view=><option key={view}>{view}</option>)}</select>
 <Icon title="Cerrar panel derecho" i={<X/>} on={()=>panelModal?M(''):toggle(false)}/></div>
 {sideView==='Plantillas'?library:<div className="side-data">
 <h3>{sideView}</h3>
 {sideView==='Información'&&<dl>
 <dt>Conversación</dt><dd>{name(current)}</dd><dt>Acceso</dt><dd>{current.archived?'Archivado':current.members?'Privado':'Público'}</dd>
 <dt>Descripción</dt><dd>{current.description||'Sin descripción'}</dd></dl>}
 {sideView==='Miembros'&&people.map(person=><div className="side-member row" key={person.id}>{avatar(person)}<span>{person.name}<small>{person.online?presenceLabels[person.presence||'available']:'Desconectado'}</small></span></div>)}
 {sideView==='Archivos'&&(list.some(m=>m.file)?list.filter(m=>m.file).map(m=><a key={m.id} href={m.file.data} download={m.file.name}><Paperclip/> {m.file.name}</a>):<p>Este chat todavía no tiene archivos compartidos.</p>)}
 {sideView==='Enlaces'&&(()=>{
   const links=list.flatMap(m=>linkedMessage(m.text||'').filter(React.isValidElement).map((link,index)=><div key={m.id+':'+index}>{link}</div>))
   return links.length?links:<p>Todavía no se compartieron enlaces.</p>
 })()}
 {sideView==='Fijados'&&(list.some(m=>m.pinnedAt)?list.filter(m=>m.pinnedAt).map(m=><button key={m.id} onClick={()=>open(room,m.id)}>{summary(m)}</button>):<p>No hay mensajes fijados.</p>)}
 {sideView==='Tareas'&&(()=>{
   const tasks=(d.workspace||[]).filter(item=>item.room===room&&item.kind==='task')
   return tasks.length?tasks.map(task=><button key={task.id} onClick={()=>{if(panelModal)M('');setWorkJump({id:task.id,kind:'task'});T('Herramientas')}}>
     <span>{task.title}<small>{task.done?'Completada':'Pendiente'}{task.assignee?' · '+user(task.assignee)?.name:''}</small></span></button>):<p>No hay tareas asociadas.</p>
 })()}
 {sideView==='Actividad'&&(list.length?list.slice(-15).reverse().map(m=><button key={m.id} onClick={()=>open(room,m.id)}><span>{summary(m)}<small>{user(m.author).name} · {time(m.time)}</small></span></button>):<p>No hay actividad reciente.</p>)}
 </div>}
 </>
 const commands=[
   ['ayuda','Ver cómo usar el espacio de trabajo',()=>M('Ayuda')],
   ['plantillas','Abrir la biblioteca',openLibrary],
   ['evento','Crear una invitación',()=>M('Crear evento')],
   ['buscar','Buscar chats y mensajes',()=>document.querySelector('header input')?.focus()],
   ['guardados','Ver mensajes guardados',()=>T('Guardados')],
   ...(current.name?[['herramientas','Abrir encuestas, tareas y notas',()=>T('Herramientas')]]:[]),
   ['link','Escribir una URL',()=>{V('https://');input.current?.focus()}]
 ]
 const commandPrefix=/^\/[a-z]*$/i.test(value)?value.slice(1).toLowerCase():null
 const suggestions=commandPrefix===null?[]:commands.filter(([name])=>name.startsWith(commandPrefix))
 function runCommand(command){
   V('')
   command[2]()
 }
 function submitDraft(){
   if(mentionSuggestions.length)insertMention(mentionSuggestions[0])
   else if(suggestions.length)runCommand(suggestions[0])
   else if(online)send()
 }
 if(path===accountsPath){
   return admin?<AccountAdmin act={act} viewer={me} users={users} onBack={()=>navigate('/')}/>:
     <main className="account-admin account-denied"><section><h1>Acceso restringido</h1>
     <p>La administración de cuentas está reservada a administradores.</p>
     <button className="primary" onClick={()=>navigate('/')}>Volver al chat</button></section></main>
 }
 return <div data-panel={wide&&panel} data-left-closed={leftClosed} data-theme={appearance.theme} data-density={appearance.density}
 data-background={appearance.background} style={{'--left-panel':panelWidths.left+'px','--right-panel':panelWidths.right+'px'}} className={mobile?'app mobile':'app'}>
 <header><img className="header-logo" src="/tp-logo.svg" alt="TP"/><label><Search/><input placeholder={searchRoom?'Buscar en este chat':'Buscar chats y mensajes'} value={q} onChange={e=>Q(e.target.value)}/>{q&&<Icon title="Cerrar" i={<X/>} on={()=>{Q('');setSearchRoom(null)}}/>}</label><span className="status"><PresenceSymbol state={online?myPresence:'offline'}/>{online?presenceLabels[myPresence]:'Reconectando…'}</span><button className="header-activity" title="Abrir actividad" aria-label="Abrir actividad" onClick={()=>M('Actividad')}><Bell/>{activityUnread>0&&<span className="activity-count">{Math.min(99,activityUnread)}</span>}</button><button title="Mi perfil" onClick={()=>M('Mi perfil')}>{avatar(user(me))}</button></header>
 {q&&<div className="results">{rooms.filter(r=>!searchRoom&&match(name(r))).map(r=><button key={r.id} onClick={()=>open(r.id)}>{badge(r)}{name(r)}</button>)}{messages.filter(m=>(!searchRoom||m.room===searchRoom)&&match(summary(m))).reverse().map(m=><button key={m.id} onClick={()=>open(m.room,m.id)}><b>{user(m.author).name}</b>{summary(m)}</button>)}<small>Fin de resultados</small></div>}
 <nav>{[[MessageCircle,'Chat'],[NotebookPen,'Notas'],[ListChecks,'Tareas'],[Bell,'Actividad'],[CalendarDays,'Calendario'],[Users,'Personas'],[Info,'Sistema']].map(([I,t])=><button key={t} className={(modal||personalPanel||'Chat')===t?'selected':''} onClick={()=>{
 if(t==='Notas'||t==='Tareas'){setLeftClosed(false);setPersonalPanel(t);M('')}
 else{if(t==='Chat'){setPersonalPanel('');setLeftClosed(false)}M(t==='Chat'?'':t)}
 B(false)
 }}><I/>{t}{t==='Actividad'&&activityUnread>0&&<span className="activity-count" aria-label={activityUnread+' avisos nuevos'}>{Math.min(99,activityUnread)}</span>}</button>)}</nav>
 <aside className="conversation-sidebar"><PanelResize side="left" value={panelWidths.left} min={220} max={350} onResize={left=>setPanelWidths(old=>({...old,left}))}/>{personalPanel?<div className="notes-sidebar"><div className="notes-sidebar-actions">
 <button onClick={()=>setPersonalPanel('')}><ChevronLeft/> Volver a chats</button>
 <button className="notes-back-mobile" onClick={()=>{setPersonalPanel('');B(true)}}>Ver conversación</button>
 </div>{personalPanel==='Tareas'?<PersonalTasks key={me} tasks={d.personalTasks||[]} assigned={myAssignments} act={act} openAssigned={openAssigned}/>:<PersonalNotes key={me} notes={d.personalNotes||[]} act={act}/>}</div>:<><div className="row"><h2>Chats</h2><span className="collapse-left"><Icon title="Contraer conversaciones" i={<PanelLeftClose/>} on={()=>setLeftClosed(true)}/></span>{managesGroups&&<Icon title="Nuevo chat" i={<SquarePen/>} on={()=>M('Nuevo chat')}/>}</div>
 <div className="filters">{['Todos','Grupos','Privados','Archivados'].map(x=><button key={x} className={filter===x?'active':''} onClick={()=>L(x)}>{x}</button>)}</div>
 <h4>Recientes</h4>
 {rooms.filter(r=>filter==='Archivados'?r.archived:!r.archived&&(filter==='Todos'||(filter==='Grupos'?!!r.name:!!r.members))).sort((a,b)=>Number(pinnedRoom(b))-Number(pinnedRoom(a))||(last(b)?.time||0)-(last(a)?.time||0)).map(r=><button key={r.id} className={'room '+(room===r.id?'active':'')+(unread(r)?' has-unread':'')} onClick={()=>open(r.id)} onContextMenu={e=>context(e,[
 ['Abrir conversación',()=>open(r.id)],
 ['Ver participantes',()=>{open(r.id);M('Participantes')}],
 [pinnedRoom(r)?'Desfijar conversación':'Fijar conversación',()=>toggleRoomPin(me+':'+r.id)],
 [roomMuted(r)?'Reactivar avisos del chat':'Silenciar chat',()=>toggleMute(me+':'+r.id)],
 ...(managesGroups&&r.name?[['Administrar grupo',()=>{open(r.id);M('Administrar grupo')}]]:[])
 ])}>{badge(r)}<div className="room-description">
 <small className="room-time">{last(r)&&(Date.now()-last(r).time<60000?'Ahora':date(last(r).time)===date(Date.now())?time(last(r).time):date(last(r).time)===date(Date.now()-86400000)?'Ayer':new Date(last(r).time).toLocaleDateString('es',{day:'numeric',month:'short'}))}
 {unread(r)>0&&<em>{unread(r)}</em>}</small>
 <strong className="room-name">{name(r)}{pinnedRoom(r)&&<Pin aria-label="Conversación fijada"/>}{roomMuted(r)&&<BellOff aria-label="Conversación silenciada"/>}</strong>
 <p className={typingText(r)?'typing-preview':''}>{typingText(r)||<>{last(r)?.author&&r.name&&<span>{last(r).author===me?'Vos':user(last(r).author)?.name.split(' ')[0]}: </span>}{last(r)?.file&&<Paperclip/>}{summary(last(r))}</>}</p>
 </div></button>)}
 {filter==='Privados'&&!rooms.some(r=>r.members)&&<center>Sin grupos privados en tu lista.</center>}{managesGroups&&<button className="new" onClick={()=>M('Nuevo chat')}><Plus/> Nuevo grupo</button>}</>}</aside>
 <main><div className="top conversation-top">
 <div className="row conversation-title"><span className="back"><Icon title="Volver" i={<ChevronLeft/>} on={()=>B(false)}/></span>{badge(current)}
 <div className="conversation-name"><h3 title={current.description}>{name(current)}</h3>
 <p>{people.length} integrantes · <span>{people.filter(person=>person.online).length} en línea</span></p></div>
 <div className="row conversation-tools">
 <Icon title="Buscar en la conversación" i={<Search/>} on={()=>{setSearchRoom(room);Q('');document.querySelector('header input')?.focus()}}/>
 <button title="Participantes" onClick={()=>openSide('Miembros')}><Users/><span>{people.length}</span></button>
 <Icon title="Panel de conversación" i={<PanelRight/>} on={()=>wide&&panel?toggle(false):openSide('Información')}/>
 <button className="notes-open-mobile" title="Abrir panel de notas" aria-label="Abrir panel de notas" onClick={()=>{setPersonalPanel('Notas');B(false)}}><NotebookPen/></button>
 {managesGroups&&current.name&&<Icon title="Administrar grupo" i={<Ellipsis/>} on={()=>M('Administrar grupo')}/>}
 </div></div>
 <div className="conversation-tabs">{['Chat','Eventos','Guardados',...(current.name?['Fijados','Herramientas','Comunicados']:[]),...(list.some(m=>m.file)?['Archivos']:[])].map(t=>
 <button key={t} className={tab===t?'under':''} aria-pressed={tab===t} onClick={()=>{stopWriting();setWorkJump(null);T(t)}}>{t}</button>)}</div>
 </div>
 {tab==='Comunicados'&&current.name?<Announcements items={announcements} users={users} now={workspaceTime} readOnly={readOnlyChat}
 manager={managesGroups} act={act} onCreate={()=>M('Publicar comunicado')}/>:
 tab==='Herramientas'&&current.name?<WorkspaceTools key={current.id+':'+(workJump?.id||'')} room={current} viewer={user(me)} users={users}
 items={(d.workspace||[]).filter(item=>item.room===current.id)} act={act} initialKind={workJump?.kind} focusItem={workJump?.id} onMessage={id=>open(room,id)}/>:<>
 {tab==='Chat'&&highlightedAnnouncement&&<button className="announcement-banner" onClick={()=>T('Comunicados')}>
 <Megaphone/><span><small>{highlightedAnnouncement.canRead&&highlightedAnnouncement.readAt===null?'Comunicado pendiente de lectura':'Comunicado oficial'}</small>
 <b>{highlightedAnnouncement.title}</b></span><span className="announcement-open">Ver comunicados</span>
 </button>}
 <article className="conversation-feed" key={room+':'+tab} onScroll={e=>{let el=e.currentTarget;scroll(el.scrollHeight-el.scrollTop-el.clientHeight>60)}} onClick={()=>{show('');setReactionMenu('')}}>
 {filtered.map((m,i)=>{
 const previous=filtered[i-1],mine=m.author===me,ref=list.find(x=>x.id===m.reply)
 const newDay=!previous||date(m.time)!==date(previous.time)
 const firstUnread=tab==='Chat'&&unreadMarker?.room===room&&unreadMarker.id===m.id
 const grouped=tab==='Chat'&&!newDay&&!firstUnread&&previous.author===m.author&&m.time-previous.time<=300000&&!m.event&&!m.file&&!previous.event&&!previous.file
 const metadata=!grouped||m.revisions?.length>0||m.pinnedAt
 return <React.Fragment key={m.id}>{newDay&&<div className="day"><span>{date(m.time)===date(Date.now())?'Hoy · '+new Date(m.time).toLocaleDateString('es-AR',{day:'numeric',month:'long'}):date(m.time)}</span></div>}
 {firstUnread&&<div className="day unread-divider">{unreadMarker.count} {unreadMarker.count===1?'mensaje sin leer':'mensajes sin leer'}</div>}
 <div id={m.id} title={grouped?time(m.time):undefined} className={'message '+(mine?'mine':'')+(grouped?' grouped':'')}>
 {!mine&&(grouped?<span className="avatar-spacer" aria-hidden="true"/>:avatar(user(m.author)))}
 <div className="body">{metadata&&<small>{!mine&&!grouped&&<b>{user(m.author).name}</b>} {time(m.time)}
 {m.revisions?.length>0&&<button className="message-history-link" onClick={()=>showHistory(m)}>Editado · Ver historial</button>}
 {m.pinnedAt&&<button className="message-history-link" title="Ir al mensaje fijado" onClick={()=>open(room,m.id)}><Pin/> Fijado</button>}</small>}
 <div className="bubble" tabIndex={0} onContextMenu={e=>messageContext(e,m)}>{ref&&<button className="quote" onClick={()=>open(room,ref.id)}>{user(ref.author).name} · {summary(ref)}</button>}{messageContent(m,users,me)}{m.event&&card(m)}{m.file&&<a href={m.file.data} download={m.file.name}><Paperclip/> {m.file.name}</a>}
 <button className="more" title="Acciones" onClick={e=>{e.stopPropagation();show(menu===m.id?'':m.id)}}><Ellipsis/></button>
 <div className={'actions '+(menu===m.id?'shown':'')+(reactionMenu===m.id?' reacting':'')} aria-label="Acciones del mensaje" onClick={e=>e.stopPropagation()}>
 {!readOnlyChat&&<Icon title="Reaccionar" i={<SmilePlus/>} on={()=>setReactionMenu(reactionMenu===m.id?'':m.id)}/>}
 {!readOnlyChat&&<Icon title="Responder" i={<Reply/>} on={()=>{A(m);T('Chat');input.current?.focus()}}/>}
 <Icon title={saved.includes(m.id)?'Quitar de guardados':'Guardar mensaje'} i={<Bookmark fill={saved.includes(m.id)?'#635bd6':'none'}/>} on={()=>save(m.id)}/>
 {!readOnlyChat&&mine&&<Icon title="Editar mensaje" i={<SquarePen/>} on={()=>editMessage(m)}/>}
 {!readOnlyChat&&managesGroups&&current.name&&<Icon title={m.pinnedAt?'Desfijar mensaje':'Fijar mensaje'} i={<Pin/>} on={()=>pinMessage(m)}/>}
 <button aria-label="Más opciones del mensaje" title="Más opciones del mensaje" onClick={e=>{messageContext(e,m);show('');setReactionMenu('')}}><Ellipsis/></button>
 {reactionMenu===m.id&&<div className="reaction-picker">{['👍','❤️','😂','😮','👏','👋','🎉'].map(x=><button key={x} onClick={()=>{act('react',x,m.id);setReactionMenu('')}}>{x}</button>)}</div>}
 </div></div>
 {Object.entries(m.reactions).map(([x,a])=>a.length?<button key={x} title={a.map(id=>user(id).name).join(', ')} className={'reaction '+(a.includes(me)?'active':'')} disabled={readOnlyChat} onClick={()=>act('react',x,m.id)}>{x} {a.length}</button>:null)}</div></div></React.Fragment>})}
 {!filtered.length&&<center>{tab==='Fijados'?'Todavía no hay mensajes fijados en este grupo.':tab==='Guardados'?'Usá el marcador de un mensaje para guardarlo acá.':'Todavía no hay '+(tab==='Chat'?'mensajes':tab.toLowerCase())}</center>}<div ref={bottom}/></article>
 {tab==='Chat'&&<div className="conversation-typing" aria-live="polite">{typingText(current)}</div>}
 {readOnlyChat?<div className="composer archive-note">{restrictedChat?'Historial en modo lectura. Los mensajes privados están deshabilitados.':'Grupo archivado · Solo lectura'}</div>:<div className="composer">{away&&<button className="down" onClick={()=>bottom.current.scrollIntoView()}><ArrowDown/>Ir al final</button>}
 {sendNotice?.room===room&&<p className="moderation" role="alert">{sendNotice.text}</p>}
 {blockedDraft&&<p className="moderation" role="alert">{moderation.unavailable?'La moderación no está disponible. Probá enviar de nuevo en unos minutos.':`Mensaje bloqueado por posible ${moderation.categories.join(' o ')}. Revisá el texto y volvé a intentar.`}</p>}
 {moderation?.room===room&&moderation.warning&&<p className="moderation" role="status">Mensaje enviado. Evitá el lenguaje vulgar. <Icon title="Descartar aviso" i={<X/>} on={()=>setModeration(null)}/></p>}
 {reply&&<div className="row context">Respuesta a {user(reply.author).name} · {summary(reply).slice(0,60)}<Icon title="Cancelar respuesta" i={<X/>} on={()=>A()}/></div>}
 {!!suggestions.length&&<div className="command-menu" aria-label="Comandos">{suggestions.map(command=><button key={command[0]} onClick={()=>runCommand(command)}><b>/{command[0]}</b><span>{command[1]}</span></button>)}</div>}
 {!!mentionSuggestions.length&&<div className="command-menu" aria-label="Sugerencias de mención">{mentionSuggestions.map(person=><button key={person.id} onClick={()=>insertMention(person)}>{avatar(person)}{person.name}</button>)}</div>}
 <textarea ref={input} rows={1} placeholder="Escribí un mensaje, @ para mencionar o / para comandos" aria-label="Mensaje" maxLength={5000} value={value}
 onFocus={e=>setCaret(e.currentTarget.selectionStart)} onSelect={e=>setCaret(e.currentTarget.selectionStart)}
 onChange={e=>{updateDraft(e.target.value);setCaret(e.target.selectionStart);dismissMention(false);if(!e.target.value)setMentionIds([])}} onKeyDown={e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!e.repeat)submitDraft()}
 }}/>
 {emojiMenu&&<div className="command-menu composer-emojis" aria-label="Emojis para escribir">
 {['😀','👍','👏','🎉','✅','🙏','👋','🙂','💡','📌','📅','❤️'].map(emoji=><button key={emoji} onClick={()=>{insertDraft(emoji);setEmojiMenu(false)}}>{emoji}</button>)}
 </div>}
 <div className="row composer-toolbar" aria-label="Herramientas de escritura">
 <Icon title="Insertar emoji" i={<Smile/>} on={()=>setEmojiMenu(!emojiMenu)}/>
 <Icon title="Negrita" i={<Bold/>} on={()=>insertDraft('**','**','texto')}/>
 <Icon title="Cursiva" i={<Italic/>} on={()=>insertDraft('*','*','texto')}/>
 <span className="composer-separator" aria-hidden="true"/>
 <button className="choose" title="Plantillas" onClick={openLibrary}><BookOpen/>Plantillas</button>
 <button title="Comandos" aria-label="Comandos" onClick={()=>{if(!value||value==='/')V(value?'':'/');input.current?.focus()}} disabled={!!value&&value!=='/'}>/</button>
 <Icon title="Guardar como plantilla personal" i={<SquarePen/>} on={()=>editor()}/>
 {value&&<Icon title="Descartar" i={<X/>} on={()=>{V('');setMentionIds([])}}/>}
 <span className="composer-spacer"/>
 {canManageCurrent&&<Icon title="Asignar tarea" i={<ClipboardPlus/>} on={()=>showAssignment()}/>}
 <Icon title="Crear evento" i={<CalendarDays/>} on={()=>M('Crear evento')}/>
 <button className="send" title={mentionSuggestions.length?'Insertar mención':suggestions.length?'Ejecutar comando':'Enviar'} disabled={!value.trim()||(!online&&!suggestions.length&&!mentionSuggestions.length)} onClick={submitDraft}><SendHorizontal/></button></div>
 </div>}</>}</main>
 {contextMenu&&<div className="context-layer" onClick={()=>setContextMenu(null)} onContextMenu={e=>{e.preventDefault();setContextMenu(null)}}>
 <div className="context-menu" aria-label="Acciones rápidas" style={{left:contextMenu.x,top:contextMenu.y}} onClick={e=>e.stopPropagation()}>
 {contextMenu.items.map(([label,run],index)=><button key={label} autoFocus={index===0} onClick={()=>{setContextMenu(null);run()}}>{label}</button>)}
 </div></div>}
 {wide&&panel&&<div className="side"><PanelResize side="right" value={panelWidths.right} min={260} max={420} onResize={right=>setPanelWidths(old=>({...old,right}))}/>{panelBody}</div>}
 {panelModal&&<div className="shade" onMouseDown={e=>e.target===e.currentTarget&&M('')}><div className="dialog side-dialog">{panelBody}</div></div>}
 {modal&&!panelModal&&<div className="shade" onMouseDown={e=>e.target===e.currentTarget&&M('')}><div className="dialog"><div className="row"><h2>{modal==='Sistema'?'Información del sistema':modal}</h2><Icon title="Cerrar" i={<X/>} on={()=>M('')}/></div>
 {modal==='Asignar tarea'&&canManageCurrent&&<WorkflowForm kind="task" members={people.filter(person=>person.role)} source={assignmentSource} act={act}
 onSuccess={payload=>{M('');setSendNotice({room,text:'Tarea asignada a '+user(payload.assignee)?.name+'.'} )}}/>}
 {modal==='Publicar comunicado'&&canManageCurrent&&<WorkflowForm kind="announcement" members={people} act={act}
 onSuccess={()=>{M('');T('Comunicados')}}/>}
 {modal==='Sistema'&&<div className="appearance-settings"><p>Chat de TP</p><p className="system-credit">Hecho por Emanuel Aguirre</p>
 <label>Apariencia<select aria-label="Apariencia" value={appearance.theme} onChange={e=>setAppearance(old=>({...old,theme:e.target.value}))}><option value="light">Clara</option><option value="dark">Oscura</option></select></label>
 <label>Densidad<select aria-label="Densidad" value={appearance.density} onChange={e=>setAppearance(old=>({...old,density:e.target.value}))}><option value="normal">Cómoda</option><option value="compact">Compacta</option></select></label>
 <label>Fondo de conversación<select aria-label="Fondo de conversación" value={appearance.background} onChange={e=>setAppearance(old=>({...old,background:e.target.value}))}><option value="flat">Liso</option><option value="pattern">Patrón sutil</option><option value="gradient">Degradado suave</option></select></label>
 </div>}
 {modal==='Ayuda'&&<div className="workspace-help">
 <p>Usá los grupos de trabajo para coordinar con tu equipo. Los mensajes privados están deshabilitados.</p>
 <ul><li>Escribí <b>@</b> para mencionar a un integrante.</li><li>Usá <b>/plantillas</b> para abrir respuestas predefinidas.</li><li>Usá <b>/evento</b> para crear una invitación.</li><li>Revisá <b>Actividad</b> para encontrar menciones y respuestas.</li></ul>
 </div>}
 {modal==='Editar mensaje'&&historyMessage&&<form className="message-edit" onSubmit={submitMessageEdit}>
 <textarea aria-label="Texto del mensaje" autoFocus value={messageDraft} maxLength={5000} rows={6} onChange={e=>setMessageDraft(e.target.value)} required/>
 <p>La versión anterior seguirá visible en el historial.</p>
 {messageError&&<p role="alert" className="moderation">{messageError}</p>}
 <button className="primary" disabled={!messageDraft.trim()||messageSaving||messageDraft===historyMessage.text}>Guardar edición</button>
 </form>}
 {modal==='Historial del mensaje'&&historyMessage&&<div className="message-versions">
 {[...historyMessage.revisions,{text:historyMessage.text,time:historyMessage.editedAt}].map((version,index,versions)=><section key={index}>
 <b>{index===0?'Mensaje original':index===versions.length-1?'Versión actual':'Edición '+index}</b>
 <small>{date(version.time)} · {time(version.time)}</small>
 <p>{version.text?linkedMessage(version.text):'Sin texto'}</p>
 </section>)}
 </div>}
 {modal==='Actividad'&&<div className="activity-list">
 {!activity.length&&!workReminders.length&&<p>Acá aparecen las menciones, respuestas, vencimientos y aprobaciones pendientes.</p>}
 {workReminders.map(item=><button key={item.id} className={readActivity.includes(workKey(item))?'':'activity-new'} onClick={()=>{
   if(!readActivity.includes(workKey(item)))toggleActivity(workKey(item))
   open(item.room)
   if(item.kind==='announcement')T('Comunicados')
   else{setWorkJump({id:item.id,kind:item.kind});T('Herramientas')}
 }}>{item.kind==='announcement'?<Megaphone/>:<CalendarDays/>}<span><b>{reminderKind(item)}</b>
 <small>{name(rooms.find(r=>r.id===item.room))}</small><p>{item.title}</p></span></button>)}
 {activity.map(m=>{
   const wasRead=readActivity.includes(activityKey(m))
   return <button key={m.id} className={wasRead?'':'activity-new'} onClick={()=>{if(!wasRead)toggleActivity(activityKey(m));open(m.room,m.id)}}>
     {avatar(user(m.author))}<span><b>{user(m.author).name} {m.mentions?.includes(me)?'te mencionó':'te respondió'}</b>
     <small>{name(rooms.find(r=>r.id===m.room))} · {time(m.time)}</small><p>{summary(m)}</p></span>
   </button>
 })}
 </div>}
 {['Nueva plantilla','Editar plantilla'].includes(modal)&&<form className="personal" onSubmit={e=>{e.preventDefault();if(draft.trim())act('saveTemplate',draft,editing?.id,{},closeEditor)}}>
 <p>Solo vos podés ver esta plantilla en tu catálogo.</p>
 <textarea aria-label="Texto de plantilla" autoFocus required rows={6} placeholder="Escribí la frase que querés reutilizar" maxLength={5000} value={draft} onChange={e=>write(e.target.value)}/>
 <div className="row">{editing&&<Icon title="Eliminar plantilla" i={<Trash2/>} on={async()=>{if(await ask({title:'Eliminar plantilla',description:'La plantilla se quitará de tu catálogo personal.',action:'Eliminar plantilla',danger:true}))act('removeTemplate',undefined,editing.id,{},()=>{if(favorites.includes(editing.id))star(editing.id);closeEditor()})}}/>}
 <button className="primary end" disabled={!draft.trim()}>Guardar plantilla</button></div></form>}
 {modal==='Calendario'?events.length?events.map(m=><div key={m.id}><button onClick={()=>open(m.room,m.id)}>{name(rooms.find(r=>r.id===m.room))} ↗</button>{card(m)}</div>):'Sin eventos':<>
 {modal==='Administrar grupo'&&managesGroups&&current.name&&<div className="group-settings" key={current.id}>
 <div className="group-overview row">{badge(current)}<div><b>{current.name}</b><p>{current.archived?'Archivado':current.members?'Privado':'Público'} · {people.filter(u=>u.role).length} integrantes</p></div></div>
 <section><h3>Información</h3>
 {!current.archived&&<form onSubmit={e=>{e.preventDefault();act('renameGroup',new FormData(e.currentTarget).get('name'),null,{},()=>M(''))}}>
 <input name="name" aria-label="Nombre del grupo" defaultValue={current.name} maxLength={50} required/>
 <button className="primary">Guardar nombre</button></form>}
 {!current.archived?<form onSubmit={e=>{e.preventDefault();act('describeGroup',new FormData(e.currentTarget).get('description'),null,{},()=>M(''))}}>
 <textarea name="description" aria-label="Descripción del grupo" placeholder="Para qué se usa este grupo" maxLength={240} defaultValue={current.description||''}/>
 <button className="primary">Guardar descripción</button></form>:<p>{current.description||'Sin descripción'}</p>}
 </section>
 <section><h3>Acceso y miembros</h3>
 {current.id==='0'?<p>Este es el grupo principal. Todas las cuentas activadas tienen acceso.</p>:<>
 <p>{current.members?'Solo los integrantes pueden ver el historial.':'Todas las cuentas activadas pueden ver este grupo y su historial.'}</p>
 {!current.archived&&<button onClick={async()=>{
   const makingPublic=!!current.members
   if(await ask(makingPublic?{title:'Hacer público el grupo',description:'Todas las cuentas podrán ver el grupo y su historial.',action:'Hacer público'}:
     {title:'Hacer privado el grupo',description:'Al principio solo vos tendrás acceso. Después podés agregar integrantes.',action:'Hacer privado'}))
     act('groupVisibility',makingPublic?'public':'private')
 }}>{current.members?'Hacer público':'Hacer privado'}</button>}
 </>}
 <div className="group-members">{people.filter(u=>u.role).map(u=><div className="row" key={u.id}>{avatar(u)}<span>{u.name}</span>
 {current.members&&!current.archived&&u.id!==me&&<button className="end" onClick={()=>act('groupMember','remove',null,{to:u.id})}>Quitar acceso</button>}</div>)}</div>
 {current.members&&!current.archived&&<form onSubmit={async e=>{
   e.preventDefault()
   const to=new FormData(e.currentTarget).get('person')
   if(to&&await ask({title:'Agregar integrante',description:'Esta persona tendrá acceso al grupo y a su historial.',action:'Agregar integrante'}))act('groupMember','add',null,{to})
 }}><select name="person" aria-label="Agregar integrante" required defaultValue=""><option value="" disabled>Elegí una cuenta</option>
 {users.filter(u=>u.role&&!current.members.includes(u.id)).map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select>
 <button className="primary">Agregar al grupo</button></form>}
 </section>
 <section><h3>Estado del grupo</h3>
 {current.id==='0'?<p>El grupo principal permanece activo para todos los usuarios.</p>:<button className="archive-action" onClick={async()=>{
   if(current.archived||await ask({title:'Archivar grupo',description:'Su historial quedará disponible en modo lectura. Podés restaurarlo más adelante.',action:'Archivar grupo',danger:true})){
     act(current.archived?'restoreGroup':'archiveGroup',undefined,null,{},()=>{L(current.archived?'Todos':'Archivados');M('')})
   }
 }}>{current.archived?'Restaurar grupo':'Archivar grupo'}</button>}
 </section></div>}
 {modal==='Mi perfil'&&<div className="profile-card">
 <div className="profile-summary row">{avatar(user(me))}<div><strong>{user(me).name}</strong><p>{d.profile?.email}</p></div></div>
 <div className="profile-meta"><span className="account-badge">{user(me).role}</span><span className="profile-status">
 <PresenceSymbol state={online?myPresence:'offline'}/>{online?presenceLabels[myPresence]:'Reconectando…'}</span></div>
 <div className="profile-preferences">
 <label>Estado<select aria-label="Estado de presencia" value={myPresence} onChange={e=>act('presence',e.target.value)}>
 {Object.entries(presenceLabels).filter(([value])=>value!=='offline').map(([value,label])=><option key={value} value={value}>{label}</option>)}
 </select></label>
 <label className="sound-preference"><input type="checkbox" checked={!mutedSound.includes(me)} onChange={()=>toggleSound(me)}/> Sonido de mensajes</label>
 <label>Tono de aviso<select aria-label="Tono de aviso" value={selectedTone} onChange={e=>{
   const next={...soundChoices,[me]:e.target.value}
   setSoundChoices(next)
   localStorage.messageTones=JSON.stringify(next)
 }}>{Object.entries(messageTones).map(([value,sound])=><option key={value} value={value}>{sound.label}</option>)}</select></label>
 <div className="row sound-controls">
 <button onClick={()=>enableAudio().then(()=>playMessageTone(audioRef.current,selectedTone)).catch(()=>setAudioStatus('waiting'))}>Probar sonido</button>
 <small role="status">{mutedSound.includes(me)?'Avisos desactivados':myPresence==='dnd'?'Avisos silenciados por No molestar':
 audioStatus==='ready'?'Audio habilitado':audioStatus==='unsupported'?'Audio no disponible en este navegador':'Hacé clic en Probar sonido para habilitar el audio'}</small>
 </div>
 </div>
 <div className="profile-actions">
 {admin&&<button onClick={()=>navigate(accountsPath)}><Users/><span><b>Administrar cuentas</b><small>Usuarios, invitaciones y permisos</small></span></button>}
 <button onClick={()=>{if(socket.connected)socket.timeout(2000).emit('logout',()=>endSession());else endSession()}}><LogOut/><span>Cerrar sesión</span></button>
 </div></div>}
 {(modal==='Crear evento'||(modal==='Nuevo chat'&&managesGroups))&&<form onSubmit={e=>{e.preventDefault();let f=new FormData(e.target),t=f.get('title');if(!t)return;if(modal==='Crear evento')send({template:t,start:new Date(f.get('start')).getTime(),minutes:+f.get('minutes')});else act('room',t,null,{visibility:f.get('visibility')},id=>{L('Todos');open(id)})}}>
 {modal==='Nuevo chat'?<input required name="title" aria-label="Nombre del grupo" placeholder="Nombre del grupo" maxLength={50}/>:<select required name="title" aria-label="Plantilla" defaultValue=""><option value="" disabled>Elegir tipo de evento</option>{eventsList.map(g=><option key={g}>{g}</option>)}</select>}
 {modal==='Nuevo chat'&&<><select name="visibility" aria-label="Visibilidad del grupo" defaultValue="private">
 <option value="private">Privado · Solo integrantes</option><option value="public">Público · Todas las cuentas</option>
 </select><p>En un grupo privado, después podés agregar integrantes desde Administrar grupo.</p></>}
 {modal==='Crear evento'&&<><input required type="datetime-local" name="start"/><select name="minutes" defaultValue="30">{[15,30,45,60,90,120].map(n=><option key={n} value={n}>{n} minutos</option>)}</select></>}
 <button className="primary">{modal==='Nuevo chat'?'Crear grupo':modal==='Mi perfil'?'Guardar':'Enviar invitación'}</button></form>}
 {['Personas','Participantes'].includes(modal)&&<><h4>{modal==='Personas'?'Directorio interno':'Integrantes'}</h4>{(modal==='Participantes'?people:users).map(u=><div className="person row" key={u.id}>{avatar(u)}{u.name}<small>{u.demo?'Ejemplo':u.id===me?'Vos':u.online?(presenceLabels[u.presence]||'Disponible'):'Desconectado'}</small></div>)}</>}</>}</div></div>}
 </div>}
createRoot(document.querySelector('#root')).render(
 import.meta.env.MODE==='public-demo'?<PublicDemo/>:<ConfirmProvider><App/></ConfirmProvider>
)
import './layout.css'
import './chat-polish.css'



















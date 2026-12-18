import {categories,templates,eventsList,groups} from './templates.mjs'
import {classifyToxicity} from './toxicity.mjs'
import {openAudit} from './moderation-audit.mjs'
import {installAccounts} from './accounts.mjs'
import {applyWorkspace,workspaceFor} from './workspace-tools.mjs'
import {removeSeedData} from './seed-cleanup.mjs'
import express from 'express'
import {createServer} from 'node:http'
import {Server} from 'socket.io'
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {randomUUID as uid} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const allowedOrigins=new Set((process.env.CHAT_ALLOWED_ORIGINS||'').split(',').map(origin=>origin.trim()).filter(Boolean))
function allowsOrigin(origin,req){
 if(!origin||allowedOrigins.has(origin))return true
 try{
   const parsed=new URL(origin)
   return ['http:','https:'].includes(parsed.protocol)&&parsed.host===req.headers.host
 }catch{return false}
}
const app=express(), http=createServer(app)
const io=new Server(http,{maxHttpBufferSize:3000000,
 cors:{origin:(origin,callback)=>callback(null,allowedOrigins.has(origin))},
 allowRequest:(req,callback)=>callback(null,allowsOrigin(req.headers.origin,req))
})
app.use('/api',(req,res,next)=>{
 const origin=req.headers.origin
 if(origin)res.vary('Origin')
 if(!allowsOrigin(origin,req))return res.status(403).json({error:'Este sitio no está habilitado para usar el servicio de cuentas.'})
 if(allowedOrigins.has(origin)){
   res.set('Access-Control-Allow-Origin',origin)
   res.set('Access-Control-Allow-Methods','POST, OPTIONS')
   res.set('Access-Control-Allow-Headers','Content-Type')
 }
 if(req.method==='OPTIONS')return res.sendStatus(204)
 next()
})
app.use(express.static('dist'))
app.get('/admin/cuentas',(_req,res)=>res.sendFile(fileURLToPath(new URL('./dist/index.html',import.meta.url))))
app.use(express.json({limit:'8kb'}))
const file=process.env.CHAT_FILE||'chat.json'
const audit=openAudit(process.env.MODERATION_LOG||file+'.moderation.json')
const db=existsSync(file)?JSON.parse(readFileSync(file)): {
 users:[],
 rooms:[{id:'0',name:'Equipo General'}],
 messages:[]}
if(removeSeedData(db))persist()
const {rooms,users,messages}=db
db.personal??={}
db.workspace??=[]
db.personalNotes??={}
db.personalTasks??={}
const can=(r,id)=>r&&(!r.members||r.members.includes(id))
const typingBySocket=new Map()
function broadcastTyping(roomId){
 const room=rooms.find(item=>item.id===roomId)
 const writers=room?.archived?[]:[...new Set([...typingBySocket.values()]
   .filter(entry=>entry.room===roomId&&can(room,entry.user)).map(entry=>entry.user))]
 for(const peer of io.sockets.sockets.values()){
   if(can(room,peer.data.id))peer.emit('typing',{room:roomId,writers})
 }
}
function stopTyping(socket){
 const entry=typingBySocket.get(socket.id)
 if(!entry)return
 clearTimeout(entry.timeout)
 typingBySocket.delete(socket.id)
 broadcastTyping(entry.room)
}
function persist(){writeFileSync(file+'.tmp',JSON.stringify(db));renameSync(file+'.tmp',file)}
const accounts=installAccounts(app,users,persist)
io.use((socket,next)=>{
 const user=accounts.session(socket.handshake.auth.token)
 if(!user)return next(new Error('auth_required'))
 socket.data.id=user.id
 next()
})
function sync(save=true){
 if(save)persist()
 const sockets=[...io.sockets.sockets.values()]
 const connected=new Set(sockets.map(socket=>socket.data.id))
 for(const s of sockets){
 const me=s.data.id, visible=rooms.filter(r=>can(r,me))
 const self=users.find(u=>u.id===me)
 s.emit('data',{me,profile:{email:self?.email,presence:self?.presence||'available'},personal:db.personal[me]||[],rooms:visible,
 users:users.map(({id,name,demo,role,presence})=>{
   const online=connected.has(id)&&presence!=='invisible'
   return {id,name,demo,role,online,presence:online?(presence||'available'):'offline'}
 }),messages:messages.filter(m=>visible.some(r=>r.id===m.room)),workspace:workspaceFor(db.workspace,visible,me,['administrador','supervisor'].includes(self?.role)),
 personalNotes:db.personalNotes[me]||[],personalTasks:db.personalTasks[me]||[]})
 }
}
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):''
const sendLimits=new Map()
function workspaceOverview(){
 const today=new Date()
 today.setHours(0,0,0,0)
 const days=Array.from({length:7},(_,index)=>{
   const date=new Date(today)
   date.setDate(today.getDate()+index-6)
   return {date:date.getTime(),count:0}
 })
 const profiles=new Set(users.filter(user=>user.email).map(user=>user.id))
 const activeToday=new Set()
 for(const message of messages){
   if(!profiles.has(message.author)||message.time<days[0].date)continue
   const day=days.findLast(item=>item.date<=message.time)
   day.count++
   if(day===days.at(-1))activeToday.add(message.author)
 }
 return {accounts:profiles.size,activeToday:activeToday.size,today:days.at(-1).count,
   activeGroups:rooms.filter(room=>room.name&&!room.archived).length,days}
}
function checkSendLimit(id,room,key){
 const now=Date.now()
 const recent=(sendLimits.get(id)||[]).filter(item=>now-item.time<60000)
 const burst=recent.filter(item=>now-item.time<15000)
 const wait=recent.length>=36?recent[0].time+60000-now:burst.length>=12?burst[0].time+15000-now:0
 if(wait>0)return {error:'send_rate',retryAfter:Math.ceil(wait/1000)}
 const duplicate=key&&recent.find(item=>item.room===room&&item.key===key&&now-item.time<20000)
 if(duplicate)return {error:'send_repeat',retryAfter:Math.ceil((duplicate.time+20000-now)/1000)}
 const attempt={time:now,room}
 recent.push(attempt)
 sendLimits.set(id,recent)
 return {commit(){attempt.key=key}}
}
function mentionsName(text,name){
 const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
 return new RegExp(`(?:^|[^\\p{L}\\p{N}@])@${escaped}(?![\\p{L}\\p{N}_])`,'u').test(text)
}
io.on('connection',s=>{
 const token=s.handshake.auth.token
 const u=accounts.session(token)
 const id=u.id
 sync()
 const expiry=setTimeout(()=>s.disconnect(true),12*60*60*1000)
 s.on('disconnect',()=>clearTimeout(expiry))
 s.on('disconnect',()=>stopTyping(s))
 s.on('typing',roomId=>{
   if(roomId===null)return stopTyping(s)
   const room=rooms.find(item=>item.id===roomId)
   if(!accounts.session(token)||!room?.name||room.archived||!can(room,id)||u.presence==='invisible')return
   const previous=typingBySocket.get(s.id)
   if(previous?.room===roomId){
     previous.timeout.refresh()
     return
   }
   if(Date.now()-(s.data.lastTypingStart||0)<350)return
   s.data.lastTypingStart=Date.now()
   stopTyping(s)
   typingBySocket.set(s.id,{room:roomId,user:id,timeout:setTimeout(()=>stopTyping(s),4500)})
   broadcastTyping(roomId)
 })
 s.on('logout',done=>{
   accounts.revoke(token)
   if(typeof done==='function')done(true)
   for(const peer of io.sockets.sockets.values())if(peer.handshake.auth.token===token)peer.disconnect(true)
 })
 s.on('disconnect',()=>sync(false))
 s.on('action',(p,done)=>{
 if(!p||typeof done!=='function')return
 if(!accounts.session(token)){done(false);return s.disconnect(true)}
 const admin=u.role==='administrador'
 const managesGroups=admin||u.role==='supervisor'
 const text=clean(p.text,5000),r=rooms.find(x=>x.id===p.room)
 let result=true
 let newMessage
 if(p.type==='personalTask'){
   const tasks=db.personalTasks[id]??=[]
   const index=tasks.findIndex(task=>task.id===p.id)
   if(p.id!=null&&(index<0||tasks[index].revision!==p.revision)){
     return done({taskError:'La tarea cambió o ya no está disponible.'})
   }
   const task=tasks[index]
   if(p.op==='save'){
     if(typeof p.title!=='string'||!p.title.trim()||p.title.length>120||
        typeof p.details!=='string'||p.details.length>2000||
        (p.priority!==undefined&&!['urgent','mild','not_urgent'].includes(p.priority))||
        (p.due!==null&&(!Number.isSafeInteger(p.due)||p.due<0||p.due>8640000000000000))){
       return done({taskError:'Revisá el título, el detalle, la prioridad y el vencimiento.'})
     }
     const values={title:p.title.trim(),details:p.details,due:p.due,priority:p.priority??task?.priority??'not_urgent'}
     if(task)Object.assign(task,values,{revision:task.revision+1})
     else{
       if(tasks.length>=200)return done({taskError:'Alcanzaste el límite de 200 tareas personales.'})
       tasks.unshift({id:uid(),...values,done:false,time:Date.now(),revision:0})
     }
   }else if(p.op==='toggle'&&task){
     task.done=!task.done
     task.revision++
   }else if(p.op==='remove'&&task)tasks.splice(index,1)
   else return done(false)
   sync()
   return done(true)
 }
 if(p.type==='personalNote'){
   const notes=db.personalNotes[id]??=[]
   const index=notes.findIndex(note=>note.id===p.id)
   if(p.op==='remove'){
     if(index<0||notes[index].revision!==p.revision)return done({noteError:'La nota cambió o ya no está disponible.'})
     notes.splice(index,1)
   }else if(p.op==='save'){
     if(typeof p.title!=='string'||p.title.length>120||!p.title.trim()||
       typeof p.body!=='string'||p.body.length>10000)return done({noteError:'Revisá el título y el contenido.'})
     if(p.id==null){
       if(notes.length>=200)return done({noteError:'Alcanzaste el límite de 200 notas personales.'})
       notes.unshift({id:uid(),title:p.title.trim(),body:p.body,revision:0,updatedAt:Date.now()})
     }else{
       if(index<0||notes[index].revision!==p.revision)return done({noteError:'La nota cambió. Volvé a abrirla antes de guardar.'})
       Object.assign(notes[index],{title:p.title.trim(),body:p.body,revision:p.revision+1,updatedAt:Date.now()})
     }
   }else return done(false)
   sync()
   return done(true)
 }
 if(p.type==='workspace'){
   if(!can(r,id)||!r.name||r.archived)return done({workspaceError:'Este grupo está en modo lectura o ya no tenés acceso.'})
   if(p.op==='create'){
     if(p.kind==='task'&&p.sourceMessage!=null&&!messages.some(message=>message.id===p.sourceMessage&&message.room===r.id)){
       return done({workspaceError:'El mensaje de origen ya no está disponible en este grupo.'})
     }
     const limit=checkSendLimit('workspace:'+id,r.id,null)
     if(limit.error)return done({workspaceError:'Esperá '+limit.retryAfter+' s antes de crear otro elemento.'})
   }
   const updated=applyWorkspace(db.workspace,r,u,users,p,value=>classifyToxicity(value).blocked)
   if(updated===true)sync()
   return done(updated)
 }
 if(p.type==='presence'){
   if(!['available','busy','dnd','away','invisible'].includes(p.text))return done(false)
   u.presence=p.text
   if(u.presence==='invisible')for(const peer of io.sockets.sockets.values())if(peer.data.id===id)stopTyping(peer)
   sync()
   return done(true)
 }
 if(p.type==='invite')return done(admin&&accounts.invite(text))
 if(p.type==='listAccounts')return done(admin&&accounts.list())
 if(p.type==='workspaceOverview')return done(admin&&workspaceOverview())
 if(p.type==='updateAccount'){
   if(!admin)return done(false)
   const updated=accounts.update(p.to,p)
   if(updated.accountError)return done(updated)
   if(updated.passwordChanged)accounts.revokeUser(p.to)
   done({accounts:accounts.list()})
   if(updated.passwordChanged){
     for(const peer of io.sockets.sockets.values())if(peer.data.id===p.to)peer.disconnect(true)
   }
   sync(false)
   return
 }
 if(p.type==='role'){
   const target=users.find(x=>x.id===p.to&&x.email)
   if(!admin||!target||target===u||!accounts.roles.includes(text))return done(false)
   target.role=text
 }
 else if(p.type==='saveTemplate'||p.type==='removeTemplate'){
   const own=db.personal[id]??=[]
   const index=own.findIndex(t=>t.id===p.id)
   if(p.type==='removeTemplate'){
     if(index<0)return done(false)
     own.splice(index,1)
   }else{
     if(!text||p.text.length>5000)return done(false)
     if(p.id==null)own.unshift({id:uid(),text,category:'Personales'})
     else if(index>=0)own[index].text=text
     else return done(false)
   }
 }
 else if(p.type==='room'&&managesGroups){
   if(p.visibility!==undefined&&!['private','public'].includes(p.visibility))return done(false)
   if(!text||text.length>50||rooms.some(x=>x.name?.toLowerCase()===text.toLowerCase())||classifyToxicity(text).blocked)return done(false)
   result=uid()
   rooms.push({id:result,name:text,...(p.visibility==='public'?{}:{members:[id]})})
 }
 else if(['renameGroup','describeGroup','groupVisibility','groupMember','archiveGroup','restoreGroup'].includes(p.type)){
   if(!managesGroups||!can(r,id)||!r.name)return done(false)
   if(p.type==='renameGroup'){
     if(!text||text.length>50||r.archived||rooms.some(x=>x!==r&&x.name?.toLowerCase()===text.toLowerCase()))return done(false)
     if(classifyToxicity(text).blocked)return done(false)
     r.name=text
   }else if(p.type==='describeGroup'){
     if(r.archived||typeof p.text!=='string'||p.text.length>240||classifyToxicity(text).blocked)return done(false)
     r.description=text
   }else if(p.type==='groupVisibility'){
     if(r.archived||r.id==='0'||!['public','private'].includes(text))return done(false)
     if(text==='private')r.members??=[id]
     else delete r.members
   }else if(p.type==='groupMember'){
     if(r.archived||!r.members||p.to===id||!users.some(x=>x.id===p.to&&x.email))return done(false)
     if(text==='add')r.members=[...new Set([...r.members,p.to])]
     else if(text==='remove')r.members=r.members.filter(member=>member!==p.to)
     else return done(false)
   }else{
     if(r.id==='0')return done(false)
     r.archived=p.type==='archiveGroup'
   }
 }
 else if(p.type==='dm')return done({error:'direct_disabled'})
 else if(can(r,id)){
 if(r.archived)return done(false)
 if(!r.name)return done({error:'direct_disabled'})
 const m=messages.find(x=>x.room===r.id&&x.id===p.id)
 if(p.type==='send'||p.type==='edit'){
 const editing=p.type==='edit'
 if(editing&&(!m||m.author!==id||!text||p.revision!==(m.revisions?.length||0)))return done(false)
 const template=templates.find(t=>t.id===p.template)
 const fields=editing?['type','room','id','text','revision']:['type','room','id','template','start','minutes','text','mentions']
 if(Object.keys(p).some(k=>!fields.includes(k))||(p.id!=null&&!m))return done(false)
 if(p.mentions!==undefined&&(!Array.isArray(p.mentions)||p.mentions.length>30))return done(false)
 if('text' in p&&(!text||p.text.length>5000||'template' in p))return done(false)
 let event
 if(eventsList.includes(p.template)){
   if(!Number.isSafeInteger(p.start)||Math.abs(p.start)>8640000000000000||![15,30,45,60,90,120].includes(p.minutes))return done(false)
   event={title:p.template,start:p.start,minutes:p.minutes}
 }else if((!template&&!text)||'start' in p||'minutes' in p)return done(false)
 const content=text?p.text:(template?.text||'Les comparto la invitación.')
 const duplicateKey=editing?null:event?JSON.stringify(event):content.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ')
 const limit=checkSendLimit(id,r.id,duplicateKey)
 if(limit.error)return done(limit)
 if(!event){
   let moderation
   try{
     moderation=classifyToxicity(content)
     audit(id,moderation)
   }catch(error){
     console.error('moderation.error',error.code||error.name)
     return done({error:'moderation_unavailable'})
   }
   if(moderation.blocked)return done({error:'toxicity',categories:moderation.categories})
   if(moderation.action==='warn')result={warning:true}
 }
 if(editing){
   if(m.text===content)return done(true)
   const revisions=m.revisions??=[]
   revisions.push({text:m.text||'',time:m.editedAt||m.time})
   m.text=content
   m.editedAt=Date.now()
   m.mentions=(m.mentions||[]).filter(personId=>{
     const person=users.find(user=>user.id===personId)
     return person&&mentionsName(content,person.name)
   })
 }else{
 const mentions=text?users.filter(person=>person.email&&person.id!==id&&can(r,person.id)&&
   p.mentions?.includes(person.id)&&mentionsName(content,person.name)).map(person=>person.id):[]
 newMessage={room:r.id,id:uid(),author:id,time:Date.now(),template:p.template,text:content,mentions,reply:m?.id,reactions:{},event,votes:{}}
 messages.push(newMessage)
 }
 limit.commit()
 }else if(m&&r.name&&managesGroups&&(p.type==='pinMessage'||p.type==='unpinMessage')){
   if(p.type==='pinMessage')m.pinnedAt??=Date.now()
   else delete m.pinnedAt
 }else if(m&&p.type==='react'&&['👍','❤️','😂','😮','👏','👋','🎉'].includes(text)){
 let a=m.reactions[text]??=[]
 if(a.includes(id))a.splice(a.indexOf(id),1);else a.push(id)
 }else if(m?.event&&p.type==='vote'&&['Sí','No','Quizás'].includes(text))m.votes[id]=text
 else return done(false)
 }else return done(false)
 sync()
 if(newMessage){
   stopTyping(s)
   s.data.lastTypingStart=0
   const replyAuthor=newMessage.reply&&messages.find(message=>message.id===newMessage.reply)?.author
   for(const peer of io.sockets.sockets.values()){
     const recipient=accounts.session(peer.handshake.auth.token)
     if(!recipient||recipient.id===id||recipient.presence==='dnd'||!can(r,recipient.id))continue
     peer.emit('message:new',{room:r.id,direct:newMessage.mentions.includes(recipient.id)||replyAuthor===recipient.id})
   }
 }
 done(result)
 })
})
http.listen(process.env.PORT||3100,process.env.CHAT_HOST||'127.0.0.1')
http.on('listening',()=>console.log('ready'))

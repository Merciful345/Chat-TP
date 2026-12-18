import React,{useState} from 'react'
import {MessageCircle,SendHorizontal,Users} from 'lucide-react'

export default function PublicDemo(){
 const [draft,setDraft]=useState(''),[messages,setMessages]=useState([])
 function send(event){
   event?.preventDefault()
   if(!draft.trim())return
   setMessages(previous=>[...previous,{id:crypto.randomUUID(),text:draft,time:Date.now()}])
   setDraft('')
 }
 return <div className="app mobile public-demo">
   <header><img className="header-logo" src="/tp-logo.svg" alt="TP"/><span>Demo del chat</span></header>
   <nav aria-label="Navegación de la demo"><button className="selected" aria-current="page"><MessageCircle/>Chat</button></nav>
   <aside className="conversation-sidebar">
     <h2>Conversaciones</h2>
     <div className="room active"><span className="badge"><Users/></span><strong>Equipo General</strong></div>
   </aside>
   <main>
     <div className="top conversation-top"><div className="row conversation-title">
       <span className="badge"><Users/></span><div className="conversation-name"><h3>Equipo General</h3><p>Demostración pública</p></div>
     </div></div>
     <p className="public-demo-notice">Podés probar la escritura. Los mensajes solo se muestran en esta pestaña y se borran al recargar.</p>
     <article className="conversation-feed" aria-label="Mensajes de la demo">
       {messages.length===0&&<center>Escribí un mensaje para probar el chat.</center>}
       {messages.map(message=><div key={message.id} className="message mine">
         <div className="body"><small>{new Date(message.time).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})}</small>
           <div className="bubble">{message.text}</div>
         </div>
       </div>)}
     </article>
     <form className="composer" onSubmit={send}>
       <textarea aria-label="Mensaje" placeholder="Escribí un mensaje…" value={draft} maxLength={5000}
         onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing)send(e)}}/>
       <div className="row composer-toolbar"><span className="composer-spacer"/>
         <button className="send" aria-label="Enviar" disabled={!draft.trim()}><SendHorizontal/></button>
       </div>
     </form>
   </main>
 </div>
}

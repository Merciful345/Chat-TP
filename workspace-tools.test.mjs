import test from 'node:test'
import assert from 'node:assert/strict'
import {applyWorkspace,workspaceFor} from './workspace-tools.mjs'
const admin={id:'admin',role:'administrador',email:'admin@example.test'}
const agent={id:'agent',role:'agente',email:'agent@example.test'}
const users=[admin,agent]
const room={id:'group',name:'Equipo',members:users.map(user=>user.id)}
function run(items,user,payload){return applyWorkspace(items,room,user,users,payload,text=>text==='bloqueado')}
function create(items,user,options){
  assert.equal(run(items,user,{op:'create',title:'Tema',...options}),true)
  return items.at(-1)
}

test('la encuesta anónima solo expone el total y el voto propio',()=>{
  const items=[]
  const {id}=create(items,admin,{kind:'poll',options:['Opción A','Opción B'],anonymous:true})
  assert.equal(run(items,agent,{op:'vote',id,option:1}),true)
  const [visible]=workspaceFor(items,[room],admin.id)
  assert.deepEqual(visible.counts,[0,1])
  assert.equal(visible.myVote,null)
  assert.equal('votes' in visible,false)
  assert.equal('voters' in visible,false)
  assert.equal(workspaceFor(items,[room],agent.id)[0].myVote,1)
  assert.deepEqual(workspaceFor(items,[],admin.id),[])
})

test('el cuestionario oculta la respuesta hasta que se contesta y evita intentos múltiples',()=>{
  const items=[]
  const {id}=create(items,admin,{kind:'quiz',options:['Uno','Dos'],correct:1,anonymous:true})
  assert.equal('correct' in workspaceFor(items,[room],agent.id)[0],false)
  assert.equal(run(items,agent,{op:'vote',id,option:0}),true)
  assert.equal(workspaceFor(items,[room],agent.id)[0].correct,1)
  assert.ok(run(items,agent,{op:'vote',id,option:1}).workspaceError)
})

test('las tareas validan integrantes y permiten completar subtareas al responsable',()=>{
  const items=[]
  assert.ok(run(items,admin,{op:'create',kind:'task',title:'Preparar informe',assignee:'externo',due:null,subtasks:[]}).workspaceError)
  const task=create(items,admin,{kind:'task',assignee:agent.id,due:Date.now()+3600000,subtasks:['Revisar datos']})
  assert.equal(run(items,agent,{op:'toggleSubtask',id:task.id,subtask:task.subtasks[0].id}),true)
  assert.equal(task.subtasks[0].done,true)
  assert.ok(run(items,agent,{op:'assign',id:task.id,assignee:admin.id}).workspaceError)
})

test('la edición simultánea y la moderación protegen las notas compartidas',()=>{
  const items=[]
  const note=create(items,admin,{kind:'note',body:'Primera versión'})
  assert.ok(run(items,agent,{op:'updateNote',id:note.id,revision:0,body:'bloqueado'}).workspaceError)
  assert.equal(run(items,agent,{op:'updateNote',id:note.id,revision:0,body:'Segunda versión'}),true)
  assert.ok(run(items,admin,{op:'updateNote',id:note.id,revision:0,body:'Versión anterior'}).workspaceError)
  assert.equal(note.body,'Segunda versión')
})

test('solo el responsable asignado puede resolver una aprobación',()=>{
  const items=[]
  const approval=create(items,agent,{kind:'approval',body:'Solicitud de revisión',approver:admin.id})
  assert.ok(run(items,agent,{op:'decide',id:approval.id,decision:'approved'}).workspaceError)
  assert.equal(run(items,admin,{op:'decide',id:approval.id,decision:'approved'}),true)
  assert.equal(approval.status,'approved')
  assert.ok(approval.decidedAt)
})

test('solo supervisores y administradores publican y consultan confirmaciones ajenas',()=>{
  const items=[]
  const payload={kind:'announcement',body:'Nuevo procedimiento',expires:Date.now()+60000}
  assert.ok(run(items,agent,{op:'create',title:'Comunicado',...payload}).workspaceError)
  const announcement=create(items,admin,payload)
  assert.equal(run(items,agent,{op:'acknowledge',id:announcement.id}),true)
  const [recipient]=workspaceFor(items,[room],agent.id)
  assert.ok(recipient.readAt)
  assert.equal('readers' in recipient,false)
  const [review]=workspaceFor(items,[room],admin.id,true)
  assert.deepEqual(review.readers,[{id:agent.id,readAt:recipient.readAt}])
  assert.equal('receipts' in review,false)
  const expired=create(items,admin,payload)
  expired.expires=Date.now()-1
  assert.ok(run(items,agent,{op:'acknowledge',id:expired.id}).workspaceError)
})

test('un agente solo puede asignarse tareas a sí mismo',()=>{
  const items=[]
  const payload={kind:'task',op:'create',title:'Revisar caso',assignee:admin.id,due:null,subtasks:[]}
  assert.ok(run(items,agent,payload).workspaceError)
  const task=create(items,admin,{kind:'task',assignee:agent.id,due:null,subtasks:[],priority:'urgent'})
  assert.equal(task.assignedBy,admin.id)
  assert.equal(task.priority,'urgent')
  assert.equal(run(items,agent,{op:'toggleTask',id:task.id}),true)
  assert.equal(task.done,true)
})

const seededRooms=new Map([
 ['1','Operaciones'],['2','Capacitación'],['3','Soporte IT'],['4','Cafetería']
])

export function removeSeedData(db){
 const demoIds=new Set(db.users.filter(user=>user.demo===true&&!user.email).map(user=>user.id))
 if(!demoIds.size)return false
 const seedMessages=new Set(db.messages.filter(message=>demoIds.has(message.author)).map(message=>message.id))
 const withoutDemo=ids=>ids.filter(id=>!demoIds.has(id))
 function clearDemoEntries(object){
   if(object)for(const id of demoIds)delete object[id]
 }

 db.users=db.users.filter(user=>!demoIds.has(user.id))
 db.messages=db.messages.filter(message=>!seedMessages.has(message.id))
 for(const message of db.messages){
   if(seedMessages.has(message.reply))delete message.reply
   if(message.mentions)message.mentions=withoutDemo(message.mentions)
   clearDemoEntries(message.votes)
   for(const [emoji,ids] of Object.entries(message.reactions||{})){
     const remaining=withoutDemo(ids)
     if(remaining.length)message.reactions[emoji]=remaining
     else delete message.reactions[emoji]
   }
 }

 for(const field of ['personal','personalNotes','personalTasks'])clearDemoEntries(db[field])
 for(const item of db.workspace||[]){
   clearDemoEntries(item.votes)
   clearDemoEntries(item.receipts)
   if(item.audience)item.audience=withoutDemo(item.audience)
   if(seedMessages.has(item.sourceMessage))item.sourceMessage=null
 }
 const roomsInUse=new Set([...db.messages,...(db.workspace||[])].map(item=>item.room))
 db.rooms=db.rooms.filter(room=>seededRooms.get(room.id)!==room.name||
   roomsInUse.has(room.id)||room.members||room.description||room.archived)
 return true
}

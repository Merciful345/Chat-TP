import {randomBytes, scryptSync, timingSafeEqual} from 'node:crypto'

const normalizeEmail=value=>typeof value==='string'?value.trim().toLowerCase():''
const validEmail=email=>email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const validPassword=value=>typeof value==='string'&&value.length>=10&&value.length<=128
const validName=value=>typeof value==='string'&&value.trim().length>0&&value.trim().length<=36

export function installAccounts(app, users, persist) {
  const sessions=new Map()
  const invitations=new Map()
  const attempts=new Map()
  const roles=['agente','supervisor','administrador']
  const secret=()=>randomBytes(24).toString('hex')
  let bootstrap=users.some(u=>u.role==='administrador')?null:(process.env.CHAT_SETUP_CODE||secret())
  if(bootstrap&&!process.env.CHAT_SETUP_CODE)console.log('Código inicial de administrador: '+bootstrap)
  const lifetime=12*60*60*1000
  function session(token){
    const entry=sessions.get(token)
    if(entry?.expires>Date.now())return entry.user
    sessions.delete(token)
  }
  function issue(user){
    for(const key of sessions.keys())session(key)
    const token=secret()
    sessions.set(token,{user,expires:Date.now()+lifetime})
    return token
  }
  function auth(req,res,next){
    const now=Date.now()
    for(const [key,value] of attempts)if(value.until<=now)attempts.delete(key)
    const key=req.ip
    const record=attempts.get(key)||{count:0,until:now+60000}
    if(++record.count>30)return res.status(429).json({error:'Esperá un minuto antes de volver a probar.'})
    attempts.set(key,record)
    next()
  }
  app.post('/api/cuenta',auth,(req,res)=>{
    const {email,password,name,code,legacy}=req.body||{}
    const address=normalizeEmail(email)
    if(!validEmail(address)||!validPassword(password)){
      return res.status(400).json({error:'Ingresá un correo válido y una contraseña de 10 a 128 caracteres.'})
    }
    let user=users.find(u=>u.email===address)
    if(code){
      const invite=invitations.get(code)
      const role=bootstrap&&code===bootstrap?'administrador':invite?.expires>Date.now()?invite.role:null
      if(!role||user||!validName(name)){
        return res.status(400).json({error:'Revisá el código, el correo y el nombre.'})
      }
      user=typeof legacy==='string'&&users.find(u=>!u.email&&!u.demo&&u.token===legacy)
      if(!user){user={id:crypto.randomUUID()};users.push(user)}
      const salt=secret()
      Object.assign(user,{name:name.trim(),email:address,role,salt,passwordHash:scryptSync(password,salt,64).toString('hex'),
        joinedAt:Date.now(),joinMethod:invite?'invitation':'setup',...(invite?{usedInviteCode:code}:{})})
      delete user.token
      persist()
      if(code===bootstrap)bootstrap=null
      invitations.delete(code)
    }else{
      const candidate=scryptSync(password,user?.salt||'invalid-account',64)
      if(!user||!timingSafeEqual(candidate,Buffer.from(user.passwordHash,'hex'))){
        return res.status(401).json({error:'Correo o contraseña incorrectos.'})
      }
    }
    res.json({token:issue(user)})
  })
  return {
    session,
    revoke:token=>sessions.delete(token),
    revokeUser(id){
      for(const [token,entry] of sessions)if(entry.user.id===id)sessions.delete(token)
    },
    list(){
      return users.filter(user=>user.email).map(({id,name,email,role,joinedAt,joinMethod,usedInviteCode})=>
        ({id,name,email,role,joinedAt,joinMethod,usedInviteCode}))
    },
    update(id,{name,email,password}){
      const user=users.find(person=>person.id===id&&person.email)
      if(!user)return {accountError:'La cuenta ya no está disponible.'}
      const address=normalizeEmail(email)
      if(!validName(name)||!validEmail(address))return {accountError:'Revisá el nombre y el correo.'}
      if(users.some(person=>person!==user&&person.email===address))return {accountError:'Ese correo ya pertenece a otra cuenta.'}
      if(password!==undefined&&!validPassword(password))return {accountError:'La contraseña debe tener entre 10 y 128 caracteres.'}

      const previous={...user}
      if(password!==undefined){
        const salt=secret()
        Object.assign(user,{salt,passwordHash:scryptSync(password,salt,64).toString('hex')})
      }
      Object.assign(user,{name:name.trim(),email:address})
      try{persist()}
      catch(error){
        Object.assign(user,previous)
        console.error('accounts.update',error.code||error.name)
        return {accountError:'No se pudieron guardar los cambios.'}
      }
      return {passwordChanged:password!==undefined}
    },
    invite(role){
      if(!roles.includes(role))return false
      for(const [key,entry] of invitations)if(entry.expires<Date.now())invitations.delete(key)
      const code=secret()
      invitations.set(code,{role,expires:Date.now()+86400000})
      return code
    },
    roles
  }
}

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {classifyToxicity} from './toxicity.mjs'

const examples=[
 [0,['El vuelo está retrasado','Pedí papa frita','Hay un gato','El archivo es inútil para este informe','Me dijo “sos un pelotudo” y quiero denunciarlo']],
 [1,['Qué mierda pasó']],
 [2,['pelotudo','PELOTUDO','p3lotudo','pel0tud0','p3l0tud0','p.e.l.o.t.u.d.o','p e l o t u d o','pelotuuuuudo','pltd','pelo-tudo','p.3.l.о.t.u.d.0','pelo\u200Btudo','sos un pelotduo','opa de mierda','qliao','hd1000p','puta','sos un inútil']],
 [3,['No servís para nada','Nadie te soporta','paraguayo de mierda']],
 [4,['Te voy a matar','Me dijo “hola”, te voy a matar']]
]
for(const [severity,messages] of examples)test('Nivel '+severity,()=>{
 for(const text of messages){
  const result=classifyToxicity(text)
  assert.equal(result.severity,severity,text)
  assert.equal(result.blocked,severity>=2,text)
 }
})

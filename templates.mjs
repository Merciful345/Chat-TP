export const categories={
 'Frecuentes':['Recibido, gracias.','Entendido. Me ocupo.','¿Podés ayudarme con este caso?','¡Gracias por la ayuda! 🙌'],
 'Turnos':['¡Buen día! Inicio mi turno. 👋','Estoy disponible para recibir contactos.','Solicito autorización para una pausa.','Regresé de la pausa.','Finalizo mi turno.'],
 'Consultas':['¿Podés confirmar el procedimiento?','Necesito asistencia de supervisión.','¿Corresponde escalar este caso?','¿Hay novedades sobre la consulta?'],
 'Seguimiento':['Estoy revisando el caso.','Quedo a la espera de una respuesta.','Derivé el caso a supervisión.','El caso quedó resuelto. ✅'],
 'Soporte IT':['No puedo iniciar sesión.','Tengo problemas de conexión.','La herramienta no responde.','Tengo inconvenientes con el audio.','El servicio volvió a funcionar.'],
 'Reuniones':['Confirmo mi asistencia.','No podré asistir.','¿Podemos reprogramar la reunión?','Ya estoy en la reunión.']
}
export const templates=Object.entries(categories).flatMap(([category,items])=>items.map((text,i)=>({id:category+'-'+i,category,text})))
export const eventsList=['Reunión de equipo','Capacitación','Revisión de calidad','Seguimiento de casos','Cambio de turno']
export const groups=['Supervisión','Calidad','Turno mañana','Turno tarde','Turno noche','Consultas generales']

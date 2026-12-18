# Despliegue con Vercel y un servidor Node

Por ahora, `vercel.json` compila en modo `public-demo`. La página abre
sin iniciar sesión y mantiene los mensajes de prueba en la memoria de la
pestaña. Para volver a habilitar las cuentas, quitá `-- --mode public-demo`
de `buildCommand` y configurá el servidor y las variables indicadas abajo.

Vercel compila el frontend con Vite. El servidor Node conserva las cuentas y
los mensajes en un volumen persistente y recibe las conexiones de Socket.IO.

En el servicio Node, ejecutá `npm ci` y `npm run build` durante la compilación,
y `node server.mjs` como comando de inicio. Usá una sola instancia para el
almacenamiento JSON. El proveedor puede asignar `PORT` automáticamente.

| Variable del servidor | Valor |
| --- | --- |
| `CHAT_HOST` | `0.0.0.0` |
| `CHAT_ALLOWED_ORIGINS` | `https://chat-tp-phi.vercel.app`, o los orígenes exactos separados por comas |
| `CHAT_FILE` | Ruta del archivo JSON dentro del volumen persistente, por ejemplo `/data/chat.json` |
| `MODERATION_LOG` | Ruta del registro dentro del volumen, por ejemplo `/data/chat.moderation.json` |
| `CHAT_SETUP_CODE` | Código secreto para activar el primer administrador si la base está vacía |

En Vercel, configurá `VITE_CHAT_BACKEND_URL` con el origen HTTPS público del
servidor Node, sin agregar `/api`, y volvé a desplegar el frontend.

Para conservar la cuenta de demo, copiá su base local al volumen por un canal
privado. Para una demo con datos aislados, usá `chat.json.demo`. Estos archivos
contienen cuentas y hashes de contraseñas y quedan fuera del repositorio.

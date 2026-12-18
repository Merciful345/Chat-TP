# Moderación del chat

El servidor Express recibe los envíos mediante Socket.IO. Antes de añadir un mensaje al historial o emitirlo, clasifica el texto y aplica la política. Si la clasificación o la auditoría necesaria falla, rechaza el envío y conserva el borrador. El análisis ocurre localmente por cada envío.

## Diccionario

Editá `insultos_ar.json` y reiniciá el servidor. Cada entrada tiene un `id` estable, `base`, `variants`, `category`, `severity`, `patterns` y `context`. Usá `any` para coincidencias directas y `direct` para palabras ambiguas. Las variantes se comparan como palabras o frases completas. Las expresiones regulares se aplican al texto normalizado y deben configurarse desde una cuenta de confianza. Preferí variantes literales para evitar patrones costosos.

El clasificador combina reglas regionales, frases de hostigamiento, contexto de interpelación, citas atribuidas y similitud de una edición para insultos largos en frases dirigidas. Normaliza una copia de análisis y conserva el texto para su publicación. Las citas ambiguas, variantes nuevas y usos figurados requieren revisión y ampliación del diccionario.

## Política y registros

Editá `moderation-policy.json` y reiniciá el servidor.

| Nivel | Gravedad | Acción inicial |
|---|---|---|
| 0 | Permitido | Publicar |
| 1 | Vulgar o informal | Publicar con aviso al remitente |
| 2 | Insulto directo | Bloquear |
| 3 | Hostigamiento o discriminación | Bloquear |
| 4 | Amenaza o intimidación | Bloquear y emitir alerta |

`actions` admite `allow`, `warn` y `block` por nivel. `disabledCategories` desactiva categorías. `exceptions` admite frases completas que el equipo haya revisado. `auditFrom` y `alertFrom` indican los niveles mínimos para registrar o alertar. El valor 5 desactiva la función correspondiente.

`MODERATION_LOG` define la ruta privada de auditoría. Por defecto se guarda junto al archivo de historial con sufijo `.moderation.json`. El registro contiene fecha, identificador de perfil, nivel, decisión e identificadores de reglas. El texto del intento se excluye. La retención se aplica al iniciar y al procesar nuevos envíos. El límite inicial es de 30 días y 5000 registros. Las alertas se emiten como JSON en la salida de errores del servidor con el evento `moderation.alert`.

La revisión queda a cargo del operador del servidor. El registro se encuentra fuera de `dist`. En Windows, configurá los permisos NTFS de su carpeta para la cuenta del servicio y el personal de moderación. Para recibir alertas fuera del servidor, conectá su salida de errores al sistema de alertas de la organización. El historial existente se conserva y el sistema aplica moderación a envíos nuevos.

## Verificación

Ejecutá `npm test` con Microsoft Edge instalado. La suite incluye pruebas del clasificador, interacciones entre perfiles y un fallo de escritura de auditoría.


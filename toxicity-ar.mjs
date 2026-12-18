export const insults = `
boludo boluda boludito boludita boludazo bolu bld blda bludo
pelotudo pelotuda pelotudito pelotudazo pelotu pltd peltudo
idiota idiotita idi0ta id10ta imbécil imbécila imb imb3cil
estúpido estúpida estupidito stupido tarado tarada taradito tard0
gilipollas gilipolla gilipoyas pajero pajera pajerito pajerazo pjro paj3ro
sorete soretito soreton sor3te pelmazo pelma gilazo gilastrún gilún
cornudo cornuda cornu cornudazo cagón cagona c4gon caradura cararota
chupamedias chupapijas chupapija chpp cometravas cometrava
culiado culiao culiá culiau qliao qlia ql conchudo conchuda conchudito cnchudo
puto puta putas putito putazo put0 pt0 hdp hdmp hijoputa hdelp malparido malparida
mogólico mogo mogolika mongólico maricón marica maric0n
papanatas papanata otario otaria mamerto mamerta mamertazo bobazo
fracasado fracasada fracasadito mamarracho mamarracha picapleitos picapleito
mierda mierd4 m13rda mrd mrda lcdtm lctm lcdt lcdth lcth lpqtp lptqtp lpm lptm
hd1000p hdrmp mchu cmlp chpmlp chpmuh lrpm nrlp dddj alv
chantún ortiva ortiba garca ladri bagarto bagayo lamebotas
subnormal trolo trola
`.trim().split(/\s+/)

export const contextual = `
salame salamín gil gila pendejo pendeja pendejito pendejazo pndjo forro forra forrito forrazo f0rro
papafrita papafritas corneta infeliz infelices inútil inútiles inutilito inepto inepta in3pto
retrasado retrasada retr4sado retardado basura basurita basur4 escoria rata ratón ratonazo ratita
gato gatito fantasma fantasmín capullo capuyo zapallo zapallito pancho panchito marmota marmotita
bobo boba bobito burro burra burrito bestia ridículo ridícula miserable asqueroso asquerosa asquerosito
inservible inservibles impresentable impresentables payaso payasa payasito ñoqui ñoki ñoquito ordinario
ordinaria bruto bruta brutito achilata opa opita pavote chanta trucho croto atorrante buchón botón
vigilante cagador ladronzuelo comilón cachivache alcornoque lacra parásito ñato fanfarrón vendido
arrastrado tortillera bolita simio zorra machito termo
`.trim().split(/\s+/).concat(['papa frita','cara dura'])

export const expressions = `
gil de goma|gil de cuarta|salame de mierda|chupa medias|chupa pijas|come travas|hijo d puta|mal parido|
escoria humana|tremendo pancho|bestia bruta|concha de tu madre|concha de tu hermana|alc dtm|
andate a la cdtm|andate a cagar|a la mrda|me chupa un huevo|me chupa 1 huevo|chupame la pija|
chupame un huevo|comeme los huevos|comeme los hvs|la reputa madre|cerra el orto|cerra el culo|
cerra el pico|metetelo en el orto|que te den por culo|q t den x culo|tomatelas|tomatela|
no rompas las pelotas|dejame de joder|que carajo|q carajo|q krajo|que verga|q vrg|q verg4|
a la verga|a la vrg|cara de culo|cara d culo|cara de verga|cara d vrg|cabeza de tacho|cabeza d tacho|
cabeza de termo|cara de piedra|cara d piedra|pedazo de inutil|pedazo d inutil|muerto de hambre|don nadie|cuatro de copas
`.split('|').map(s=>s.trim())

export const harassment = `
no servis para nada|das lastima|sos un desperdicio de persona|nadie te soporta|no te da la cabeza|
tenes dos neuronas|usa el cerebro|no vales nada|sos una verguenza|no se como te contrataron|
sos un error de la naturaleza|das asco|no sabes hacer nada bien|no estas a la altura|
que poco inteligente que sos|sos un fracaso|aprende a leer|sos asi o te haces|te cuesta pensar|
quien te crees que sos|haces perder el tiempo a todos
`.split('|').map(s=>s.trim())

export const discrimination = `
mogólico|mogo|mogolika|mongólico|subnormal|retrasado mental|maricón|marica|maric0n|trolo|
paraguayo de mierda|peruano de mierda|negro de mierda|mono de mierda|gordo de mierda|
gordo desagradable|enano deforme|villero de mierda|pobre de mierda|cometravas|come travas|cometrava
`.split('|').map(s=>s.trim())

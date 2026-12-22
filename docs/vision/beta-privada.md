# Beta privada de Jiāyóu

Queremos averiguar si un hispanohablante puede empezar sin conocer el HSK, volver por iniciativa propia y explicar al cabo de una semana qué palabras recuerda. Probaría la app con 5 personas primero y ampliaría el grupo hasta 20 durante 14 días.

La beta incluye una entrada breve, un perfil local editable y un resumen del recuerdo a lo largo del tiempo. Conservamos el planificador FSRS, las tarjetas, las listas y el funcionamiento sin conexión. Dejamos las cuentas de alumno, la sincronización, los puntos, la mascota y las clasificaciones para después de la prueba.

## El recorrido del alumno

### Primera visita

En una pantalla de móvil, el alumno lee "Aprende tus primeras palabras en chino. Cuando vuelvas, repasaremos las que te toquen". Tiene dos caminos.

| Acción | Qué ocurre |
|---|---|
| "Empezar con 5 palabras" | Activa HSK 1 y abre directamente la sesión de Hoy. La primera palabra es 你好. |
| "Ya estudio chino" | Abre el selector de niveles actual. Puede marcar varios o elegir "No sé mi nivel" para empezar en HSK 1. Activa por defecto "Preguntarme si ya sé cada palabra", con opción de desmarcarlo. |

Debajo de las acciones, "Tu progreso se guarda en este navegador. Puedes exportar el historial en Opciones". Añadir un enlace discreto a "Importar progreso" para quien cambia de dispositivo.

Ambos caminos empiezan con hasta 5 nuevas en Hoy. El selector muestra la cantidad real antes de empezar. Si falta el texto del nivel elegido, esperar a que esté disponible y ofrecer reintentar o cambiar de nivel. Los audios y trazos se descargan en segundo plano. Si la persona llegó por un enlace a una palabra o tema, conservar ese destino al terminar la configuración.

Quien ya tenga una selección, historial o sesión guardada entra como hasta ahora. Nunca aplicar los ajustes de bienvenida sobre un perfil existente. Si cancela la elección de niveles, volver a la bienvenida sin cambiar el plan.

### Del primer cierre a la primera semana

| Momento | Ejemplo de lo que ve el alumno | Acción principal |
|---|---|---|
| Primera sesión completa | "Has visto 5 palabras. Mañana te preguntaré por estas 5." | "Volver al inicio" |
| Primer repaso sin opciones | "Piensa en el significado antes de mostrar la respuesta. Si no te acordabas, marca Olvidada para volver a practicarla." | "Mostrar respuesta" |
| Segundo día | "Has recordado 4 de 5 palabras a la primera. 好 te salió al repetir." | "Ver mi progreso" |
| Días siguientes | "Ayer te costó 好. Hoy la has recordado a la primera." | Continuar con Hoy |
| Al cabo de una semana | "Has practicado 4 días. En 18 de 23 repasos recordaste el significado a la primera." | "Repasar las que me cuestan", si hay alguna |

Los textos son ejemplos. Usar los números del plan real. El cierre solo promete repasos para mañana cuando los haya. Si quedan tareas hoy, mostrar primero la siguiente. Mantener "Otra ronda" como opción secundaria al completar Hoy. Si el alumno vuelve tras una pausa, mostrar lo pendiente sin reproches.

Mostrar como máximo una palabra recuperada por cierre, con su significado. Comparar el primer repaso válido de hoy con el del último día que se repasó esa palabra. Celebrar el paso de un fallo a un acierto sin pistas. Decir "La última vez" si no fue ayer. Esta mención no cambia la clasificación de palabras flojas.

## Mi progreso y mi plan

En Inicio, mantener el botón de Hoy y la reanudación. Convertir "Tu práctica" en una entrada a "Mi progreso" con un resumen de una línea. Al principio, destacar palabras vistas y próximo repaso. Evitar que "0 dominadas" sea el primer balance del principiante.

En "Mi progreso" mostrar, en este orden, el recuerdo de los últimos 7 días, un ejemplo de mejora si existe, el calendario y la cobertura del plan actual. Desde ahí se puede abrir "Mi plan" en Opciones.

| Parte del perfil | De dónde sale | Qué puede cambiar el alumno |
|---|---|---|
| Mi plan | Niveles activos y Favoritas | Elegir niveles y gestionar favoritas |
| Mi ritmo | `todayNewPerDay` | Hasta 5 o 10 nuevas en Hoy. Conservar los valores personalizados en los ajustes avanzados. |
| Palabras conocidas | `checkKnown` | Activar o desactivar "Ya la sé" |
| Mis resultados | Historial de IndexedDB | Consultar, exportar e importar el historial |

Un perfil corresponde a un navegador. Las personas que lo compartan verán el mismo progreso. No pedir nombre, correo ni motivo de estudio. Si un dato no cambia la experiencia, podemos preguntarlo en la entrevista.

Reutilizar los ajustes existentes sin crear un segundo registro de preferencias. Cambiar el ritmo afecta a la próxima sesión. Respetar el máximo diario global, las sesiones en pausa y la prioridad de los repasos. Explicar que las nuevas son un máximo y que el alumno puede seguir con "Más palabras". Mantener los límites actuales de trazos.

La copia actual contiene el historial y la configuración del planificador. Avisar junto a "Exportar progreso" de que quedan fuera las listas personales, Favoritas y los ajustes de estudio. Antes de abrir al público, ampliar la copia y probar la restauración completa en otro dispositivo.

## Cómo medir el aprendizaje

Separar actividad, recuerdo y cobertura. Una racha describe días de actividad. Una respuesta de hoy sobre algo visto otro día aporta información distinta. La cobertura indica cuánto queda en las listas actuales.

### Recuerdo a la primera

La pregunta es "¿Cuántas veces recordé el significado al ver la palabra en chino?". Es una autoevaluación. Mostrarlo junto al resultado. No equivale a una nota de chino ni predice un resultado de examen.

1. Leer los eventos vigentes en orden de reproducción. Aplicar las anulaciones antes de agrupar. Usar el día local que quedó registrado en cada evento.
2. Para cada palabra y día, tomar el primer repaso programado de significado con `basis: 'due'` y recuerdo libre. Debe haber un encuentro anterior en otro día. Si antes de ese repaso ya se enseñó o practicó la palabra ese mismo día, excluir ese caso para evitar medir la repetición inmediata.
3. Contar como acierto una respuesta correcta con Difícil, Bien o Fácil, sin pistas antes de responder o destapar. Destapar para comprobar la respuesta es parte de la tarea. Una pista previa, Olvidada o "No lo sé" cuentan como intento sin acierto autónomo.
4. Excluir "Ya la sé", práctica con opciones, escritura, intentos inválidos y reintentos del mismo día. Un repaso pendiente resuelto desde una lista sí cuenta. Cambiar el plan no reescribe los resultados anteriores.
5. Sumar los aciertos y los repasos válidos de hoy y los seis días locales anteriores. Una palabra puede contar en días distintos. En el cierre mostrar solo los primeros repasos que correspondan a esa sesión. Con cero muestras, mostrar cuándo habrá ocasión de repasar. Usar cantidades sin porcentaje durante la beta.

Ejemplo de prueba con cinco palabras vistas ayer:

| Palabra | Qué ocurrió hoy | Aciertos / repasos |
|---|---|---|
| 你好 | Bien | 1 / 1 |
| 我 | Difícil, sin pistas | 1 / 1 |
| 你 | Olvidada y luego Bien | 0 / 1 |
| 是 | Consultó el pinyin antes de marcar Bien | 0 / 1 |
| 不 | Deshizo la respuesta y dejó la tarjeta pendiente | 0 / 0 |

El resumen dirá "Recordaste 2 de 4 sin pistas a la primera". Si mañana acierta 你, podremos celebrar que la ha recuperado sin corregir la cifra de hoy.

### Actividad y cobertura

- Conservar la racha y el calendario como medidas de actividad. Ver una lección puede mantener la racha. Para saber quién volvió a estudiar en la beta exigiremos al menos una respuesta válida.
- Por cada nivel, contar palabras únicas vistas y, de ellas, cuántas se recordaron sin pistas al menos un día posterior. Mostrar aparte las dominadas según la regla actual de FSRS. Son indicadores que se solapan y no se suman. Una palabra presente en dos listas cuenta una vez en el total del plan.
- Mantener la acción de repasar palabras flojas. Aplazar las notas de escucha, producción y escritura hasta poder comparar ejercicios del mismo tipo y distinguir reconocimiento con opciones de producción libre.

## Orden de implementación

| Entrega | Cambios | Prueba de aceptación |
|---|---|---|
| 1. Perfil y ritmo | Reunir niveles, ritmo y palabras conocidas en [Opciones](../../apps/web/src/pages/Opciones.tsx). Usar [learningSettings](../../apps/web/src/persistence/learningSettings.ts) y la selección actual. Aclarar el alcance de la copia. | Al actualizar, un alumno con 15 nuevas conserva sus ajustes, listas, historial y sesión en pausa. Si falla el guardado, ve un aviso. |
| 2. Primera sesión | Adaptar [App](../../apps/web/src/App.tsx) y [Listas](../../apps/web/src/pages/Listas.tsx). Abrir Hoy con el plan real y orientar al alumno en [RecallCard](../../apps/web/src/components/learning/RecallCard.tsx). | Un toque lleva a 你好. Atrás, recargar y reanudar conservan la tarjeta. Probar también nivel sin descargar, enlace directo e importación. |
| 3. Cálculo del progreso | Añadir funciones puras en [progress](../../packages/learning/src/progress/) sobre el historial existente. Mantener intactos el evaluador y FSRS. | La tabla anterior pasa como prueba. Cubrir también cambio de día, pausa, pista, varias listas, fusión de copias y anulación posterior. Las fechas de repaso permanecen iguales. |
| 4. Resultados visibles | Conectar [Inicio](../../apps/web/src/pages/Home.tsx), [cierre de sesión](../../apps/web/src/components/learning/summary/SessionSummary.tsx) y la nueva vista de progreso al mismo cálculo. | Con el mismo historial, el cierre y el resumen semanal cuadran. Sin repasos aún, no aparece una nota de cero. |
| 5. Ensayo de la beta | Añadir "Enviar comentario" en Opciones y en el cierre. Permitir copiar un resumen voluntario de actividad. Probar la versión que se va a distribuir. | Pasan `npm run check` y la compilación para Konae. Verificar instalación, primera sesión, vuelta al día siguiente, audio, uso sin red tras descargar y actualización con una sesión pendiente en iOS y Android. |

Para comprobar la carga usé el [simulador del proyecto](../../packages/learning/tests/simulations/simulator.ts) con 158 palabras, una sesión de Hoy a las 9 en Madrid y respuestas siempre correctas con Bien. Con 5 nuevas, el primer día tuvo 10 tarjetas y el séptimo 20. Con 10, fueron 20 y 30. Los errores pueden añadir tarjetas. Esta simulación justifica probar el ritmo corto, pero aún tenemos que observar cuánto tarda una persona.

## Cómo decidir si ampliamos la beta

[Konae](../../konae/konae.json) tiene visibilidad pública y registro por invitación. Para restringir el acceso, preparar una instancia de prueba separada y comprobar que alguien sin invitación no puede abrirla. Probar el acceso y la vuelta sin conexión antes de distribuir el enlace. Mantener el acceso a la beta separado del perfil de aprendizaje y de los permisos editoriales. Aclarar que el progreso local queda ligado a esa dirección y explicar cómo exportarlo antes de cerrar la prueba.

1. Observar a 5 personas en su primera sesión, con principiantes y alumnos que ya estudian chino. Evitar guiarlas. Si dos se atascan en el mismo paso, corregirlo y repetir la prueba antes de ampliar.
2. Llegar a 20 participantes en total. Registrar por separado invitados, personas que abren la app y personas que completan Hoy. Durante la primera semana, evitar recordatorios individuales para poder observar la vuelta espontánea.
3. Al acabar los 14 días de cada participante, pedirle que comparta el resumen por el mismo canal de la invitación. Preguntar "¿Qué palabra recuerdas ahora que antes te costaba?" y "¿Qué crees que mide esta cifra?". Preguntar también a quien lo dejó en qué momento decidió parar.

El resumen toma como día 1 la primera apertura de la beta en ese navegador. Guardar localmente esa fecha y la del primer cierre de Hoy con respuestas, solo durante la prueba. Calcular el resto desde el historial. Para la prueba de uso, partir de un navegador sin historial y ensayar las importaciones aparte. Contar como día de respuesta cualquier día con una práctica o un repaso válido, aunque haya fallado. Mostrar el texto antes de copiarlo y dejar que el participante decida si lo envía.

> Completé mi primera sesión de Hoy el día 1. Hice mi primer repaso el día 2. Respondí 4 días la primera semana y 3 la segunda. En 18 de 23 repasos de la segunda semana recordé el significado a la primera.

Conservar los [eventos de sesión actuales](../../apps/web/src/analytics.ts) y añadir el inicio y cierre de la bienvenida. No enviar identificadores de instalación, respuestas ni palabras a analítica. Los eventos agregados ayudan a detectar abandonos dentro de una visita. Para seguir a la misma persona varios días, usar su resumen voluntario. Separar las respuestas ausentes de los abandonos confirmados.

Como criterio inicial, de 20 personas que abran la app buscaría que 15 completen la primera sesión, 10 hagan un repaso en otro día y 6 respondan en al menos 3 días distintos de la segunda semana. Son objetivos de esta prueba. Si faltan datos, repetir con otro grupo antes de decidir. Cualquier pérdida de progreso bloquea la ampliación.

Si cuesta empezar, revisar la bienvenida. Si completan la sesión pero no vuelven, revisar la carga y el cierre. Si vuelven pero interpretan el resultado como un nivel HSK, cambiar la explicación antes de añadir más puntuaciones.

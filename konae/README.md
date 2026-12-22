# Jiāyóu en Konae

La PWA se publica como una app pública. En `/editor.html`, una cuenta de la app con permiso de edición puede corregir palabras, caracteres y temas. Revisar → Publicar guarda el diccionario en SQLite y activa la versión completa. Quien estudie la recibe al abrir la PWA con conexión. Las listas descargadas se pueden seguir usando sin conexión.

## Primera publicación

Desde la raíz del repositorio, con Node.js 24 o posterior y el CLI de Konae instalado:

```sh
npm ci
npm run build:konae
npm run seed:konae
konae login --dir konae --url https://app.konae.es --browser
konae publish --dir konae
konae push --dir konae
```

Comprueba que la publicación apunta a `jiayou.konae.app` y que la base publicada está vacía antes de ejecutar `konae push --dir konae --yes`. El comando instala la versión inicial de `content/snapshot.json`.

En Konae, invita a la persona que publicará desde **Access → Users**. Cuando acepte, copia su ID de cuenta de Jiāyóu y ejecuta en **Data**:

```sql
INSERT INTO dictionary_editors (user_id) VALUES ('ID_DE_LA_CUENTA');
```

Comprueba la fila y abre `/editor.html` con esa cuenta.

## Desplegar cambios de código

Desde la raíz del repositorio, ejecuta `npm run deploy:konae`. El comando compila la PWA y el editor, y reutiliza la credencial local de Konae mientras siga vigente. Konae conserva el diccionario publicado. Publica las correcciones del diccionario desde `/editor.html`.

## Prueba local

```sh
npm run build:konae
npm run seed:konae
konae dev --dir konae
```

`seed:konae` se ejecuta una vez sobre una base local vacía. Usa la cuenta de prueba de `konae dev` y añade su ID a `dictionary_editors` con `konae sql --dir konae`. El Kernel de desarrollo limita las conexiones al mismo origen, por lo que audio y trazos remotos se comprueban en un Kernel con la configuración de publicación.

El build fija una revisión del repositorio público para los audios y trazos que superan el límite del paquete. Los diccionarios, las cuentas editoriales y las reglas de acceso viajan al exportar la app desde Konae.

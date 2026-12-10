# Verdia RAG — Google Drive + PostgreSQL

La fuente documental del RAG de Verdia es Google Drive.

## Generación de respuestas con Groq

La guía de conocimiento recupera hasta cinco fragmentos del espacio autorizado y de la base global. Si Groq está configurado, el backend envía la pregunta y esos fragmentos para generar una respuesta. Los perfiles financieros no recuperan fragmentos RAG: reciben únicamente el resumen agregado pertinente, calculado en el backend desde datos confirmados del espacio autorizado. No se envían descripciones/comercios de movimientos, cuentas, nombres de metas/deudas/servicios, terceros, referencias ni URLs. La clave permanece exclusivamente en el entorno del backend; no se registra el prompt ni la respuesta en logs de aplicación.

```env
GROQ_API_KEY=tu-clave-local
GROQ_MODEL=openai/gpt-oss-20b
```

`GROQ_MODEL` puede cambiarse por otro ID de modelo habilitado en la cuenta. Si no se configura una clave, la ruta mantiene el comportamiento anterior y devuelve el contexto recuperado sin generación.

El chat autenticado guarda conversaciones y hasta ocho mensajes previos; el orquestador selecciona uno de nueve perfiles especialistas documentados en `backend/src/services/agents/README.md`. RAG es solo la herramienta documental del chat. Los perfiles financieros son de solo lectura; el backend calcula resúmenes, conserva monedas separadas y limita consultas al espacio autorizado. Una petición explícita para contactar a soporte abre un caso que el equipo administra desde el centro de soporte. Los movimientos descritos con claridad pueden convertirse en una propuesta revisable y requieren confirmación antes de crearse. Se pueden adjuntar documentos de texto compatibles; un documento con una sola transacción claramente identificable también puede generar un borrador revisable, nunca un registro automático. Aún no se procesan imágenes ni correo. La política de privacidad debe informar que el historial reciente, los fragmentos RAG, los documentos adjuntos y, según el perfil, resúmenes financieros pertinentes se transmiten a Groq.

## Flujo

```text
Google Drive
    ↓
Google Drive API
    ↓
GoogleDriveSource
    ↓
extracción de texto
    ↓
chunker
    ↓
Documento / DocumentoVersion
    ↓
Fragmento
    ↓
PostgreSQL full-text search
    ↓
contextBuilder
    ↓
Vera / proveedor LLM
```

## Google Drive

El backend utiliza una cuenta de servicio y el scope:

```text
https://www.googleapis.com/auth/drive.readonly
```

La carpeta debe estar compartida con el correo de la cuenta de servicio como lector.

Variables:

```env
GOOGLE_DRIVE_FOLDER_ID=id-de-la-carpeta
GOOGLE_APPLICATION_CREDENTIALS=./credenciales/cuenta-servicio.json
```

## Probar solo Drive

```bash
npm run rag:test-drive
```

También se puede pasar el ID directamente:

```bash
npm run rag:test-drive -- ID_DE_LA_CARPETA
```

## Sincronizar Drive → PostgreSQL

```bash
npm run rag:sync-drive
```

o:

```bash
npm run rag:sync-drive -- 1 ID_DE_LA_CARPETA
```

Para la base de conocimiento compartida de Verdia (contexto y documentación del producto), usa `RAG_SPACE_ID=global`. Estos documentos se guardan sin espacio financiero (`espacio_financiero_id = NULL`) y con estado `PUBLICADO`, que es el alcance global que el recuperador ya expone a los usuarios autenticados. Usa un ID numérico únicamente cuando el contenido deba pertenecer a un espacio financiero específico.

La sincronización:

1. lista la carpeta y sus subcarpetas;
2. identifica archivos por su ID de Drive;
3. descarga el contenido;
4. calcula SHA-256;
5. crea una nueva `documento_version` solamente si cambió;
6. fragmenta el texto;
7. guarda los fragmentos en PostgreSQL;
8. marca como inactivos los documentos de Drive que ya no aparecen en la carpeta.

## Tipos soportados actualmente

- Google Docs → exportación a texto.
- Google Sheets → exportación a CSV.
- Google Slides → exportación a texto.
- archivos `text/*` y JSON/XML/JavaScript.
- PDF y DOCX requieren un extractor de texto disponible en el entorno de ejecución.

La recuperación utiliza búsqueda full-text de PostgreSQL con un índice GIN. No depende de servicios vectoriales administrados.

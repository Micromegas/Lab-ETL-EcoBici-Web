# Lab ETL EcoBici Web

Laboratorio local para explorar los viajes de EcoBici mediante preguntas en lenguaje natural. Una página web envía cada consulta a n8n; Qwen, ejecutado localmente con Ollama, genera una consulta SQL de lectura. El flujo valida el SQL, PostgreSQL consulta los datos y n8n devuelve una respuesta junto con una gráfica.

## Qué permite consultar

El flujo incluido admite estas consultas:

- Cantidad de viajes por mes para un año.
- Las cinco estaciones de origen con más viajes para un año.
- Duración promedio de los viajes por mes para un año.

La página conserva las respuestas y gráficas mientras permanece abierta. Las consultas nuevas aparecen primero; al recargar, el historial se reinicia.

## Componentes

| Servicio | Uso | Acceso local |
| --- | --- | --- |
| Nginx | Sirve la página y envía `/api/consulta` al webhook de n8n | `http://localhost:8080` |
| n8n | Orquesta el flujo, valida la consulta y forma la respuesta | `http://localhost:5678` |
| Ollama | Ejecuta localmente el modelo de lenguaje | `http://localhost:11434` |
| Qwen 3.5 9B | Genera SQL a partir de la pregunta | Modelo `qwen3.5:9b` |
| PostgreSQL 16 | Almacena los datos de viajes | Puerto local `5434` |

## Recorrido de una consulta

1. El navegador envía `POST /api/consulta` con un campo `question`.
2. Nginx lo reenvía al webhook `consulta-ecobici` de n8n.
3. Qwen propone una consulta SQL; un nodo Code permite únicamente consultas de lectura sobre `public.ecobici_trips` y valida la salida.
4. PostgreSQL ejecuta el SQL con una credencial de solo lectura.
5. n8n prepara el texto y los datos de la gráfica; Chart.js los representa en la web.

El flujo exportado está en [`workflows/Consultas-Web-EcoBici-SQL-dinamico.json`](workflows/Consultas-Web-EcoBici-SQL-dinamico.json). Las credenciales no se incluyen: hay que crearlas y asignarlas al importar el flujo.

## Requisitos

- Docker Desktop con Docker Compose.
- GPU NVIDIA compatible con Docker para ejecutar Qwen con aceleración. Para ejecutar por CPU, quitar del servicio `ollama` el bloque `deploy.resources.reservations.devices`.
- Acceso a los datos de EcoBici. El backup de PostgreSQL se comparte en el repositorio del laboratorio anterior, [Lab-ETL-EcoBici](https://github.com/Micromegas/Lab-ETL-EcoBici). No se duplica en este repositorio.

La base debe llamarse `ecobici_lab` y tener la tabla `public.ecobici_trips`. El flujo utiliza, entre otras, las columnas `started_at`, `duration_seconds` y `origin_station`.

## Puesta en marcha

1. Crear el archivo local `.env` a partir del ejemplo:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Editar `.env` y reemplazar los valores de ejemplo por una contraseña local y una clave de cifrado aleatoria. Mantener la misma `N8N_ENCRYPTION_KEY` mientras se conserva el volumen de n8n; cambiarla puede impedir que n8n descifre credenciales existentes.

3. Iniciar los servicios:

   ```powershell
   docker compose up -d
   ```

4. Descargar el modelo:

   ```powershell
   docker compose exec ollama ollama pull qwen3.5:9b
   ```

5. Obtener el backup desde [Lab-ETL-EcoBici](https://github.com/Micromegas/Lab-ETL-EcoBici) y restaurarlo en PostgreSQL. Este repositorio no incluye una segunda copia del dump.

6. Crear en PostgreSQL un usuario de lectura limitado a la tabla y configurar en n8n las credenciales de Ollama y PostgreSQL.

   Ejemplo SQL para crear el usuario lector. Reemplazar el texto de contraseña antes de ejecutarlo:

   ```sql
   CREATE ROLE ecobici_reader LOGIN NOINHERIT PASSWORD 'REEMPLAZAR_CON_UNA_CLAVE_SEGURA';
   GRANT CONNECT ON DATABASE ecobici_lab TO ecobici_reader;
   GRANT USAGE ON SCHEMA public TO ecobici_reader;
   GRANT SELECT ON TABLE public.ecobici_trips TO ecobici_reader;
   ALTER ROLE ecobici_reader SET default_transaction_read_only = on;
   ALTER ROLE ecobici_reader SET statement_timeout = '30s';
   ```

   Credencial PostgreSQL de n8n: host `postgres`, puerto `5432`, base `ecobici_lab`, usuario `ecobici_reader`, SSL desactivado para esta red local. En la credencial de Ollama, usar `http://ollama:11434` y el modelo `qwen3.5:9b`.

7. Importar el JSON del flujo en n8n, asignar las dos credenciales, activar el flujo y abrir `http://localhost:8080`.

El navegador carga Chart.js, Marked, DOMPurify y las fuentes desde CDN; necesita acceso a Internet para esos recursos. Los puertos de los servicios están limitados a la computadora local.

## Carpetas

- `web/`: interfaz, estilos y lógica del navegador.
- `nginx/`: proxy de la API hacia el webhook de n8n.
- `workflows/`: flujo n8n exportado sin referencias a credenciales locales.
- `docs/capturas/web/`: imágenes de la interfaz.
- `docs/capturas/n8n/`: imagen del flujo.

## Capturas

### Interfaz web

![Consulta de duración promedio mensual](docs/capturas/web/Consulta_Web_1.png)

![Top cinco estaciones de origen en 2025](docs/capturas/web/Consulta_Web_2.png)

![Top cinco estaciones de origen en 2024](docs/capturas/web/Consulta_Web_3.png)

![Historial de consultas en la página](docs/capturas/web/Consulta_Web_4.png)

### Flujo de n8n

![Flujo Consultas Web EcoBici SQL dinámico](docs/capturas/n8n/Consultas%20Web%20EcoBici%20-%20SQL%20din%C3%A1mico.png)

## Detener servicios

Para detener los servicios y conservar los volúmenes:

```powershell
docker compose down
```

`docker compose down -v` elimina los volúmenes persistentes y los datos almacenados; usarlo solo si se quiere borrar esa información.

## Licencia

Este proyecto se distribuye bajo la licencia MIT. Ver [`LICENSE`](LICENSE).

# M9 — Publicar y posicionar repositorios en GitHub

Para: todos los perfiles (necesita `git` y la CLI `gh`; si faltan, se instalan del repositorio oficial
o del gestor habitual del sistema, según las reglas de herramientas).

## Por qué

Subir un proyecto es publicar fuera de la máquina y no se deshace: lo que entra en el historial queda en
forks y cachés aunque se borre después. Dos fallos se repiten: un secreto o un dato personal (correo,
ruta de la carpeta personal, IP de casa) en el primer commit, y un repo que nadie encuentra porque su
nombre, descripción y topics no tienen las palabras que busca su usuario. La decisión de «hay un
secreto» no se deja al criterio del modelo: la toma un script.

Necesita: skills (o procedimientos, según el plan B del adaptador). Formato en el adaptador.

## Qué construir

**Script** `revisar-repo.sh` en `<CONFIG>/skills/github-repo-nuevo/` (o junto al procedimiento),
copiado de `plantillas/revisar-repo.sh`. Funciona con bash 3.2+ (Linux, macOS, Git Bash en Windows).
Sin bash, pórtalo con el mismo contrato:
- revisa solo los archivos del índice de git (lo que se va a subir);
- **bloquea** (sale con 1): nombres sensibles (`.env`, claves, `.pem`, bases de datos, credenciales),
  secretos por contenido (tokens de GitHub, Anthropic, OpenAI, AWS, Google, Slack, Telegram, claves
  privadas, `password/token/api_key = "…"`), el correo de git si no es noreply, la carpeta personal y el
  nombre de usuario en rutas, archivos de más de 95 MB;
- **avisa** (sale con 0): IPs privadas, archivos de más de 50 MB, faltan README/LICENSE/.gitignore o
  CONTRIBUTING/SECURITY, correo de git que no es noreply;
- sale con 2 si no puede revisar (no es un repo, índice vacío);
- patrones propios del usuario (nombres, equipos, IPs) en `~/.config/revisar-repo/patrones.txt`, una
  expresión por línea. Sin excepciones silenciosas.

**Skill `github-repo-nuevo`** (de carpeta local a repo creado). Pasos:
1. Requisitos comprobados: `gh auth status` con permiso `repo`. Sin sesión, el usuario ejecuta
   `gh auth login` en una terminal real; nunca se pide el token. Leer `ESTADO.md`/`DECISIONES.md` del
   proyecto si existen.
2. Entrevista mínima, con la opción recomendada marcada: visibilidad inicial (★ privado, revisar y luego
   público), idioma (★ inglés + `README.es.md`), licencia (★ MIT; Apache-2.0; GPL-3.0; ninguna),
   cuenta u organización si hay varias. Lo demás se deduce del proyecto.
3. Nombre, descripción y topics con la skill `github-posicionamiento` (pasos 2 y 3). Comprobar que el
   nombre está libre (`gh repo view <dueño>/<nombre>` debe fallar).
4. Preparar en local, sin tocar GitHub:
   - `git init -b main`, identidad **del repo** con el correo noreply
     (`<id>+<login>@users.noreply.github.com`, de `gh api user`);
   - `.gitignore` del lenguaje (`gh api gitignore/templates/<Lenguaje>`) más `.env`, claves, entornos
     virtuales, dependencias, logs y datos locales;
   - `LICENSE` de `gh api licenses/<spdx>` con año y nombre público;
   - README con la estructura de posicionamiento, y sus órdenes **probadas** en una copia limpia;
   - si será público: `CONTRIBUTING.md`, `SECURITY.md`, plantillas de issue y PR, cortos;
   - `.env.example` sin valores si hay secretos;
   - `git add` con rutas explícitas (nunca `-A`, `.` ni carpetas enteras).
5. Revisión bloqueante con el script. Si devuelve 1, no se sube: se corrige y se repite. Si el proyecto
   ya tenía historial, revisar también los commits viejos (`git log -p` con los mismos patrones): el
   script solo mira el índice.
6. Plan en una tabla (cuenta/nombre, visibilidad, descripción, topics, licencia, archivos, salida del
   script) y **confirmación explícita**. Sin ella no se ejecuta nada del paso 7.
7. `gh repo create <dueño>/<nombre> --private --source <carpeta> --remote origin --push --description …`
   y `gh repo edit … --add-topic … --delete-branch-on-merge` (wiki y projects solo si se usarán).
8. Verificar de verdad: `gh repo view --json visibility,description,repositoryTopics,licenseInfo`,
   `git ls-remote origin` igual a `git rev-parse HEAD`, y clonar en una carpeta temporal para ejecutar
   la instalación y el ejemplo del README tal cual. Pasar a público solo cuando el usuario lo diga.

Prohibido: tocar GitHub sin confirmación, `--force` sobre `main`, subir `.env`/claves/bases de datos/logs.
Si un secreto llegó a subirse: rotarlo primero (está comprometido) y después limpiar el historial.
Borrar un repo necesita el permiso `delete_repo` (`gh auth refresh -s delete_repo`, en terminal real) y
confirmación.

**Skill `github-posicionamiento`** (que el repo aparezca donde lo busca su usuario). Su descripción
dice que se usa **siempre antes de revisar, auditar o valorar un repo** (propio o ajeno), con ejemplos como
«¿está bien posicionado este repo?»: con solo «posiciona el repo» y similares, una petición de revisión
se contesta sin cargarla. Principios:
- la búsqueda de GitHub ordena por relevancia (nombre, descripción, topics, README, lenguaje); las
  estrellas filtran u ordenan, no son una receta. Trending mide impulso reciente y su fórmula no es
  pública: los modelos de terceros son hipótesis y no se prometen posiciones;
- estrellas no son adopción: se miden aparte visitas, forks, issues de usuarios reales e instalaciones;
- prohibido comprar, intercambiar o automatizar estrellas;
- un lanzamiento concentrado (24-72 h) donde ya está el usuario objetivo rinde más que acciones sueltas.

Flujo:
1. **Auditar** en solo lectura (`gh repo view --json …`, README por
   `gh api repos/<dueño>/<repo>/readme -H "Accept: application/vnd.github.raw"`) y entregar un informe de
   carencias priorizado (P0 bloquea la conversión, P1 mejora la búsqueda, P2 pulido). Si es privado,
   avisar de que no aparece en la búsqueda pública.
2. **Competencia y términos**: `gh search repos "<término>" --sort stars --limit 30` y calificadores
   (`stars:>=500`, `language:`, `topic:`, `fork:false`); elegir 3-5 términos que escribiría el usuario.
3. **Proponer** (y aplicar solo con confirmación), por impacto: descripción de una frase (qué hace + para
   quién + término principal), 5-10 topics, README que lleve a una primera prueba con éxito en menos de un
   minuto (frase de valor → demo → instalación en una orden → ejemplo con salida → límites → licencia),
   archivos de confianza, enlaces entrantes, y una línea base de métricas
   (`gh api repos/<dueño>/<repo>/traffic/views`) antes de lanzar.
4. **Lanzamiento**, solo con confirmación: canales donde está el usuario, pedir opiniones y no
   estrellas, responder issues los primeros días. Sin tracción en 48-72 h, revisar mensaje y canal.
5. **Medir** semanalmente contra la línea base. No se da por posicionado sin una métrica posterior.

Las búsquedas externas no llevan datos personales ni del proyecto privado sin permiso.

## Comprobación rápida

Órdenes de solo lectura, de segundos, sobre lo instalado de verdad; van a `<CONFIG>/salud/comprobaciones.json` (Fase 7, punto 7) y se repiten en la revisión aplazada. Código 0 = OK, 3 = AVISO, otro = FALLA.

- El script de revisión, sobre un repo temporal con un token `ghp_…` falso, sale con 1 y lo señala; el temporal se borra.

## Criterios de aceptación

- El script existe y es ejecutable. En un repo de prueba con `.env`, un `api_key = "…"`, un token
  `ghp_…` falso y una ruta con la carpeta personal sale con 1 y señala cada uno; en uno limpio
  (README, LICENSE, .gitignore, CONTRIBUTING, SECURITY, correo noreply) sale con 0 sin avisos; con el
  índice vacío sale con 2. Los repos de prueba se crean en un temporal y se borran.
- Las dos skills existen con formato válido según el adaptador. Una sesión nueva a la que se pide
  «revisa si este repo está bien posicionado: <un repo público cualquiera>» usa `github-posicionamiento`
  sin que se la nombren y solo hace lecturas.
- No se crea ningún repo real durante la instalación. La creación se prueba la primera vez que el
  usuario lo pida, con su confirmación.

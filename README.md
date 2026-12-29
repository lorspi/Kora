<img src="./public/logo-dark.svg?v=2#gh-dark-mode-only" alt="Kora Logo" width="400"/>
<img src="./public/logo-light.svg?v=2#gh-light-mode-only" alt="Kora Logo" width="400"/>

Kora es el lugar donde los proyectos encuentran un hogar permanente.

No depende de servidores externos ni de suscripciones para existir. Es una herramienta construida sobre una idea simple: **el trabajo y los datos pertenecen a quienes los crean**.

Pero Kora también nace con otra convicción: **la productividad no necesita estar saturada de funcionalidades**.

En un mundo donde muchas herramientas intentan hacerlo todo, Kora busca hacer pocas cosas, pero hacerlas bien. Sin complejidad innecesaria, sin configuraciones interminables y sin perder el foco.

<img src="./public/screenshots/dashboard-pwa.png" alt="Captura de pantalla" width="800"/>

## Principios de Kora
- Offline first.
- El trabajo y los datos pertenecen a quienes los crean.
- No depende de servidores externos ni de suscripciones para existir.
- La simplicidad es una característica, no una limitación.
- El formato de almacenamiento debe ser legible por humanos.
- Evitar dependencias propietarias.
- La estructura de archivos debe poder abrirse y modificarse con herramientas externas.
- Cada nueva funcionalidad debe justificar su existencia.

## Lo que Kora no pretende ser

Kora no busca convertirse en:

- Una suite empresarial gigantesca.
- Una plataforma llena de módulos que nunca usarás.
- Una herramienta que requiera horas de configuración.
- Un ecosistema cerrado del que sea difícil salir.

Su objetivo es ser una herramienta objetiva, funcional y predecible que desaparezca en el fondo para que puedas concentrarte en tu trabajo.

## Una nota personal

Kora también es un experimento.

Creo que la inteligencia artificial está transformando la forma en que se crea software, permitiendo que personas con perfiles distintos al desarrollo tradicional puedan construir herramientas útiles.

Como diseñador UX, utilizo la IA como un compañero de desarrollo para convertir ideas en productos reales. El resultado no pretende reemplazar las buenas prácticas de ingeniería, sino demostrar una nueva forma de crear.

Si encuentras errores, oportunidades de mejora o tienes sugerencias, las contribuciones son siempre bienvenidas.

## Demostración en vivo
[kora.lorspi.com](https://kora.lorspi.com)

## Comienza a usar Kora

### Requisitos previos
- Node.js

### Instalación
1. Clona el repositorio
```bash
git clone https://github.com/lorspi/Kora.git
cd Kora
```
2. Instala las dependencias con:
```bash
npm install
```
3. Ejecuta el servidor de desarrollo con:
```bash
npm run dev
```
4. Accede a la herramienta en tu servidor local: [localhost:8080](http://localhost:8080/)

## Proyectos en la nube

Además de una carpeta de tu computador, un proyecto puede vivir en la nube para que todo el equipo trabaje en tiempo real (cambios al instante y documentos editados a la vez). Kora no tiene servidor propio: cada equipo usa su propia cuenta, y funciona igual desde [kora.lorspi.com](https://kora.lorspi.com) que desde `localhost`.

### Cloudflare (recomendado, 1 clic)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/lorspi/Kora/tree/main/cloudflare-backend)

1. Pulsa el botón e inicia sesión en Cloudflare (la cuenta gratuita basta).
2. En `ADMIN_TOKEN` escribe una contraseña tuya de al menos 12 caracteres.
3. Al terminar, copia la dirección del Worker (`https://kora-backend.<tu-cuenta>.workers.dev`).
4. En Kora: **Nuevo proyecto → Nube con Cloudflare** y pega la dirección y la contraseña.

Para sumar a tu equipo, en el inicio del proyecto (**Acceso al proyecto en la nube**) crea una invitación por persona: se comparte como enlace o como código, y se puede revocar cuando quieras. Más detalles en [cloudflare-backend/README.md](cloudflare-backend/README.md).

### Firebase

**Nuevo proyecto → Nube con Firebase** guía paso a paso para conectar tu propio proyecto de Firebase (Firestore + inicio de sesión anónimo).

## Rutas

Cada vista tiene su dirección, que se puede compartir, guardar en favoritos o recorrer con los botones Atrás y Adelante del navegador: `#/listas/{id}`, `#/equipo`, `#/documentos`, `#/documentos/{id}`, `#/medios`, `#/papelera`… y `?tarea=TSK-001` para abrir una tarea en el panel lateral (o el atajo `#/tareas/TSK-001`).

## Stack Tecnológico

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Zustand
- Lucide React
- Motion
- Express

## Generar un release distribuible

Para crear un paquete listo para distribuir (sin necesidad de Node.js para ejecutarlo):

```bash
npm run release
```

Esto genera una carpeta `release/` con:
- `dist/` — la aplicación compilada
- `iniciar-servidor.bat` — script de inicio para Windows (usa PowerShell)
- `iniciar-servidor.sh` — script de inicio para Linux/macOS (usa Python 3)
- `LEEME.txt` — instrucciones de uso

El usuario final solo necesita extraer el contenido y ejecutar el script correspondiente a su sistema operativo. No se requiere Node.js ni ninguna instalación adicional.

## Licencia
Kora está licenciado bajo la Licencia Apache 2.0. Ver el archivo [LICENSE](./LICENSE) para más detalles.

## Apoya apoya al creador
¿Te gusta mi proyecto? Invitame a un café

<a href="https://ko-fi.com/lorspi" target="_blank">
  <img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Ko-fi" />
</a>


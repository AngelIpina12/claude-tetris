---
description: Crea un git worktree en .trees/[nombre] y ejecuta ahí el requerimiento, aislado del código principal
argument-hint: <requerimiento a implementar>
---

# Requerimiento

<requerimiento>
$ARGUMENTS
</requerimiento>

Si el requerimiento está vacío, pregunta qué hay que hacer y no crees nada todavía.

# Pasos

## 1. Elegir el nombre

Deriva el nombre del requerimiento: kebab-case, en minúsculas, sin acentos ni eñes, de 2 a 4 palabras que describan el cambio (por ejemplo, `pausa-con-menu` o `fix-rotacion-pared`).

## 2. Crear el worktree

Desde la raíz del repositorio principal:

1. Revisa `git worktree list` y `git branch --list <nombre>`. Si el directorio `.trees/<nombre>` o la rama `<nombre>` ya existen, no los reutilices ni los borres: añade un sufijo (`-2`, `-3`, ...).
2. Comprueba que `.trees/` está ignorado (`git check-ignore -q .trees/`). Si no lo está, añádelo a `.gitignore`.
3. Ejecuta `git worktree add .trees/<nombre>`. Esto crea la rama `<nombre>` a partir del `HEAD` actual.

El worktree solo contiene lo que está en commits. Si `git status` muestra cambios sin commitear en el código principal, avisa de que no estarán en el worktree; no los copies, ni hagas stash ni commit por tu cuenta.

## 3. Ejecutar el requerimiento en un subagente

Lanza un subagente `general-purpose` con la herramienta Agent, en segundo plano y **sin** el parámetro `isolation` (el worktree ya está creado). Su prompt debe ser autosuficiente e incluir:

- El requerimiento completo, tal como se escribió, y el contexto de esta conversación que haga falta para entenderlo.
- La ruta absoluta del worktree.
- Estas reglas:
  - Leer, editar y ejecutar únicamente dentro del worktree, usando rutas absolutas (entre comillas, porque pueden tener espacios). No tocar ningún archivo del código principal ni de otros worktrees.
  - Seguir el `CLAUDE.md` del worktree.
  - No hacer commit, push ni merge salvo que el requerimiento lo pida.
  - Verificar el resultado. Si necesita un servidor local, usar un puerto libre y detenerlo al terminar.
  - Al finalizar, informar qué cambió, cómo lo verificó y qué quedó pendiente.

## 4. Informar

Nada más lanzarlo, indica el nombre elegido, la ruta del worktree y la rama, y que el trabajo está en marcha.

Cuando el subagente termine, comprueba con `git -C ".trees/<nombre>" status` y `git -C ".trees/<nombre>" diff --stat` qué cambió realmente, y resume el resultado. Incluye cómo probarlo (`python3 -m http.server <puerto> --directory ".trees/<nombre>"`).

No fusiones la rama ni elimines el worktree sin que se te pida.

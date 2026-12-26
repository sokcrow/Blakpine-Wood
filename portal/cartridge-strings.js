export const C = Object.freeze({
 previewUnavailable:'Abre el mapa en el editor y utiliza su botón Probar 3D.',
  dndPreviewUnavailable:'Este mapa se puede editar, pero la vista jugable de DnD todavía no está disponible.',
 leaveUnsaved:'Hay cartuchos con cambios sin exportar o con errores de recuperación. ¿Cerrar sesión y descartar las copias de trabajo en memoria? Las recuperaciones que sí se guardaron seguirán en este navegador.',
 title:'Tus mapas', intro:'Los mapas de esta partida viven en este aparato. Descárgalos para abrirlos en otro con tu misma cuenta.',
 create:'Empezar mis mapas', open:'Abrir un archivo de mapas', add:'Hacer un mapa', importMap:'Traer un mapa suelto',
 edit:'Editar', rename:'Cambiar nombre', save:'Guardar mapa en cartucho de trabajo', close:'Volver a la biblioteca',
 export:'Descargar mis mapas', empty:'Todavía no hay mapas. Haz el primero.', name:'Nombre del mapa', defaultName:'Mapa nuevo',
 unsaved:'Hay cambios sin descargar.', backed:'Cartucho sin cambios desde la última apertura o solicitud de exportación.',
 download:'Tus mapas se están descargando. Revisa que el archivo haya quedado en tu aparato.',
 working:'Mapa guardado en el cartucho de trabajo. Todavía debes exportar el archivo.',
 replace:'¿Cambiar los mapas que tienes abiertos por estos? Descarga antes los que quieras conservar.',
 overwrite:'¿Guardar los cambios en este mapa? Se actualizará únicamente el mapa seleccionado.',
 loading:'Preparando el editor existente…', error:'No se pudo completar la operación. El cartucho actual se conserva. ',
 invalid:'Archivo o mapa incompatible, corrupto o demasiado grande para la memoria disponible.',
 access:'Ya no tienes permiso para ver estos mapas: son de quien dirige la partida.',
 editorError:'No se pudo preparar el editor. El cartucho de trabajo permanece guardado.',
 editorErrorDetail:'Código del error: ',editorErrorUnknown:'No disponible. Consulta la consola.',
 recovery:'Guardado en este aparato', exported:'Cartucho exportado a archivo',
 noStorage:'No se pudo guardar la recuperación local. Exporta el cartucho ahora. ',
 newer:'Existe una recuperación local diferente y más reciente o con una revisión en conflicto. ¿Quieres recuperarla? Cancelar conserva el archivo abierto.',
 recover:'Recuperar lo último guardado', persistence:'Pedir que el navegador no los borre',
 persistentYes:'El navegador concedió persistencia; conserva también una copia exportada.',
 persistentNo:'El navegador no garantizó persistencia. Conserva una copia exportada.',
 recoveryNone:'No hay una instantánea válida para esta cuenta y campaña.',
 recoveryDiscard:'La instantánea más reciente no es válida; se ofrece su predecesora validada.',
 recoveryFailed:'No se pudo validar la recuperación. El archivo abierto se conserva.',
 fileExtension:'Selecciona un archivo .lumen.json.',
 revision:'Versión', maps:'mapas', editorDirty:'Cambios del editor pendientes de guardar en el cartucho.',
 localPending:'Guardando en este aparato…',
 workspaceLoading:'Abriendo el cartucho en el editor…',
 workspaceReady:'Mapa del cartucho abierto. Guarda y vuelve a la biblioteca desde Proyecto.',
 workspaceSaved:'Mapa guardado. Conserva también una copia exportada del cartucho.',
});
export function cartridgeError(error,fallback=C.invalid) {
 if (/^RECOVERY_/.test(error?.code || error?.message || '')) return C.noStorage+recoveryError(error);
 if (/ACCESS|IDENTITY/.test(error?.message || '')) return C.access;
 if (/MAP_VALIDATOR|EDITOR/.test(error?.message || '')) return C.editorError;
 return fallback;
}

export function recoveryError(error) {
 const code=error?.code||error?.message||'';
 return /QUOTA/.test(code)?'Se agotó la cuota del navegador.':
 /CONFLICT/.test(code)?'Otra pestaña guardó una revisión distinta. Exporta tu copia antes de abrir una recuperación.':
 /PERMISSION/.test(code)?'El navegador denegó el acceso al almacenamiento.':
 /BLOCKED/.test(code)?'Otra pestaña bloquea la apertura del almacenamiento.':
 'El almacenamiento del navegador no está disponible.';
}

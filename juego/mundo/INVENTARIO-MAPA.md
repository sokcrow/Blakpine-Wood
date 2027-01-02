# Cambio de mapa: inventario

## Borrado (etapa 1, nadie lo cargaba)
Con sus pruebas en `tools/`: atlas-hex-content-policy, atlas-hidden-candidate-native, atlas-lake-*-pilot (4), atlas-river-access-native, eirden-villa-source-plan, generated-region-owner-manifest, hamlet-site-plan, hex-coverage, hex-hamlets-native, hex-procedural-native, hidden-hamlet-probability, region-structure-capability, settlement-policy, villa-compact-loop-plan, villa-servicios-native, villa-short-extension-plan, composicion-ecologica, cuartel.

## Se reemplaza (el juego lo carga; se borra al final)
- Mapa de viaje: hex, atlas-terreno, atlas-carga, atlas3d, hex-overlay, hex-miniatura, hex-proveedor, hex-session.
- Base del terreno: hex-local-exploration, hex-local-play, hex-local-calibration, hex-owner-grid-native, hex-native-owner-window, atlas-local-source, atlas-ecology-policy, atlas-river-pilot, atlas-river-owner-pilot, atlas-settlement-population.
- Terreno y pueblos viejos: bosque-procedural-native, bosque-templado-alto, bioma-exterior, tramo, ruinas-procedural-native, eirden-ruin-native, hamlet-procedural-native, villa-procedural-native, procedural-rehearsal-native, fh-astra-hamlet-family-native-spec, native-raw-threshold (lo usa lugar.js: revisar).

## Se queda (cambia solo su base)
hex-escena y hex-lugares (y por ahí las cuevas).

## Se queda
poblado*, aldea, casas, parques, murallas, gremios, drenaje, cuevas, bestias*, encuentros, villa (datos), eirden, campo-vision, silueta.

## No se toca
`data/worlds/eirden/` y los datos de Eirden (`assets/`, `rules/`).

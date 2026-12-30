# Samsung TV Browser TEST 0.1.0

Experimental TizenBrew module derived from [TizenPortal 1120](https://github.com/axelnanol/tizenportal/tree/1120) by Alex Nolan. Independent project, unaffiliated with Samsung. MIT license.

## Prueba en el televisor

Una vez publicado el módulo y habilitado GitHub Pages, agrega Alumarket/SamsungTVBrowser como módulo GitHub en TizenBrew. Conserva el original. Abre Samsung TV Browser TEST y crea una tarjeta nueva con Ad Blocker. Usa la misma tarjeta para entrar al sitio. Pulsa una vez el botón azul en la portada y busca [TV TEST] profile=adblock source=launch. Abre una página interna en el mismo origen y comprueba profile=adblock source=session y [AdBlock]: Activated. Si aparece fallback, apunta el resultado. Evita compartir direcciones privadas en los registros.

La prueba verifica la persistencia del perfil. No incorpora nuevos filtros. Para volver al original abre TizenPortal en TizenBrew.

## Build

Use Node 24. Run npm ci --ignore-scripts, node session-regression.mjs and npm run build. The compiled module is in dist. Keep package.json at the repository root.

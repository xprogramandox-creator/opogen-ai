# CSP Report-Only de la landing estática

## Qué hace

Las rutas exactas de la landing:

```text
/es  /en  /fr  /de  /it  /pt
```

reciben una `Content-Security-Policy-Report-Only` con hashes SHA-256 de los scripts inline del HTML estático generado en build. No reciben la CSP enforcing con nonce.

El resto de la aplicación mantiene la CSP enforcing con nonce y no se ve afectada.

La CSP de landing incluye:

```text
report-uri /api/csp-report
```

El endpoint `/api/csp-report` recibe los informes, los registra con el prefijo `[CSP Report-Only]` y responde `204`.

## Revisar los informes en Coolify

Los informes aparecen en los logs de runtime del contenedor de la aplicación, no en los logs del build:

1. Entrar en Coolify.
2. Abrir el proyecto y el recurso de la aplicación OpoGen.
3. Ir a **Logs** y seleccionar los logs de runtime del contenedor.
4. Buscar:

```text
[CSP Report-Only]
```

Si se está en la terminal del servidor, también se puede consultar el contenedor:

```bash
docker logs --since 24h <nombre-o-id-del-contenedor> 2>&1 | grep "CSP Report-Only"
```

Cada línea contiene el JSON del navegador. Los campos relevantes son:

```text
violated-directive
effective-directive
blocked-uri
document-uri
script-sample
disposition   -> "report" para Report-Only
```

## Qué hacer si hay violaciones

1. Confirmar que el informe viene de una ruta de landing (`/es`, `/en`, `/fr`, `/de`, `/it`, `/pt`) y no de una subruta.
2. Si es un script inline:
   - comprobar que aparece en el HTML estático actual;
   - verificar que el hash SHA-256 se ha extraído correctamente;
   - reconstruir y volver a desplegar. Los hashes se recalculan en runtime leyendo `.next/server/app/<locale>.html` (o la copia standalone), por lo que no hay que editar hashes a mano.
3. Si es un script externo:
   - revisar si debería estar permitido por `'self'`;
   - si está en un dominio/CDN externo, añadirlo de forma explícita a `script-src` y documentar la decisión;
   - no añadir `'unsafe-inline'` sin revisión.
4. Si es `style-src`, `img-src`, `connect-src`, `font-src` o `frame-src`:
   - identificar el recurso concreto;
   - corregir solo la directiva afectada;
   - volver a validar en local antes de cambiar nada.
5. Si el informe no se puede reproducir:
   - revisar si viene de un build antiguo en caché;
   - comprobar que el contenedor desplegado tiene el HTML estático actual.

No pasar a `Content-Security-Policy` enforcing hasta haber revisado un periodo suficiente de informes y haber validado en local la política resultante.

## Comprobación en producción

Con la landing desplegada:

```bash
curl -sI https://opogenai.com/es | grep -i "content-security-policy"
```

Debe aparecer `Content-Security-Policy-Report-Only` y no `Content-Security-Policy` enforcing.

Para una subruta:

```bash
curl -sI https://opogenai.com/es/premium | grep -i "content-security-policy"
```

Debe seguir apareciendo la CSP enforcing con nonce.

El endpoint se puede comprobar con un POST de prueba:

```bash
curl -i -X POST https://opogenai.com/api/csp-report \
  -H "Content-Type: application/csp-report" \
  -d '{"csp-report":{"document-uri":"https://opogenai.com/es","violated-directive":"script-src-elem","blocked-uri":"inline"}}'
```

Debe responder `204`; el informe aparece en los logs de runtime.

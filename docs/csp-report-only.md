# CSP enforcing de la landing estática

## Qué hace

Las rutas exactas de la landing:

```text
/es  /en  /fr  /de  /it  /pt
```

reciben una `Content-Security-Policy` en modo **enforcing**, con los hashes
SHA-256 de los scripts inline del HTML estático generado en build. No usan la
CSP con nonce de las rutas dinámicas.

El resto de la aplicación mantiene la CSP enforcing con nonce y no se ve
afectada.

La CSP de la landing mantiene exactamente la misma política que tenía en
Report-Only, incluida la directiva:

```text
report-uri /api/csp-report
```

El endpoint `/api/csp-report` sigue recibiendo informes de violaciones, los
registra en los logs con el prefijo `[CSP]` y responde `204`. Está limitado a
60 peticiones por minuto por IP; al superar el límite responde `429` con
`Retry-After` y no sigue escribiendo informes en los logs. El límite es en
memoria (suficiente para una instancia); si se escala a varias réplicas hará
falta un almacén compartido.

## Los hashes SHA-256 se calculan en runtime

No hay hashes escritos a mano. Al arrancar la aplicación, `hashesLanding()`
lee el HTML estático de cada idioma desde `.next/server/app/<locale>.html` o
desde la copia standalone y extrae los hashes de sus scripts inline. Por eso:

- Un build nuevo genera HTML nuevo y recalcula automáticamente los hashes.
- Si se añaden scripts inline nuevos a la landing y no se reconstruye y
  despliega, la CSP enforcing los bloqueará.
- Tras modificar scripts inline de la landing hay que ejecutar el build y
  volver a desplegar; no basta con editar el código del proxy.

## Revisar los informes en Coolify

Los informes de violaciones aparecen en los logs de runtime del contenedor de
la aplicación, no en los logs del build:

1. Entrar en Coolify.
2. Abrir el proyecto y el recurso de la aplicación OpoGen.
3. Ir a **Logs** y seleccionar los logs de runtime del contenedor.
4. Buscar:

```text
[CSP]
```

Si se está en la terminal del servidor, también se puede consultar el
contenedor:

```bash
docker logs --since 24h <nombre-o-id-del-contenedor> 2>&1 | grep "\[CSP\]"
```

Cada línea contiene el JSON del navegador. Los campos relevantes son:

```text
violated-directive
effective-directive
blocked-uri
document-uri
script-sample
disposition
```

En una landing con CSP enforcing, una violación de script tendrá normalmente
`disposition: "enforce"`.

## Qué hacer si hay violaciones

1. Confirmar que el informe viene de una ruta de landing (`/es`, `/en`,
   `/fr`, `/de`, `/it`, `/pt`) y no de una subruta.
2. Si es un script inline:
   - comprobar que aparece en el HTML estático actual;
   - verificar que el hash SHA-256 se ha extraído correctamente;
   - reconstruir y volver a desplegar. Los hashes se recalculan en runtime
     leyendo `.next/server/app/<locale>.html` (o la copia standalone), por lo
     que no hay que editar hashes a mano.
3. Si es un script externo:
   - revisar si debería estar permitido por `'self'`;
   - si está en un dominio/CDN externo, añadirlo de forma explícita a
     `script-src` y documentar la decisión;
   - no añadir `'unsafe-inline'` sin revisión.
4. Si es `style-src`, `img-src`, `connect-src`, `font-src` o `frame-src`:
   - identificar el recurso concreto;
   - corregir solo la directiva afectada;
   - volver a validar en local antes de cambiar nada.
5. Si el informe no se puede reproducir:
   - revisar si viene de un build antiguo en caché;
   - comprobar que el contenedor desplegado tiene el HTML estático actual.

## Comprobación en producción

Con la landing desplegada:

```bash
curl -sI https://opogenai.com/es | grep -i "content-security-policy"
```

Debe aparecer `content-security-policy` con hashes SHA-256 y
`report-uri /api/csp-report`. No debe aparecer
`Content-Security-Policy-Report-Only`.

Para una subruta dinámica:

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

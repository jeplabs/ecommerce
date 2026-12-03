# Guía de Schedulers, Optimización y Logging Multipaís (GT / CL)

Esta guía documenta cómo funcionan las tareas programadas (`@Scheduled`) del backend, cómo ajustar sus intervalos en desarrollo o producción y cómo está estructurado el logging separado por país y pasarela de pago.

---

## 1. Inventario de Schedulers del Backend

| Scheduler | Responsabilidad | Frecuencia por defecto | Perfil activo | Propiedad para activar/desactivar |
| :--- | :--- | :--- | :--- | :--- |
| `CarritoScheduler.procesarCarritos()` | Envía avisos de carrito por expirar y marca carritos vencidos (`EXPIRADO`, soft-expire) | Cada `5 min` (`PT5M`), delay inicial `30s` (`PT30S`) | `gt` y `cl` | `api.carrito.scheduler.enabled` (`true`) |
| `CarritoScheduler.purgarCarritosAntiguos()` | Purga física de ítems y carritos `EXPIRADO`/`ABANDONADO` mayores a 30 días | Diario a las `03:00 AM` (`0 0 3 * * *`) | `gt` y `cl` | `api.carrito.scheduler.enabled` (`true`) |
| `OrdenExpiracionScheduler` | Cancela órdenes `PENDIENTE` vencidas, devuelve stock y anula transacciones QPayPro `PENDIENTE` | Cada `5 min` (`300000 ms`), delay inicial `2 min` (`120000 ms`) | `gt` y `cl` | `api.orden.scheduler.enabled` (`true`) |
| `WebpayReconciliacionScheduler` | Reconcilia con Transbank transacciones Webpay `INICIADA` (>15 min) | Cada `15 min` (`PT15M`), delay inicial `1 min` (`PT1M`) | **Solo `cl`** | `api.webpay.scheduler.enabled` (`false` en `gt`, `true` en `cl`) |
| `RefreshTokenScheduler` | Purga física nocturna de Refresh Tokens expirados/revocados (>30 días) | Diario a las `03:30 AM` (`0 30 3 * * *`) | `gt` y `cl` | Cron configurable en `api.security.refresh-purge-cron` |

> **Nota sobre QPayPro (Guatemala)**: QPayPro no requiere un scheduler dedicado de reconciliación remota porque opera mediante Hosted Page + `x_relay_url`. Cuando una orden expira por inactividad (10 min), `OrdenExpiracionScheduler` llama a `OrdenService.expiracionAutomatica()`, que cancela la orden, devuelve el stock y marca como `ANULADA` cualquier transacción `PENDIENTE` en `qpaypro_transacciones`.

---

## 2. Cómo cambiar tiempos del `CarritoScheduler` en desarrollo

El carrito usa **expiración perezosa (*lazy expiration*)** en `CarritoService`: ningún cliente puede comprar con un carrito vencido aunque el scheduler aún no haya pasado. El scheduler solo se encarga de los emails de aviso y la transición en segundo plano.

### Regla recomendada para los tiempos
Mantén `api.carrito.scheduler-intervalo` **≤ mitad de `api.carrito.notificacion-minutos-antes`**:
- **Producción**: `expiracion-minutos=60` (o más), `notificacion-minutos-antes=15`, `scheduler-intervalo=PT5M` o `PT10M`.
- **Desarrollo (pruebas rápidas de expiración)**: `expiracion-minutos=5`, `notificacion-minutos-antes=2`, `scheduler-intervalo=PT30S`.

### Formatos admitidos por Spring
- **Duración ISO-8601** (`scheduler-intervalo` y `scheduler-delay-inicial`):
  - `PT30S` = 30 segundos
  - `PT1M` = 1 minuto
  - `PT5M` = 5 minutos
  - `PT1H` = 1 hora
- **Expresión Cron de 6 campos** (`purge-cron`: `seg min hora dia mes diaSemana`):
  - `0 0 3 * * *` = todos los días a las 03:00 AM
  - `0 */5 * * * *` = cada 5 minutos (útil solo si necesitas probar la purga en local)

### 3 formas de cambiarlo sin tocar código Java
1. **En `backend/src/main/resources/application-dev.properties`** (local, ignorado por Git):
   ```properties
   api.carrito.scheduler.enabled=true
   api.carrito.expiracion-minutos=5
   api.carrito.notificacion-minutos-antes=2
   api.carrito.scheduler-intervalo=PT30S
   api.carrito.scheduler-delay-inicial=PT10S
   ```
2. **Por variables de entorno** (ideal para despliegues en Railway, Render, Docker o Cloud Run):
   ```powershell
   $env:CARRITO_SCHEDULER_INTERVALO="PT30S"
   $env:CARRITO_SCHEDULER_ENABLED="false"
   .\mvnw.cmd spring-boot:run
   ```
3. **Como argumento JVM al arrancar**:
   ```powershell
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.jvmArguments=-Dapi.carrito.scheduler-intervalo=PT30S"
   ```

---

## 3. Logging: SQL de Hibernate y Separación por País / Pasarela

### Por qué `spring.jpa.show-sql=false` siempre
`spring.jpa.show-sql=true` escribe directamente a `System.out` (bloqueo sincronizado global de JVM, sin timestamps, sin niveles y sin control por Logback), lo que degrada rendimiento bajo alta carga y multiplica costos de ingesta de logs en cloud.

Si necesitas inspeccionar consultas SQL puntualmente en desarrollo, habilita **temporalmente** en tu `application-dev.properties` los loggers de SLF4J/Logback:

```properties
# Ver SQL generado (pasa por Logback con timestamp, hilo y pais)
logging.level.org.hibernate.SQL=DEBUG

# Opcional: ver los valores de los parametros (?)
logging.level.org.hibernate.orm.jdbc.bind=TRACE
```

### Separación automática por perfil de país (`logback-spring.xml`)
El archivo `backend/src/main/resources/logback-spring.xml` adapta el logging automáticamente según los perfiles activos:

- **Etiqueta de país en todas las líneas**: `[GT]` o `[CL]` (leída de `api.pais.codigo`), facilitando el filtrado en agregadores cloud (CloudWatch, Datadog, Grafana Loki, Railway, Render).
- **En desarrollo + Guatemala (`dev,gt`)**:
  - Consola (`STDOUT`) + archivo rotativo en `backend/logs/pagos-qpaypro-gt.log` (`10MB` por archivo, máximo `50MB`, 7 días).
  - `com.jeplabs.ecommerce.domain.pago.qpaypro=INFO`, `com.jeplabs.ecommerce.domain.pago.webpay=WARN`.
- **En desarrollo + Chile (`dev,cl`)**:
  - Consola (`STDOUT`) + archivo rotativo en `backend/logs/pagos-webpay-cl.log` (`10MB` por archivo, máximo `50MB`, 7 días).
  - `com.jeplabs.ecommerce.domain.pago.webpay=INFO`, `com.jeplabs.ecommerce.domain.pago.qpaypro=WARN`.
- **En producción (`prod,gt` / `prod,cl`)**:
  - **Exclusivamente `STDOUT`** (estándar *12-Factor App*, sin archivos locales que puedan llenar el disco del contenedor), con nivel raíz `INFO`, frameworks en `WARN` y etiqueta `[GT]` / `[CL]`.

---

## 4. Índices de PostgreSQL para Schedulers (`V1__init_schema.sql`)

Para evitar *Sequential Scans* en cada corrida periódica conforme crezcan las tablas, `V1__init_schema.sql` define los siguientes índices compuestos:
- `idx_carritos_estado_expira_at` sobre `carritos(estado, expira_at)`
- `idx_carritos_estado_actualizado_at` sobre `carritos(estado, actualizado_at)`
- `idx_ordenes_estado_creado_at` sobre `ordenes(estado, creado_at)`
- `idx_webpay_transacciones_estado_creado_at` sobre `webpay_transacciones(estado, creado_at)`
- `idx_qpaypro_transacciones_orden_estado` sobre `qpaypro_transacciones(orden_id, estado)`

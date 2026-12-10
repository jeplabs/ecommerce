package com.jeplabs.ecommerce.controller;

import com.jeplabs.ecommerce.domain.promocion.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/promociones")
@RequiredArgsConstructor
@Tag(name = "Promociones", description = "Gestión de campañas de descuento por fechas y rangos de fechas")
public class PromocionController {

    private final PromocionService service;

    @GetMapping
    @Operation(
            summary = "Listar promociones vigentes",
            description = "Público. Devuelve las promociones activas y vigentes en la fecha/hora actual."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Promociones vigentes retornadas exitosamente")
    })
    public ResponseEntity<List<DatosRespuestaPromocion>> listarVigentes() {
        return ResponseEntity.ok(service.listarVigentes());
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(
            summary = "Listar promociones (ADMIN)",
            description = "Solo ADMIN. Lista todas las promociones (vigentes, programadas, expiradas o inactivas)."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Listado administrativo de promociones"),
            @ApiResponse(responseCode = "403", description = "Acceso denegado")
    })
    public ResponseEntity<List<DatosRespuestaPromocion>> listarAdmin(
            @RequestParam(required = false) EstadoVigenciaPromocion estado) {
        return ResponseEntity.ok(service.listarAdmin(estado));
    }

    @GetMapping("/admin/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Obtener promoción por ID (ADMIN)", description = "Solo ADMIN.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Promoción encontrada"),
            @ApiResponse(responseCode = "404", description = "Promoción no encontrada"),
            @ApiResponse(responseCode = "403", description = "Acceso denegado")
    })
    public ResponseEntity<DatosRespuestaPromocion> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(service.buscarPorId(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Crear promoción (ADMIN)", description = "Solo ADMIN. Registra una nueva promoción por fecha o rango de fechas.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Promoción creada exitosamente"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "403", description = "Acceso denegado")
    })
    public ResponseEntity<DatosRespuestaPromocion> crear(
            @RequestBody @Valid DatosCrearPromocion datos) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.crear(datos));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Actualizar promoción (ADMIN)", description = "Solo ADMIN. Actualiza porcentaje, fechas, estado y productos/categorías asociados.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Promoción actualizada exitosamente"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "404", description = "Promoción no encontrada"),
            @ApiResponse(responseCode = "403", description = "Acceso denegado")
    })
    public ResponseEntity<DatosRespuestaPromocion> actualizar(
            @PathVariable Long id,
            @RequestBody @Valid DatosActualizarPromocion datos) {
        return ResponseEntity.ok(service.actualizar(id, datos));
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Alternar estado activo de la promoción (ADMIN)", description = "Solo ADMIN. Pausa o reactiva una promoción sin eliminarla.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Estado actualizado exitosamente"),
            @ApiResponse(responseCode = "404", description = "Promoción no encontrada"),
            @ApiResponse(responseCode = "403", description = "Acceso denegado")
    })
    public ResponseEntity<DatosRespuestaPromocion> toggleActivo(@PathVariable Long id) {
        return ResponseEntity.ok(service.toggleActivo(id));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Eliminar promoción (ADMIN)", description = "Solo ADMIN. Elimina físicamente una promoción.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Promoción eliminada"),
            @ApiResponse(responseCode = "404", description = "Promoción no encontrada"),
            @ApiResponse(responseCode = "403", description = "Acceso denegado")
    })
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}

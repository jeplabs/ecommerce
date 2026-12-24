package com.jeplabs.ecommerce.controller;

import com.jeplabs.ecommerce.domain.pago.*;
import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/pagos/promociones")
@RequiredArgsConstructor
@Tag(name = "Promociones por Medio de Pago", description = "Descuentos por método de pago (5A), ej. Transferencia Bancaria")
public class PromocionMedioPagoController {

    private final PromocionMedioPagoService service;

    @GetMapping
    @Operation(summary = "Listar promociones vigentes por medio de pago", description = "Público.")
    public ResponseEntity<List<DatosRespuestaPromocionMedioPago>> listarVigentes() {
        return ResponseEntity.ok(service.listarVigentes());
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Listar promociones por medio de pago (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<List<DatosRespuestaPromocionMedioPago>> listarAdmin(
            @RequestParam(required = false) EstadoVigenciaPromocion estado) {
        return ResponseEntity.ok(service.listarAdmin(estado));
    }

    @GetMapping("/admin/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Obtener promoción por medio de pago por ID (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPromocionMedioPago> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(service.buscarPorId(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Crear promoción por medio de pago (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPromocionMedioPago> crear(
            @RequestBody @Valid DatosCrearPromocionMedioPago datos) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.crear(datos));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Actualizar promoción por medio de pago (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPromocionMedioPago> actualizar(
            @PathVariable Long id,
            @RequestBody @Valid DatosActualizarPromocionMedioPago datos) {
        return ResponseEntity.ok(service.actualizar(id, datos));
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Alternar estado activo de promoción por medio de pago (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPromocionMedioPago> toggleActivo(@PathVariable Long id) {
        return ResponseEntity.ok(service.toggleActivo(id));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Eliminar promoción por medio de pago (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}

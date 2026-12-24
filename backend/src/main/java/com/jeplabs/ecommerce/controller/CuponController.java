package com.jeplabs.ecommerce.controller;

import com.jeplabs.ecommerce.domain.cupon.*;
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
@RequestMapping("/api/cupones")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Cupones y Reglas de Carrito", description = "Gestión administrativa de cupones (3A), primera compra / VIP (3C) y campañas de envío gratis (4B)")
public class CuponController {

    private final CuponService service;

    @GetMapping("/admin")
    @Operation(summary = "Listar cupones y reglas automáticas (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<List<DatosRespuestaCupon>> listarAdmin(
            @RequestParam(required = false) EstadoVigenciaPromocion estado) {
        return ResponseEntity.ok(service.listarAdmin(estado));
    }

    @GetMapping("/admin/{id}")
    @Operation(summary = "Obtener cupón por ID (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaCupon> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(service.buscarPorId(id));
    }

    @PostMapping
    @Operation(summary = "Crear cupón o regla automática de carrito (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaCupon> crear(@RequestBody @Valid DatosCrearCupon datos) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.crear(datos));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Actualizar cupón o regla automática (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaCupon> actualizar(
            @PathVariable Long id,
            @RequestBody @Valid DatosActualizarCupon datos) {
        return ResponseEntity.ok(service.actualizar(id, datos));
    }

    @PatchMapping("/{id}/estado")
    @Operation(summary = "Alternar estado activo del cupón (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaCupon> toggleActivo(@PathVariable Long id) {
        return ResponseEntity.ok(service.toggleActivo(id));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar cupón o regla automática (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}

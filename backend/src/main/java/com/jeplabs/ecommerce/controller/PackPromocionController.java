package com.jeplabs.ecommerce.controller;

import com.jeplabs.ecommerce.domain.pack.*;
import com.jeplabs.ecommerce.domain.promocion.EstadoVigenciaPromocion;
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
@RequestMapping("/api/packs")
@RequiredArgsConstructor
@Tag(name = "Packs y Kits", description = "Packs predeterminados virtuales (2C) con stock dinámico compartido")
public class PackPromocionController {

    private final PackPromocionService service;

    @GetMapping
    @Operation(
            summary = "Listar packs vigentes",
            description = "Público. Devuelve los packs predeterminados activos y vigentes en la moneda activa con stock disponible calculado en vivo."
    )
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Packs vigentes retornados exitosamente")
    })
    public ResponseEntity<List<DatosRespuestaPackPromocion>> listarVigentes() {
        return ResponseEntity.ok(service.listarVigentes());
    }

    @GetMapping("/producto/{productoId}")
    @Operation(
            summary = "Listar packs vigentes donde participa un producto",
            description = "Público. Ideal para mostrar sugerencias 'Cómpralo en Pack y ahorra' en la ficha de detalle del producto."
    )
    public ResponseEntity<List<DatosRespuestaPackPromocion>> listarPorProducto(@PathVariable Long productoId) {
        return ResponseEntity.ok(service.listarVigentesPorProducto(productoId));
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Listar packs (ADMIN)", description = "Solo ADMIN. Lista todos los packs con filtro opcional de vigencia.")
    public ResponseEntity<List<DatosRespuestaPackPromocion>> listarAdmin(
            @RequestParam(required = false) EstadoVigenciaPromocion estado) {
        return ResponseEntity.ok(service.listarAdmin(estado));
    }

    @GetMapping("/admin/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Obtener pack por ID (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPackPromocion> buscarPorId(@PathVariable Long id) {
        return ResponseEntity.ok(service.buscarPorId(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Crear pack predeterminado (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPackPromocion> crear(
            @RequestBody @Valid DatosCrearPackPromocion datos) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.crear(datos));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Actualizar pack predeterminado (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPackPromocion> actualizar(
            @PathVariable Long id,
            @RequestBody @Valid DatosActualizarPackPromocion datos) {
        return ResponseEntity.ok(service.actualizar(id, datos));
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Alternar estado activo del pack (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<DatosRespuestaPackPromocion> toggleActivo(@PathVariable Long id) {
        return ResponseEntity.ok(service.toggleActivo(id));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Eliminar pack predeterminado (ADMIN)", description = "Solo ADMIN.")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}

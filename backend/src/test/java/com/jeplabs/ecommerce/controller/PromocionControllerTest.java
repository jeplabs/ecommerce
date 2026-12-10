package com.jeplabs.ecommerce.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jeplabs.ecommerce.domain.promocion.*;
import com.jeplabs.ecommerce.infra.security.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Tests de PromocionController")
class PromocionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @MockitoBean
    private PromocionService promocionService;

    @MockitoBean
    private TokenService tokenService;

    @MockitoBean
    private UsuarioDetailsService usuarioDetailsService;

    @MockitoBean
    private JwtAuthenticationEntryPoint authenticationEntryPoint;

    @MockitoBean
    private JwtAccessDeniedHandler accessDeniedHandler;

    private DatosRespuestaPromocion promoRespuesta;

    @BeforeEach
    void setUp() {
        LocalDateTime ahora = LocalDateTime.of(2026, 12, 10, 12, 0);
        promoRespuesta = new DatosRespuestaPromocion(
                1L,
                "Black Friday",
                "Ofertas especiales",
                new BigDecimal("20.00"),
                ahora.minusDays(1),
                ahora.plusDays(2),
                true,
                EstadoVigenciaPromocion.VIGENTE,
                List.of(new DatosRespuestaPromocion.DatosProductoPromocion(1L, "SKU-001", "Laptop Pro")),
                List.of(),
                ahora.minusDays(2),
                ahora.minusDays(2)
        );
    }

    @Test
    @DisplayName("GET /api/promociones es público y retorna promociones vigentes")
    void listarVigentes_publico_retorna200() throws Exception {
        when(promocionService.listarVigentes()).thenReturn(List.of(promoRespuesta));

        mockMvc.perform(get("/api/promociones"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Black Friday"))
                .andExpect(jsonPath("$[0].porcentajeDescuento").value(20.00));
    }

    @Test
    @WithMockUser(roles = "CUSTOMER")
    @DisplayName("CUSTOMER no puede acceder a /api/promociones/admin (403)")
    void listarAdmin_comoCustomer_retorna403() throws Exception {
        mockMvc.perform(get("/api/promociones/admin"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    @DisplayName("ADMIN puede crear una promoción (201)")
    void crear_comoAdmin_retorna201() throws Exception {
        LocalDateTime inicio = LocalDateTime.of(2026, 12, 10, 0, 0);
        LocalDateTime fin = LocalDateTime.of(2026, 12, 15, 23, 59);
        DatosCrearPromocion body = new DatosCrearPromocion(
                "Black Friday", "Ofertas especiales",
                new BigDecimal("20.00"), inicio, fin, true, List.of(1L), List.of()
        );
        when(promocionService.crear(any(DatosCrearPromocion.class))).thenReturn(promoRespuesta);

        mockMvc.perform(post("/api/promociones")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.estadoVigencia").value("VIGENTE"));
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    @DisplayName("ADMIN recibe 400 cuando el porcentaje es inválido")
    void crear_porcentajeInvalido_retorna400() throws Exception {
        LocalDateTime inicio = LocalDateTime.of(2026, 12, 10, 0, 0);
        LocalDateTime fin = LocalDateTime.of(2026, 12, 15, 23, 59);
        DatosCrearPromocion body = new DatosCrearPromocion(
                "Inválida", null,
                new BigDecimal("0.00"), inicio, fin, true, List.of(1L), List.of()
        );

        mockMvc.perform(post("/api/promociones")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.porcentajeDescuento").exists());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    @DisplayName("ADMIN puede actualizar, alternar estado y eliminar una promoción")
    void mutacionesAdmin_retornanEstadosCorrectos() throws Exception {
        LocalDateTime inicio = LocalDateTime.of(2026, 12, 10, 0, 0);
        LocalDateTime fin = LocalDateTime.of(2026, 12, 15, 23, 59);
        DatosActualizarPromocion updateBody = new DatosActualizarPromocion(
                "Black Friday", "Ofertas especiales",
                new BigDecimal("20.00"), inicio, fin, true, List.of(1L), List.of()
        );

        when(promocionService.actualizar(eq(1L), any(DatosActualizarPromocion.class))).thenReturn(promoRespuesta);
        when(promocionService.toggleActivo(1L)).thenReturn(promoRespuesta);
        doNothing().when(promocionService).eliminar(1L);

        mockMvc.perform(put("/api/promociones/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateBody)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1));

        mockMvc.perform(patch("/api/promociones/1/estado"))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/promociones/1"))
                .andExpect(status().isNoContent());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    @DisplayName("GET /api/promociones/admin/{id} retorna 404 si no existe")
    void buscarPorId_inexistente_retorna404() throws Exception {
        when(promocionService.buscarPorId(999L)).thenThrow(new NoSuchElementException("Promoción no encontrada"));

        mockMvc.perform(get("/api/promociones/admin/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Promoción no encontrada"));
    }
}

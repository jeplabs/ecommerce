package com.jeplabs.ecommerce.controller;

import com.jeplabs.ecommerce.domain.carrito.CarritoService;
import com.jeplabs.ecommerce.domain.carrito.DatosExpiracionCarrito;
import com.jeplabs.ecommerce.domain.carrito.DatosRespuestaCarrito;
import com.jeplabs.ecommerce.infra.security.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("Tests de CarritoController")
class CarritoControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CarritoService carritoService;

    @MockitoBean
    private TokenService tokenService;

    @MockitoBean
    private UsuarioDetailsService usuarioDetailsService;

    @MockitoBean
    private JwtAuthenticationEntryPoint authenticationEntryPoint;

    @MockitoBean
    private JwtAccessDeniedHandler accessDeniedHandler;

    @TestConfiguration
    @EnableMethodSecurity
    static class TestSecurityConfig {
        @Bean
        SecurityFilterChain testSecurityFilterChain(HttpSecurity http) throws Exception {
            return http
                    .csrf(csrf -> csrf.disable())
                    .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                    .authorizeHttpRequests(req -> req.anyRequest().authenticated())
                    .build();
        }
    }

    @Nested
    @DisplayName("Control de acceso por rol (solo ROLE_CUSTOMER)")
    class ControlDeAccesoTests {

        @Test
        @WithMockUser(username = "cliente@example.com", roles = "CUSTOMER")
        @DisplayName("HTTP 200 al consultar carrito como CUSTOMER")
        void verCarrito_comoCustomer_retorna200() throws Exception {
            DatosRespuestaCarrito vacio = DatosRespuestaCarrito.vacio(
                    DatosExpiracionCarrito.sinCarritoActivo(30L, 10L, false)
            );
            when(carritoService.verOCrearCarrito("cliente@example.com")).thenReturn(vacio);

            mockMvc.perform(get("/api/carrito"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.estado").value("ACTIVO"))
                    .andExpect(jsonPath("$.totalItems").value(0));
        }

        @Test
        @WithMockUser(username = "admin@example.com", roles = "ADMIN")
        @DisplayName("HTTP 403 al consultar GET /api/carrito como ADMIN")
        void verCarrito_comoAdmin_retorna403() throws Exception {
            mockMvc.perform(get("/api/carrito"))
                    .andExpect(status().isForbidden());

            verifyNoInteractions(carritoService);
        }

        @Test
        @WithMockUser(username = "admin@example.com", roles = "ADMIN")
        @DisplayName("HTTP 403 al intentar agregar producto POST /api/carrito/items como ADMIN")
        void agregarItem_comoAdmin_retorna403() throws Exception {
            mockMvc.perform(post("/api/carrito/items")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productoId\":1,\"cantidad\":1}"))
                    .andExpect(status().isForbidden());

            verifyNoInteractions(carritoService);
        }

        @Test
        @WithMockUser(username = "admin@example.com", roles = "ADMIN")
        @DisplayName("HTTP 403 al intentar restaurar carrito POST /api/carrito/restaurar como ADMIN")
        void restaurarCarrito_comoAdmin_retorna403() throws Exception {
            mockMvc.perform(post("/api/carrito/restaurar"))
                    .andExpect(status().isForbidden());

            verifyNoInteractions(carritoService);
        }
    }
}

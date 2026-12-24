package com.jeplabs.ecommerce.infra.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.*;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

// Configura Spring Security
// Desabilita CSRF (innecesario en APIs stateless
// Define que las sesiones no se guardan en servidor
// Indica cuáles endpoints son públicas y cuáles requieren autentificacion
// Las direcciones que aparecen allí son públicas no requieren token ni admin.
// Declara BCryptPasswordEncoder como bean para que Spring pueda inyectarlo
// Declara Authentication Manager como la encargada de validar la credenciales.
@Configuration
@EnableWebSecurity
@EnableMethodSecurity   // habilita @PreAuthorize
@RequiredArgsConstructor
public class SecurityConfigurations {

    private final FiltroSeguridad filtroSeguridad; // Registra el filtro
    private final JwtAuthenticationEntryPoint authenticationEntryPoint; //
    private final JwtAccessDeniedHandler accessDeniedHandler;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(headers -> headers
                        .contentTypeOptions(Customizer.withDefaults())
                        .frameOptions(HeadersConfigurer.FrameOptionsConfig::deny)
                        .cacheControl(Customizer.withDefaults())
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .maxAgeInSeconds(31536000)
                        )
                )
                .authorizeHttpRequests(req -> req
                        .requestMatchers(HttpMethod.POST, "/api/auth/register").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/refresh").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/logout").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/forgot-password").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/reset-password").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/categorias/**").permitAll() // ← público
                        .requestMatchers(HttpMethod.GET, "/api/productos/**").permitAll() // ← público
                        .requestMatchers(HttpMethod.GET, "/api/banco").permitAll() // ← nuevo
                        .requestMatchers(HttpMethod.GET, "/api/sucursales").permitAll() // ← sucursales públicas para checkout
                        .requestMatchers(HttpMethod.GET, "/api/pagos/metodos").permitAll() // ← nuevo
                        .requestMatchers(HttpMethod.GET, "/api/config").permitAll() // ← nuevo
                        .requestMatchers(HttpMethod.GET, "/api/banners").permitAll() // ← banners públicos del Home
                        .requestMatchers(HttpMethod.GET, "/api/promociones").permitAll() // ← promociones vigentes públicas
                        .requestMatchers(HttpMethod.GET, "/api/packs").permitAll() // ← packs predeterminados públicos (2C)
                        .requestMatchers(HttpMethod.GET, "/api/packs/producto/**").permitAll() // ← packs por producto públicos
                        .requestMatchers(HttpMethod.GET, "/api/pagos/promociones").permitAll() // ← promociones por medio de pago públicas (5A)
                        .requestMatchers(HttpMethod.GET, "/api/envio/opciones").permitAll() // ← opciones de envío públicas para checkout
                        .requestMatchers("/api/usuarios/perfil").authenticated()
                        .requestMatchers("/swagger-ui.html").permitAll()
                        .requestMatchers("/swagger-ui/**").permitAll()
                        .requestMatchers("/v3/api-docs/**").permitAll()
                        .requestMatchers("/swagger-ui/index.html").permitAll()
                        .requestMatchers("/uploads/**").permitAll()
                        // Confirmar y webhook son públicos porque Transbank los llama sin token JWT
                        .requestMatchers("/api/pagos/webpay/confirmar").permitAll()
                        .requestMatchers("/api/pagos/webpay/webhook").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/pagos/webpay/estado/**").permitAll()
                        .requestMatchers("/api/pagos/qpaypro/retorno").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/pagos/qpaypro/estado/**").permitAll()
                        // Iniciar requiere autenticación (ya cubierto por anyRequest().authenticated())
                        //.requestMatchers(HttpMethod.GET, "/api/auth/usuarios").permitAll()
                        .anyRequest().authenticated()
                )
                // Maneja los Handlers JwtAccessDenied y AuthenticationsEntryPoint
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authenticationEntryPoint) // ← nuevo
                        .accessDeniedHandler(accessDeniedHandler)           // ← nuevo
                )
                .addFilterBefore(filtroSeguridad, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}

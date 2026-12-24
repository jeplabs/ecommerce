package com.jeplabs.ecommerce.domain.cupon;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CuponRedencionRepository extends JpaRepository<CuponRedencion, Long> {

    long countByCuponIdAndUsuarioIdAndEstado(Long cuponId, Long usuarioId, EstadoRedencionCupon estado);

    List<CuponRedencion> findAllByOrdenIdAndEstado(Long ordenId, EstadoRedencionCupon estado);
}

package com.chemiconsult.repository;

import com.chemiconsult.entity.PlantillaDE;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PlantillaRepository extends JpaRepository<PlantillaDE, Long> {
    List<PlantillaDE> findByActivoTrue();

    @Query("SELECT DISTINCT p FROM PlantillaDE p LEFT JOIN FETCH p.parametros pr LEFT JOIN FETCH pr.responsable WHERE p.activo = true")
    List<PlantillaDE> findByActivoTrueWithParametros();

    @Query("SELECT DISTINCT p FROM PlantillaDE p LEFT JOIN FETCH p.parametros pr LEFT JOIN FETCH pr.responsable")
    List<PlantillaDE> findAllWithParametros();

    @Override
    @EntityGraph(attributePaths = {"parametros", "parametros.responsable"})
    Optional<PlantillaDE> findById(Long id);
}

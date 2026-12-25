package com.chemiconsult.repository;

import com.chemiconsult.entity.DocumentoDE;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DocumentoRepository extends JpaRepository<DocumentoDE, Long> {
    @EntityGraph(attributePaths = "categoria")
    List<DocumentoDE> findAllByOrderByCreatedDateDesc();

    @Override
    @EntityGraph(attributePaths = "categoria")
    Optional<DocumentoDE> findById(Long id);
}

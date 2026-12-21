package com.chemiconsult.to;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentoTO {
    private Long id;
    private String nombre;
    private String descripcion;
    private Long categoriaId;
    private String categoria;
    private String fechaVencimiento;
    private String estado;
    private String nombreArchivo;
    private String createdDate;
}

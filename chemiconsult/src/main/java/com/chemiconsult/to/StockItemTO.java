package com.chemiconsult.to;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockItemTO {

    private Long id;
    private String nombre;
    private String descripcion;
    private String categoria;
    private String nivel;
    private String observaciones;
    private Integer cantidadFrascos;
    private String ubicacion;
    private String identificacion;

}

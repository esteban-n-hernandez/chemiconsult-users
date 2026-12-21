package com.chemiconsult.to;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClienteSucursalTO {
    private Long id;
    private Long clienteId;
    private String nombre;
    private String direccion;
    private String localidad;
    private String provincia;
    private Boolean activo;
}
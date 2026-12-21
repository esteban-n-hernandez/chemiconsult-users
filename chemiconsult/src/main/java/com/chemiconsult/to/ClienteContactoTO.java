package com.chemiconsult.to;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClienteContactoTO {
    private Long id;
    private Long clienteId;
    private String nombre;
    private String email;
    private String telefono;
    private Boolean activo;
    private Boolean tieneUsuario;
    private List<Long> sucursalIds;
}
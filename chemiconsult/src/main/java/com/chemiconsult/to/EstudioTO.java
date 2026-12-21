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
public class EstudioTO {

    private Long id;
    private String cliente;
    private String tipo;
    private String estado;
    private Long userId;       // se sigue usando en la salida (listado), no en la entrada de alta
    private String userMail;
    private String createdDate;

    private String nroProtocolo;
    private String fechaIngreso;
    private String fechaEntrega;
    private String puntoMuestreo;
    private Long tipoMuestraId;
    private String tipoMuestraNombre;
    private Long clienteId;    // NUEVO — reemplaza a userId como entrada de alta
    private Long sucursalId;   // NUEVO — opcional
    private Long matrizId;
    private List<Long> resolucionDestinoIds;
    private String observaciones;
    private List<Long> parametrosIds;
    private Boolean tieneFactura;
}
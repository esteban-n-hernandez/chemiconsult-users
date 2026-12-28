package com.chemiconsult.controller;

import com.chemiconsult.entity.ClienteDE;
import com.chemiconsult.service.ClienteService;
import com.chemiconsult.to.AsignarUsuarioTO;
import com.chemiconsult.to.ClienteTO;
import lombok.extern.log4j.Log4j2;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Log4j2
@RestController
@RequestMapping("/api/clientes")
public class ClienteController {

    @Autowired
    public ClienteController(ClienteService clienteService) {
        this.clienteService = clienteService;
    }

    private final ClienteService clienteService;

    // GET /api/clientes - solo activos
    @GetMapping
    public List<ClienteDE> getClientes() {
        log.info("Obteniendo clientes activos");
        return clienteService.getClientes();
    }

    // GET /api/clientes/buscar?q=... - búsqueda live (max 10 resultados)
    @GetMapping("/buscar")
    public List<ClienteDE> buscar(@RequestParam String q) {
        return clienteService.buscar(q);
    }

    // GET /api/clientes/mi-cliente - cliente del usuario autenticado
    @GetMapping("/mi-cliente")
    public ResponseEntity<ClienteDE> getMiCliente(@AuthenticationPrincipal UserDetails principal) {
        log.info("Obteniendo cliente del usuario: {}", principal.getUsername());
        return ResponseEntity.ok(clienteService.getClientePorEmail(principal.getUsername()));
    }

    // GET /api/clientes/todos - todos
    @GetMapping("/todos")
    public List<ClienteDE> getClientesTodos() {
        log.info("Obteniendo todos los clientes");
        return clienteService.getClientesTodos();
    }

    // GET /api/clientes/{id}
    @GetMapping("/{id}")
    public ResponseEntity<ClienteDE> getCliente(@PathVariable Long id) {
        log.info("Obteniendo cliente con ID: {}", id);
        return ResponseEntity.ok(clienteService.getCliente(id));
    }

    // POST /api/clientes
    @PreAuthorize("hasRole('ADMIN') or hasRole('IT')")
    @PostMapping
    public ResponseEntity<ClienteDE> createCliente(@RequestBody ClienteTO to) {
        log.info("Creando nuevo cliente: {}", sanitizeForLog(String.valueOf(to)));
        ClienteDE creado = clienteService.createCliente(to);
        return ResponseEntity.status(201).body(creado);
    }

    // PUT /api/clientes/{id}
    @PreAuthorize("hasRole('ADMIN') or hasRole('IT')")
    @PutMapping("/{id}")
    public ResponseEntity<ClienteDE> updateCliente(
            @PathVariable Long id,
            @RequestBody ClienteTO to) {
        log.info("Actualizando cliente con ID: {} con datos: {}", id, to);
        ClienteDE actualizado = clienteService.updateCliente(id, to);
        return ResponseEntity.ok(actualizado);
    }

    private String sanitizeForLog(String value) {
        if (value == null) {
            return null;
        }
        return value.replace('\n', '_').replace('\r', '_');
    }

    // PATCH /api/clientes/{id}/desactivar
    @PreAuthorize("hasRole('ADMIN') or hasRole('IT')")
    @PatchMapping("/{id}/desactivar")
    public ResponseEntity<Void> desactivarCliente(@PathVariable Long id) {
        log.info("Desactivando cliente con ID: {}", id);
        clienteService.desactivarCliente(id);
        return ResponseEntity.noContent().build();
    }

    // PATCH /api/clientes/{id}/reactivar
    @PreAuthorize("hasRole('ADMIN') or hasRole('IT')")
    @PatchMapping("/{id}/reactivar")
    public ResponseEntity<Void> reactivarCliente(@PathVariable Long id) {
        log.info("Reactivando cliente con ID: {}", id);
        clienteService.reactivarCliente(id);
        return ResponseEntity.noContent().build();
    }

    // PATCH /api/clientes/{id}/asignar-usuario
    @PreAuthorize("hasRole('ADMIN') or hasRole('IT')")
    @PatchMapping("/{id}/asignar-usuario")
    public ResponseEntity<ClienteDE> asignarUsuario(
            @PathVariable Long id,
            @RequestBody AsignarUsuarioTO to) {
        log.info("Asignando usuario al cliente con ID: {}", id);
        ClienteDE actualizado = clienteService.asignarUsuario(id, to);
        return ResponseEntity.ok(actualizado);
    }

    // DELETE /api/clientes/{id}
    @PreAuthorize("hasRole('ADMIN') or hasRole('IT')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCliente(@PathVariable Long id) {
        log.info("Eliminando cliente con ID: {}", id);
        clienteService.deleteCliente(id);
        return ResponseEntity.noContent().build();
    }
}

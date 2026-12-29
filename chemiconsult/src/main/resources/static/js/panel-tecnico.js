const API_URL = `${API_BASE}/api`;

let empleadosCache = [];

function formatFechaTabla(iso) {
    if (!iso) return '-';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
}

let TIPOS_ANALISIS = [];

async function cargarGruposInforme() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/grupos-informe`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        TIPOS_ANALISIS = data.map(g => ({ value: g.codigo, label: g.label }));
        const tipoOpts = TIPOS_ANALISIS.map(t =>
            `<option value="${t.value}">${t.label}</option>`
        ).join('');
        const paramTipoEl = document.getElementById('paramTipo');
        if (paramTipoEl) paramTipoEl.innerHTML = `<option value="">Sin clasificar</option>${tipoOpts}`;
        const metodoTipoEl = document.getElementById('metodoSelectTipo');
        if (metodoTipoEl) metodoTipoEl.innerHTML = `<option value="">— Grupo en informe —</option>${tipoOpts}`;
    } catch (e) {
        console.error('Error cargando grupos informe', e);
    }
}

function labelTipoAnalisis(tipo) {
    const found = TIPOS_ANALISIS.find(t => t.value === tipo);
    return tipo ? (found ? found.label : tipo) : '<span class="text-muted-pt">—</span>';
}

// ── Estado por tabla ──
const tablas = {
    resoluciones: {
        url: `${API_URL}/resoluciones`,
        tbodyId: 'tablaResolucionesBody',
        filtroId: 'filtroResoluciones',
        pagId:    'paginadorResoluciones',
        colSpan:  3,
        data: [], filtro: '', pagina: 1, porPagina: 10,
        renderFila: r => `<td>${r.nombre}</td><td>${r.descripcion || '-'}</td>`,
        textoVacio: 'No hay resoluciones registradas.',
        textoBuscar: r => `${r.nombre} ${r.descripcion || ''}`,
        renderAccionesExtra: r => `<button class="btn-accion-info" onclick="verParametros(${r.id})" title="Ver parámetros"><i class="bi bi-eye"></i></button>`,
        editUrl: id => `${API_URL}/resoluciones/${id}`,
        renderFilaEdit: r => `
            <td><input class="unidad-inline-input" id="ef-nombre" value="${escHtml(r.nombre)}" style="width:100%"></td>
            <td><input class="unidad-inline-input" id="ef-desc" value="${escHtml(r.descripcion || '')}" placeholder="Organismo emisor" style="width:100%"></td>`,
        buildPutBody: r => ({ nombre: document.getElementById('ef-nombre').value.trim(), descripcion: document.getElementById('ef-desc').value.trim() || null }),
    },
    parametros: {
        url: `${API_URL}/parametros`,
        tbodyId: 'tablaParametrosBody',
        filtroId: 'filtroParametros',
        pagId:    'paginadorParametros',
        colSpan:  4,
        data: [], filtro: '', pagina: 1, porPagina: 10,
        sortFn: (a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }),
        renderFila: r => {
            const analista = r.responsable
                ? `<span class="badge-analista">${escHtml(r.responsable.username)}</span>`
                : '<span class="text-muted-pt">Sin asignar</span>';
            const tipoLabel = labelTipoAnalisis(r.tipoAnalisis);
            return `<td>${r.nombre}</td><td>${tipoLabel}</td><td>${analista}</td>`;
        },
        textoVacio: 'No hay parámetros cargados.',
        textoBuscar: r => `${r.nombre} ${r.responsable?.username || ''} ${r.tipoAnalisis || ''}`,
        renderAccionesExtra: r => `<button class="btn-accion-info" onclick="verMetodologias(${r.id}, '${escHtml(r.nombre)}')" title="Metodologías asociadas"><i class="bi bi-journal-bookmark"></i></button>`,
        editUrl: id => `${API_URL}/parametros/${id}`,
        renderFilaEdit: r => {
            const opts = empleadosCache.map(u =>
                `<option value="${u.id}" ${r.responsable?.id === u.id ? 'selected' : ''}>${escHtml(u.username)}</option>`
            ).join('');
            const tipoOpts = [{ value: '', label: 'Sin clasificar' }, ...TIPOS_ANALISIS]
                .map(o => `<option value="${o.value}" ${(r.tipoAnalisis || '') === o.value ? 'selected' : ''}>${o.label}</option>`).join('');
            return `
                <td><input class="unidad-inline-input" id="ef-nombre" value="${escHtml(r.nombre)}" style="width:100%"></td>
                <td>
                    <select id="ef-tipo" class="unidad-inline-input" style="width:100%">
                        ${tipoOpts}
                    </select>
                </td>
                <td>
                    <select id="ef-responsable" class="unidad-inline-input" style="width:100%">
                        <option value="">Sin asignar</option>
                        ${opts}
                    </select>
                </td>`;
        },
        buildPutBody: () => ({
            nombre:        document.getElementById('ef-nombre').value.trim(),
            tipoAnalisis:  document.getElementById('ef-tipo').value || null,
            responsableId: document.getElementById('ef-responsable').value
                           ? Number(document.getElementById('ef-responsable').value)
                           : null,
        }),
    },
    metodologias: {
        url: `${API_URL}/metodologias`,
        tbodyId: 'tablaMetodologiasBody',
        filtroId: 'filtroMetodologias',
        pagId:    'paginadorMetodologias',
        colSpan:  3,
        data: [], filtro: '', pagina: 1, porPagina: 10,
        renderFila: r => `<td>${r.nombre}</td><td>${r.descripcion || '-'}</td>`,
        textoVacio: 'No hay metodologías cargadas.',
        textoBuscar: r => `${r.nombre} ${r.descripcion || ''}`,
        editUrl: id => `${API_URL}/metodologias/${id}`,
        renderFilaEdit: r => `
            <td><input class="unidad-inline-input" id="ef-nombre" value="${escHtml(r.nombre)}" style="width:100%"></td>
            <td><input class="unidad-inline-input" id="ef-desc" value="${escHtml(r.descripcion || '')}" placeholder="Referencia bibliográfica" style="width:100%"></td>`,
        buildPutBody: r => ({ nombre: document.getElementById('ef-nombre').value.trim(), descripcion: document.getElementById('ef-desc').value.trim() || null }),
    },
    tiposmuestra: {
        url: `${API_URL}/tipos-muestra`,
        tbodyId: 'tablaTiposMuestraBody',
        filtroId: 'filtroTiposMuestra',
        pagId:    'paginadorTiposMuestra',
        colSpan:  3,
        data: [], filtro: '', pagina: 1, porPagina: 10,
        renderFila: r => `<td>${r.nombre}</td><td>${r.matriz?.nombre || '-'}</td>`,
        textoVacio: 'No hay tipos de muestra registrados.',
        textoBuscar: r => `${r.nombre} ${r.matriz?.nombre || ''}`,
        editUrl: id => `${API_URL}/tipos-muestra/${id}`,
        renderFilaEdit: r => `
            <td><input class="unidad-inline-input" id="ef-nombre" value="${escHtml(r.nombre)}" style="width:100%"></td>
            <td>${r.matriz?.nombre || '-'}</td>`,
        buildPutBody: r => ({ nombre: document.getElementById('ef-nombre').value.trim(), matrizId: r.matriz?.id || null }),
    },
    categoriasDoc: {
        url: `${API_URL}/categorias-documento`,
        tbodyId: 'tablaCategoriasDocBody',
        filtroId: 'filtroCategoriasDoc',
        pagId:    'paginadorCategoriasDoc',
        colSpan:  2,
        data: [], filtro: '', pagina: 1, porPagina: 10,
        renderFila: r => `<td>${r.nombre}</td>`,
        textoVacio: 'No hay categorías registradas.',
        textoBuscar: r => r.nombre,
        editUrl: id => `${API_URL}/categorias-documento/${id}`,
        renderFilaEdit: r => `
            <td><input class="unidad-inline-input" id="ef-nombre" value="${escHtml(r.nombre)}" style="width:100%"></td>`,
        buildPutBody: r => ({ nombre: document.getElementById('ef-nombre').value.trim() }),
    },
    gruposInforme: {
        url: `${API_URL}/grupos-informe`,
        tbodyId: 'tablaGruposInformeBody',
        filtroId: 'filtroGruposInforme',
        pagId:    'paginadorGruposInforme',
        colSpan:  4,
        data: [], filtro: '', pagina: 1, porPagina: 20,
        renderFila: r => `<td>${escHtml(r.label)}</td><td><code style="font-size:11px">${escHtml(r.codigo)}</code></td><td>${r.orden ?? 0}</td>`,
        textoVacio: 'No hay grupos definidos.',
        textoBuscar: r => `${r.label} ${r.codigo}`,
        editUrl: id => `${API_URL}/grupos-informe/${id}`,
        renderFilaEdit: r => `
            <td><input class="unidad-inline-input" id="ef-label" value="${escHtml(r.label)}" style="width:100%" placeholder="Nombre del grupo"></td>
            <td><input class="unidad-inline-input" id="ef-codigo" value="${escHtml(r.codigo)}" style="width:100%"></td>
            <td><input type="number" class="unidad-inline-input" id="ef-orden" value="${r.orden ?? 0}" style="width:60px" min="0"></td>`,
        buildPutBody: r => ({
            label:  document.getElementById('ef-label').value.trim(),
            codigo: document.getElementById('ef-codigo').value.trim().toUpperCase().replace(/\s+/g, '_'),
            orden:  parseInt(document.getElementById('ef-orden').value) || 0,
        }),
    },
    equipos: {
        url: `${API_URL}/equipos/todos`,
        tbodyId: 'tablaEquiposBody',
        filtroId: 'filtroEquipos',
        pagId:    'paginadorEquipos',
        colSpan:  7,
        data: [], filtro: '', pagina: 1, porPagina: 20,
        renderFila: r => `
            <td>${escHtml(r.nombre)}${r.activo ? '' : ' <span style="color:#aaa;font-size:11px">(inactivo)</span>'}</td>
            <td>${escHtml(r.marca || '-')}</td>
            <td>${escHtml(r.modelo || '-')}</td>
            <td>${escHtml(r.nroSerie || '-')}</td>
            <td>${escHtml(r.certificacion || '-')}</td>
            <td>${r.vencimiento ? formatFechaTabla(r.vencimiento) : '-'}</td>`,
        textoVacio: 'No hay equipos registrados.',
        textoBuscar: r => `${r.nombre} ${r.marca || ''} ${r.modelo || ''} ${r.nroSerie || ''} ${r.certificacion || ''}`,
        editUrl: id => `${API_URL}/equipos/${id}`,
        renderFilaEdit: r => `
            <td><input class="unidad-inline-input" id="ef-nombre" value="${escHtml(r.nombre)}" style="width:100%"></td>
            <td><input class="unidad-inline-input" id="ef-marca" value="${escHtml(r.marca || '')}" style="width:100%"></td>
            <td><input class="unidad-inline-input" id="ef-modelo" value="${escHtml(r.modelo || '')}" style="width:100%"></td>
            <td><input class="unidad-inline-input" id="ef-nroSerie" value="${escHtml(r.nroSerie || '')}" style="width:100%"></td>
            <td><input class="unidad-inline-input" id="ef-certificacion" value="${escHtml(r.certificacion || '')}" style="width:100%"></td>
            <td><input type="date" class="unidad-inline-input" id="ef-vencimiento" value="${r.vencimiento || ''}"></td>`,
        buildPutBody: r => ({
            nombre:        document.getElementById('ef-nombre').value.trim(),
            marca:         document.getElementById('ef-marca').value.trim() || null,
            modelo:        document.getElementById('ef-modelo').value.trim() || null,
            nroSerie:      document.getElementById('ef-nroSerie').value.trim() || null,
            certificacion: document.getElementById('ef-certificacion').value.trim() || null,
            vencimiento:   document.getElementById('ef-vencimiento').value || null,
            activo:        r.activo,
        }),
    },
    precios: {
        url: `${API_URL}/precios`,
        tbodyId: 'tablaPreciosBody',
        filtroId: 'filtroPrecios',
        pagId:    'paginadorPrecios',
        colSpan:  6,
        checkable: true,
        selected: new Set(),
        data: [], filtro: '', pagina: 1, porPagina: 10,
        renderFila: r => `
            <td>${escHtml(r.nombreServicio)}</td>
            <td>${escHtml(r.descripcion || '-')}</td>
            <td>$ ${(r.precio ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td>${r.precioConImpuesto != null ? '$ ' + r.precioConImpuesto.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '<span class="text-muted-pt">—</span>'}</td>`,
        textoVacio: 'No hay servicios registrados.',
        textoBuscar: r => `${r.nombreServicio} ${r.descripcion || ''}`,
        editUrl: id => `${API_URL}/precios/${id}`,
        renderFilaEdit: r => `
            <td><input class="unidad-inline-input" id="ef-nombreServicio" value="${escHtml(r.nombreServicio)}" style="width:100%"></td>
            <td><input class="unidad-inline-input" id="ef-desc" value="${escHtml(r.descripcion || '')}" placeholder="Descripción opcional" style="width:100%"></td>
            <td><input type="number" class="unidad-inline-input" id="ef-precio" value="${r.precio ?? ''}" min="0" step="0.01" style="width:100%"></td>
            <td><input type="number" class="unidad-inline-input" id="ef-precioImpuesto" value="${r.precioConImpuesto ?? ''}" min="0" step="0.01" placeholder="—" style="width:100%"></td>`,
        buildPutBody: r => ({
            nombreServicio:   document.getElementById('ef-nombreServicio').value.trim(),
            descripcion:      document.getElementById('ef-desc').value.trim() || null,
            precio:           parseFloat(document.getElementById('ef-precio').value) || 0,
            precioConImpuesto: document.getElementById('ef-precioImpuesto').value !== ''
                               ? parseFloat(document.getElementById('ef-precioImpuesto').value)
                               : null,
        }),
    },
};

// ── Carga inicial ──
document.addEventListener('DOMContentLoaded', async () => {
    inicializarHeader();
    await cargarGruposInforme();
    Object.keys(tablas).forEach(nombre => {
        cargarTabla(nombre);
        document.getElementById(tablas[nombre].filtroId)
            .addEventListener('input', e => {
                tablas[nombre].filtro = e.target.value.toLowerCase().trim();
                tablas[nombre].pagina = 1;
                renderTabla(nombre);
            });
    });
    cargarNumeradores();
});

// ── Numeradores ──
async function cargarNumeradores() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/numeradores`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        renderNumeradores(data);
    } catch {
        document.getElementById('tablaNumeradoresBody').innerHTML =
            `<tr><td colspan="2" class="text-center text-danger" style="padding:16px;">Error al cargar los numeradores.</td></tr>`;
    }
}

function renderNumeradores(data) {
    document.getElementById('tablaNumeradoresBody').innerHTML = data.length === 0
        ? `<tr><td colspan="2" class="text-center" style="padding:16px;color:#6c757d;">Sin numeradores registrados.</td></tr>`
        : data.map(n => `
            <tr>
                <td><code style="font-size:13px;">${n.nombre}</code></td>
                <td>
                    <input type="number" class="unidad-inline-input" value="${n.valor}" min="0"
                           title="Presioná Enter o hacé clic fuera para guardar"
                           onblur="guardarNumerador(${n.id}, this)"
                           onkeydown="if(event.key==='Enter') this.blur();">
                </td>
            </tr>`).join('');
}

async function guardarNumerador(id, input) {
    const valor = parseInt(input.value, 10);
    if (isNaN(valor) || valor < 0) {
        input.classList.add('campo-error');
        setTimeout(() => input.classList.remove('campo-error'), 1500);
        return;
    }
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/numeradores/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ valor })
        });
        if (!res.ok) throw new Error();
        mostrarToast('Numerador actualizado correctamente.');
    } catch {
        mostrarToast('No se pudo actualizar el numerador.', 'danger');
    }
}

async function cargarTabla(nombre) {
    const t = tablas[nombre];
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(t.url, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        t.data = await res.json();
        if (t.sortFn) t.data.sort(t.sortFn);
        renderTabla(nombre);
    } catch (err) {
        console.error(`Error cargando ${nombre}:`, err);
        document.getElementById(t.tbodyId).innerHTML =
            `<tr><td colspan="${t.colSpan}" class="text-center text-danger">Error al cargar los datos</td></tr>`;
    }
}

function renderTabla(nombre) {
    const t = tablas[nombre];

    const filtrados = t.filtro
        ? t.data.filter(r => t.textoBuscar(r).toLowerCase().includes(t.filtro))
        : t.data;

    const pp = t.porPagina || 10;
    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / pp));
    if (t.pagina > totalPaginas) t.pagina = totalPaginas;

    const inicio = (t.pagina - 1) * pp;
    const pagina = filtrados.slice(inicio, inicio + pp);

    const tbody = document.getElementById(t.tbodyId);

    if (filtrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${t.colSpan}" class="text-center" style="padding:16px;color:#6c757d;">
            ${t.filtro ? 'Sin resultados para la búsqueda.' : t.textoVacio}
        </td></tr>`;
    } else {
        tbody.innerHTML = pagina.map(r => `
            <tr data-id="${r.id}">
                ${t.checkable ? `<td style="width:36px;text-align:center;"><input type="checkbox" class="row-check" data-id="${r.id}" ${t.selected.has(r.id) ? 'checked' : ''} onchange="_toggleCheck('${nombre}',${r.id},this.checked)"></td>` : ''}
                ${t.renderFila(r)}
                <td>
                    <div class="tabla-acciones">
                        ${t.renderAccionesExtra ? t.renderAccionesExtra(r) : ''}
                        ${t.editUrl ? `<button class="btn-accion-info" onclick="iniciarEdicion('${nombre}', ${r.id})" title="Editar"><i class="bi bi-pencil"></i></button>` : ''}
                        <button class="btn-accion-danger" onclick="eliminar('${nombre}', ${r.id})" title="Eliminar">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>`).join('');
    }

    if (t.checkable) _sincronizarCheckAll(nombre, pagina);

    renderPaginador(nombre, filtrados.length, totalPaginas);
}

function renderPaginador(nombre, total, totalPaginas) {
    const t = tablas[nombre];
    const pp = t.porPagina || 10;
    const inicio = Math.min((t.pagina - 1) * pp + 1, total);
    const fin    = Math.min(t.pagina * pp, total);

    const infoTexto = total === 0
        ? 'Sin resultados'
        : `Mostrando ${inicio}–${fin} de ${total}`;

    const opcionesPP = [5, 10, 15].map(v =>
        `<option value="${v}" ${pp === v ? 'selected' : ''}>${v}</option>`
    ).join('');

    document.getElementById(t.pagId).innerHTML = `
        <span class="pag-info">${infoTexto}</span>
        <div class="pag-controles">
            <label class="pag-pp-label">Por página:
                <select class="pag-pp-select" onchange="cambiarPorPagina('${nombre}', this.value)">
                    ${opcionesPP}
                </select>
            </label>
            <button class="pag-btn" onclick="cambiarPagina('${nombre}', ${t.pagina - 1})"
                ${t.pagina <= 1 ? 'disabled' : ''}>‹ Anterior</button>
            <span class="pag-pagina">${t.pagina} / ${totalPaginas}</span>
            <button class="pag-btn" onclick="cambiarPagina('${nombre}', ${t.pagina + 1})"
                ${t.pagina >= totalPaginas ? 'disabled' : ''}>Siguiente ›</button>
        </div>`;
}

function cambiarPorPagina(nombre, valor) {
    tablas[nombre].porPagina = parseInt(valor, 10);
    tablas[nombre].pagina = 1;
    renderTabla(nombre);
}

function cambiarPagina(nombre, nuevaPagina) {
    tablas[nombre].pagina = nuevaPagina;
    renderTabla(nombre);
}

// ── Formularios ──
async function cargarEmpleados() {
    try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}/users`, {
            headers: { 'Authorization': `Bearer ${token}` },
        });
        if (!res.ok) return;
        const todos = await res.json();
        empleadosCache = todos.filter(u => u.rol === 'ROLE_EMPLEADO' || u.rol === 'ROLE_IT');
        const sel = document.getElementById('paramAnalista');
        if (sel) {
            sel.innerHTML = '<option value="">Sin asignar</option>' +
                empleadosCache.map(u => `<option value="${u.id}">${escHtml(u.username)}</option>`).join('');
        }
    } catch (err) {
        console.error('Error cargando empleados:', err);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    cargarMatrices();
    cargarEmpleados();

    document.getElementById('formParametro').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const respVal = document.getElementById('paramAnalista').value;
        const tipoVal = document.getElementById('paramTipo').value;
        const body = {
            nombre:        document.getElementById('paramNombre').value.trim(),
            tipoAnalisis:  tipoVal || null,
            responsableId: respVal ? Number(respVal) : null,
        };
        try {
            const res = await fetch(`${API_URL}/parametros`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            cargarTabla('parametros');
        } catch (err) {
            console.error('Error guardando parámetro:', err);
            mostrarToast('No se pudo guardar el parámetro.', 'danger');
        }
    });

    document.getElementById('formResolucion').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const body = {
            nombre:      document.getElementById('resNombre').value.trim(),
            descripcion: document.getElementById('resOrganismo').value.trim(),
            matrizId:    Number(document.getElementById('resMatriz').value),
        };
        try {
            const res = await fetch(`${API_URL}/resoluciones`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            cargarTabla('resoluciones');
        } catch (err) {
            console.error('Error guardando resolución:', err);
            mostrarToast('No se pudo guardar la resolución.', 'danger');
        }
    });

    document.getElementById('formTipoMuestra').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const body = {
            nombre:   document.getElementById('tmNombre').value.trim(),
            matrizId: Number(document.getElementById('tmMatriz').value),
        };
        try {
            const res = await fetch(`${API_URL}/tipos-muestra`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            cargarTabla('tiposmuestra');
        } catch (err) {
            console.error('Error guardando tipo de muestra:', err);
            mostrarToast('No se pudo guardar el tipo de muestra.', 'danger');
        }
    });

    document.getElementById('formMetodologia').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const body = {
            nombre:      document.getElementById('metNombre').value.trim(),
            descripcion: document.getElementById('metReferencia').value.trim(),
        };
        try {
            const res = await fetch(`${API_URL}/metodologias`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            cargarTabla('metodologias');
        } catch (err) {
            console.error('Error guardando metodología:', err);
            mostrarToast('No se pudo guardar la metodología.', 'danger');
        }
    });

    document.getElementById('formCategoriaDoc').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const nombre = document.getElementById('catDocNombre').value.trim();
        try {
            const res = await fetch(`${API_URL}/categorias-documento`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ nombre }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            cargarTabla('categoriasDoc');
            mostrarToast('Categoría guardada.');
        } catch (err) {
            console.error('Error guardando categoría:', err);
            mostrarToast('No se pudo guardar la categoría.', 'danger');
        }
    });

    document.getElementById('formGrupoInforme').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const label = document.getElementById('grupoLabel').value.trim();
        const codigoRaw = document.getElementById('grupoCodigo').value.trim();
        const codigo = codigoRaw
            || label.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '_').replace(/[^A-Z0-9_]/g, '');
        const orden = parseInt(document.getElementById('grupoOrden').value) || 0;
        try {
            const res = await fetch(`${API_URL}/grupos-informe`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ label, codigo, orden }),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            document.getElementById('grupoOrden').value = '0';
            await cargarGruposInforme();
            cargarTabla('gruposInforme');
            mostrarToast('Grupo guardado.');
        } catch (err) {
            console.error('Error guardando grupo:', err);
            mostrarToast('No se pudo guardar el grupo.', 'danger');
        }
    });

    document.getElementById('formEquipo').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const body = {
            nombre:        document.getElementById('equipoNombre').value.trim(),
            marca:         document.getElementById('equipoMarca').value.trim() || null,
            modelo:        document.getElementById('equipoModelo').value.trim() || null,
            nroSerie:      document.getElementById('equipoNroSerie').value.trim() || null,
            certificacion: document.getElementById('equipoCertificacion').value.trim() || null,
            vencimiento:   document.getElementById('equipoVencimiento').value || null,
        };
        try {
            const res = await fetch(`${API_URL}/equipos`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            cargarTabla('equipos');
            mostrarToast('Equipo guardado.');
        } catch (err) {
            console.error('Error guardando equipo:', err);
            mostrarToast('No se pudo guardar el equipo.', 'danger');
        }
    });

    document.getElementById('precioPrecio').addEventListener('input', recalcularFormImpuesto);

    document.getElementById('formPrecio').addEventListener('submit', async e => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const impuestoRaw = document.getElementById('precioPrecioImpuesto').value;
        const body = {
            nombreServicio:   document.getElementById('precioNombre').value.trim(),
            descripcion:      document.getElementById('precioDescripcion').value.trim() || null,
            precio:           parseFloat(document.getElementById('precioPrecio').value) || 0,
            precioConImpuesto: impuestoRaw !== '' ? parseFloat(impuestoRaw) : null,
        };
        try {
            const res = await fetch(`${API_URL}/precios`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify(body),
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            e.target.reset();
            cargarTabla('precios');
            mostrarToast('Servicio guardado.');
        } catch (err) {
            console.error('Error guardando precio:', err);
            mostrarToast('No se pudo guardar el servicio.', 'danger');
        }
    });
});

async function cargarMatrices() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/matrices`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const matrices = await res.json();
        ['resMatriz', 'tmMatriz'].forEach(selectId => {
            const select = document.getElementById(selectId);
            if (!select) return;
            matrices.filter(m => m.activo).forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.id;
                opt.textContent = m.nombre;
                select.appendChild(opt);
            });
        });

        // También poblar el select del modal de metodologías
        const selMetodo = document.getElementById('metodoSelectMatriz');
        if (selMetodo) {
            matrices.filter(m => m.activo).forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.id;
                opt.textContent = m.nombre;
                selMetodo.appendChild(opt);
            });
        }
    } catch (err) {
        console.error('Error cargando matrices:', err);
    }
}

// ── Selección de filas en tabla de precios ──
function _toggleCheck(tablaNombre, id, checked) {
    const t = tablas[tablaNombre];
    checked ? t.selected.add(id) : t.selected.delete(id);
    const pagina = [...document.querySelectorAll(`#${t.tbodyId} .row-check`)].map(cb => parseInt(cb.dataset.id));
    _sincronizarCheckAll(tablaNombre, pagina.map(pid => ({ id: pid })));
    _actualizarBotonesAjuste();
}

function _sincronizarCheckAll(tablaNombre, pagina) {
    const t = tablas[tablaNombre];
    const checkAll = document.getElementById('checkAllPrecios');
    if (!checkAll || pagina.length === 0) return;
    const allChecked = pagina.every(r => t.selected.has(r.id));
    const someChecked = pagina.some(r => t.selected.has(r.id));
    checkAll.checked = allChecked;
    checkAll.indeterminate = !allChecked && someChecked;
}

function toggleSelectAllPrecios(checked) {
    const t = tablas.precios;
    if (checked) t.data.forEach(r => t.selected.add(r.id));
    else t.selected.clear();
    renderTabla('precios');
    _actualizarBotonesAjuste();
}

function _actualizarBotonesAjuste() {
    const n = tablas.precios.selected.size;
    const sufijo = n === 0 ? 'todos' : `${n} seleccionado${n > 1 ? 's' : ''}`;
    const contador = document.getElementById('seleccionContador');
    if (contador) contador.textContent = n > 0 ? `${n} seleccionado${n > 1 ? 's' : ''}` : '';
    const lblFactor = document.getElementById('lblFactorBtn');
    if (lblFactor) lblFactor.textContent = `Aplicar a ${sufijo}`;
    const lblImp = document.getElementById('lblImpuestoBtn');
    if (lblImp) lblImp.textContent = `Recalcular ${sufijo}`;
}

// ── Ajuste de precios por factor ──
async function aplicarFactorPrecios() {
    const factor = parseFloat(document.getElementById('factorAjuste').value);
    if (!factor || factor <= 0) {
        mostrarToast('El factor debe ser un número mayor que 0.', 'danger');
        return;
    }
    const t = tablas.precios;
    const ids = t.selected.size > 0 ? [...t.selected] : null;
    const alcance = ids ? `${ids.length} servicio${ids.length > 1 ? 's' : ''} seleccionado${ids.length > 1 ? 's' : ''}` : 'todos los servicios';
    const pct = Math.abs((factor - 1) * 100).toFixed(1);
    const direccion = factor > 1 ? `aumentará un ${pct}%` : factor < 1 ? `reducirá un ${pct}%` : 'no cambiará';

    const ok = await UI.confirmar({
        titulo: `¿Aplicar factor ${factor}?`,
        subtexto: `El precio de ${alcance} se ${direccion}. Esta operación no se puede deshacer.`,
        textoConfirmar: 'Aplicar',
        tipo: 'warning',
    });
    if (!ok) return;

    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/precios/ajuste`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ factor, ids }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        t.selected.clear();
        cargarTabla('precios');
        mostrarToast(`Factor ${factor} aplicado a ${alcance}.`);
    } catch (err) {
        console.error('Error aplicando factor:', err);
        mostrarToast('No se pudo aplicar el ajuste.', 'danger');
    }
}

// ── Recalcular precio con impuesto ──
function recalcularFormImpuesto() {
    const precio = parseFloat(document.getElementById('precioPrecio')?.value) || 0;
    const pct = parseFloat(document.getElementById('porcentajeImpuesto')?.value) || 0;
    const campo = document.getElementById('precioPrecioImpuesto');
    if (campo && precio > 0) {
        campo.value = (Math.round(precio * (1 + pct / 100) * 100) / 100).toFixed(2);
    }
}

async function recalcularImpuestoPrecios() {
    const porcentaje = parseFloat(document.getElementById('porcentajeImpuesto').value);
    if (isNaN(porcentaje) || porcentaje < 0) {
        mostrarToast('El porcentaje de impuesto no es válido.', 'danger');
        return;
    }
    const t = tablas.precios;
    const ids = t.selected.size > 0 ? [...t.selected] : null;
    const alcance = ids ? `${ids.length} servicio${ids.length > 1 ? 's' : ''} seleccionado${ids.length > 1 ? 's' : ''}` : 'todos los servicios';

    const ok = await UI.confirmar({
        titulo: `¿Recalcular precio c/imp. al ${porcentaje}%?`,
        subtexto: `Se va a calcular precio c/imp. = precio s/imp. × ${(1 + porcentaje / 100).toFixed(4)} para ${alcance}.`,
        textoConfirmar: 'Recalcular',
        tipo: 'warning',
    });
    if (!ok) return;

    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/precios/recalcular-impuesto`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ porcentaje, ids }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        t.selected.clear();
        cargarTabla('precios');
        mostrarToast(`Precio c/imp. recalculado al ${porcentaje}% para ${alcance}.`);
    } catch (err) {
        console.error('Error recalculando impuesto:', err);
        mostrarToast('No se pudo recalcular el impuesto.', 'danger');
    }
}

// ── Editor de parámetros de resolución ──
let _currentResolucionId = null;
let _currentDetalle = null;

async function verParametros(id) {
    _currentResolucionId = id;
    const overlay = document.getElementById('paramsOverlay');
    const titulo  = document.getElementById('paramsModalTitulo');
    const cuerpo  = document.getElementById('paramsModalCuerpo');

    titulo.textContent = 'Cargando...';
    cuerpo.innerHTML   = window.LabLoader
        ? window.LabLoader.inline('flask', 'Cargando parámetros...')
        : '<p class="params-loading">Cargando parámetros...</p>';
    overlay.classList.add('visible');

    await _cargarYRenderModalParams();
}

async function _cargarYRenderModalParams() {
    const token = localStorage.getItem('token');
    const cuerpo = document.getElementById('paramsModalCuerpo');
    try {
        const [resDetalle, resParams] = await Promise.all([
            fetch(`${API_URL}/resoluciones/${_currentResolucionId}/detalle`, { headers: { 'Authorization': `Bearer ${token}` } }),
            fetch(`${API_URL}/parametros`, { headers: { 'Authorization': `Bearer ${token}` } }),
        ]);
        if (!resDetalle.ok || !resParams.ok) throw new Error('Error HTTP');
        const [detalle, todosLosParams] = await Promise.all([resDetalle.json(), resParams.json()]);
        _currentDetalle = detalle;

        document.getElementById('paramsModalTitulo').textContent = detalle.nombre;
        _renderEditorParams(detalle, todosLosParams);
    } catch (err) {
        console.error('Error cargando parámetros:', err);
        cuerpo.innerHTML = '<p class="params-error">Error al cargar los datos.</p>';
    }
}

function _renderEditorParams(detalle, todosLosParams) {
    const cuerpo = document.getElementById('paramsModalCuerpo');
    const destinos = detalle.destinos || [];

    const crearDestinoHtml = `
        <div class="destino-crear-form">
            <input type="text" id="nuevoDestinoNombre" class="unidad-inline-input"
                   placeholder="Nombre del destino (ej: Colectora Cloacal)">
            <button type="button" class="btn-guardar-custom" onclick="crearDestino()">
                <i class="bi bi-plus-circle"></i> Agregar destino
            </button>
        </div>`;

    if (destinos.length === 0) {
        cuerpo.innerHTML = crearDestinoHtml +
            `<p class="params-vacio" style="padding:2rem 0;">No hay destinos configurados. Agreguá el primero.</p>`;
        return;
    }

    const destinosSections = destinos.map(d => {
        const includedIds = new Set((d.parametros || []).map(p => p.id));
        const excluded = todosLosParams
            .filter(p => !includedIds.has(p.id))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

        const filasIncluidos = (d.parametros || []).length > 0
            ? [...(d.parametros || [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(p => {
                const opcionesTipo = TIPOS_ANALISIS.map(t =>
                    `<option value="${t.value}" ${p.tipoAnalisis === t.value ? 'selected' : ''}>${t.label}</option>`
                ).join('');
                return `
                <tr>
                    <td>${escHtml(p.nombre)}</td>
                    <td>
                        <input type="text" class="unidad-inline-input" value="${escHtml(p.unidad || '')}"
                               placeholder="sin unidad"
                               onblur="actualizarUnidadParamDestino(${d.id}, ${p.id}, this.value)"
                               onkeydown="if(event.key==='Enter'){this.blur();}">
                    </td>
                    <td>${formatearLimite(p)}</td>
                    <td>
                        <select class="form-control-custom" style="font-size:12px;padding:4px 8px;min-width:140px;"
                                onchange="actualizarTipoParamDestino(${d.id}, ${p.id}, this.value)">
                            <option value="">— Sin grupo —</option>
                            ${opcionesTipo}
                        </select>
                    </td>
                    <td>
                        <div class="tabla-acciones">
                            <button class="btn-accion-info" onclick="abrirEditorLimite(${d.id}, ${p.id})" title="Editar límite">
                                <i class="bi bi-sliders"></i>
                            </button>
                            <button class="btn-accion-danger" onclick="quitarParamDeDestino(${d.id}, ${p.id})" title="Quitar">
                                <i class="bi bi-dash-circle"></i>
                            </button>
                        </div>
                    </td>
                </tr>`;
            }).join('')
            : `<tr><td colspan="5" class="params-vacio">Sin parámetros configurados.</td></tr>`;

        const filasExcluidos = excluded.length > 0
            ? excluded.map(p => `
                <tr data-nombre-excluido="${p.nombre.toLowerCase()}" data-destino-excluido="${d.id}">
                    <td>${escHtml(p.nombre)}</td>
                    <td><input type="text" id="unidadInput_${d.id}_${p.id}" class="unidad-inline-input" placeholder="ej: mg/L"></td>
                    <td>
                        <button class="btn-accion-info" onclick="agregarParamADestino(${d.id}, ${p.id})" title="Agregar">
                            <i class="bi bi-plus-circle"></i>
                        </button>
                    </td>
                </tr>`).join('')
            : `<tr><td colspan="3" class="params-vacio">Todos los parámetros están incluidos.</td></tr>`;

        return `
            <div class="destino-section">
                <div class="destino-section-header" onclick="toggleDestinoSection(this)">
                    <div class="destino-header-left">
                        <i class="bi bi-chevron-down destino-toggle-icon"></i>
                        <span class="destino-nombre">${escHtml(d.nombre)}</span>
                    </div>
                    <button class="btn-accion-danger" onclick="event.stopPropagation();eliminarDestino(${d.id})" title="Eliminar destino">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
                <div class="destino-section-body">
                    <div class="params-section-label">Parámetros (${(d.parametros || []).length})</div>
                    <table class="tabla-config">
                        <thead><tr><th>Parámetro</th><th style="white-space:nowrap;min-width:62px">Unidad</th><th>Límite</th><th>Grupo en informe</th><th></th></tr></thead>
                        <tbody>${filasIncluidos}</tbody>
                    </table>
                    <details class="destino-agregar-params">
                        <summary>Agregar parámetros a este destino (${excluded.length} disponibles)</summary>
                        <input type="text" class="tabla-filtro params-buscador" placeholder="Buscar..."
                               oninput="filtrarParamsExcluidosDestino(this, ${d.id})">
                        <table class="tabla-config">
                            <thead><tr><th>Parámetro</th><th style="white-space:nowrap;min-width:62px">Unidad</th><th></th></tr></thead>
                            <tbody>${filasExcluidos}</tbody>
                        </table>
                    </details>
                </div>
            </div>`;
    }).join('');

    cuerpo.innerHTML = crearDestinoHtml + destinosSections;
}

function toggleDestinoSection(header) {
    header.closest('.destino-section').classList.toggle('collapsed');
}

function filtrarParamsExcluidosDestino(input, destinoId) {
    const q = input.value.toLowerCase().trim();
    document.querySelectorAll(`tr[data-destino-excluido="${destinoId}"]`).forEach(tr => {
        tr.style.display = !q || tr.dataset.nombreExcluido.includes(q) ? '' : 'none';
    });
}

async function crearDestino() {
    const nombre = (document.getElementById('nuevoDestinoNombre')?.value || '').trim();
    if (!nombre) { mostrarToast('Ingresá un nombre para el destino.', 'danger'); return; }
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/resoluciones/${_currentResolucionId}/destinos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ nombre }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await _cargarYRenderModalParams();
    } catch {
        mostrarToast('No se pudo crear el destino.', 'danger');
    }
}

async function eliminarDestino(destinoId) {
    const ok = await UI.confirmar({
        titulo: '¿Eliminar este destino?',
        subtexto: 'Se eliminarán también sus parámetros configurados.',
        textoConfirmar: 'Eliminar',
        tipo: 'danger',
    });
    if (!ok) return;
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/resoluciones/${_currentResolucionId}/destinos/${destinoId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
        });
        if (!res.ok) throw new Error();
        await _cargarYRenderModalParams();
    } catch {
        mostrarToast('No se pudo eliminar el destino.', 'danger');
    }
}

async function agregarParamADestino(destinoId, parametroId) {
    const unidad = (document.getElementById(`unidadInput_${destinoId}_${parametroId}`)?.value || '').trim();
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/resoluciones/${_currentResolucionId}/destinos/${destinoId}/parametros/${parametroId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ unidad: unidad || null }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await _cargarYRenderModalParams();
    } catch {
        mostrarToast('No se pudo agregar el parámetro.', 'danger');
    }
}

async function actualizarUnidadParamDestino(destinoId, parametroId, unidad) {
    const token = localStorage.getItem('token');
    try {
        await fetch(`${API_URL}/resoluciones/${_currentResolucionId}/destinos/${destinoId}/parametros/${parametroId}/unidad`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ unidad: unidad.trim() || null }),
        });
    } catch {
        mostrarToast('No se pudo actualizar la unidad.', 'danger');
    }
}

async function quitarParamDeDestino(destinoId, parametroId) {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/resoluciones/${_currentResolucionId}/destinos/${destinoId}/parametros/${parametroId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        mostrarToast('Parámetro quitado del destino.', 'success');
        await _cargarYRenderModalParams();
    } catch {
        mostrarToast('No se pudo quitar el parámetro.', 'danger');
    }
}

function formatearLimite(p) {
    if (!p.tipoLimite) return p.limiteTexto || '-';
    if (p.tipoLimite === 'RANGO')    return `${p.valorMinimo ?? '?'} – ${p.valorMaximo ?? '?'}`;
    if (p.tipoLimite === 'MAX')      return `≤ ${p.valorMaximo}`;
    if (p.tipoLimite === 'MIN')      return `≥ ${p.valorMinimo}`;
    if (p.tipoLimite === 'TEXTO')    return p.limiteTexto || '-';
    if (p.tipoLimite === 'AUSENCIA') return 'Ausencia';
    if (p.tipoLimite === 'NE')       return 'No exigido';
    if (p.tipoLimite === 'NL')       return '—';
    return '-';
}

// ── Editor de límite de parámetro ──
function abrirEditorLimite(destinoId, parametroId) {
    const destino = (_currentDetalle?.destinos || []).find(d => d.id === destinoId);
    const p = destino ? (destino.parametros || []).find(x => x.id === parametroId) : null;
    if (!p) return;

    document.getElementById('limiteDestinoId').value         = destinoId;
    document.getElementById('limiteParamId').value           = parametroId;
    document.getElementById('limiteModalTitulo').textContent = `Límite — ${p.nombre} (${escHtml(destino.nombre)})`;
    document.getElementById('limiteTipo').value              = p.tipoLimite || 'NE';
    document.getElementById('limiteMin').value               = p.valorMinimo ?? '';
    document.getElementById('limiteMax').value               = p.valorMaximo ?? '';
    document.getElementById('limiteTextoInput').value        = p.limiteTexto || '';
    onTipoLimiteCambio();
    document.getElementById('limiteOverlay').classList.add('visible');
}

function onTipoLimiteCambio() {
    const tipo = document.getElementById('limiteTipo').value;
    document.getElementById('limiteGrupoMax').style.display   = ['MAX', 'RANGO'].includes(tipo) ? '' : 'none';
    document.getElementById('limiteGrupoMin').style.display   = ['MIN', 'RANGO'].includes(tipo) ? '' : 'none';
    document.getElementById('limiteGrupoTexto').style.display = tipo === 'TEXTO' ? '' : 'none';
}

async function guardarLimiteParam() {
    const destinoId   = document.getElementById('limiteDestinoId').value;
    const parametroId = document.getElementById('limiteParamId').value;
    const tipoLimite  = document.getElementById('limiteTipo').value;
    const minVal      = document.getElementById('limiteMin').value;
    const maxVal      = document.getElementById('limiteMax').value;
    const valorMinimo = minVal !== '' ? minVal.trim() : null;
    const valorMaximo = maxVal !== '' ? maxVal.trim() : null;
    const limiteTexto = document.getElementById('limiteTextoInput').value.trim() || null;

    const token = localStorage.getItem('token');
    try {
        const res = await fetch(
            `${API_URL}/resoluciones/${_currentResolucionId}/destinos/${destinoId}/parametros/${parametroId}/limite`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ tipoLimite, valorMinimo, valorMaximo, limiteTexto }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        document.getElementById('limiteOverlay').classList.remove('visible');
        mostrarToast('Límite actualizado.', 'success');
        await _cargarYRenderModalParams();
    } catch (err) {
        console.error('Error guardando límite:', err);
        mostrarToast('No se pudo guardar el límite.', 'danger');
    }
}

function cerrarLimiteOverlay(event) {
    if (event.target === event.currentTarget) {
        event.currentTarget.classList.remove('visible');
    }
}

function cerrarModalParams(event) {
    if (event.target === event.currentTarget) {
        event.currentTarget.classList.remove('visible');
    }
}

// ── Edición inline ──
function iniciarEdicion(tablaNombre, id) {
    const t = tablas[tablaNombre];
    if (!t.editUrl) return;
    const r = t.data.find(x => x.id === id);
    if (!r) return;

    const tr = document.querySelector(`#${t.tbodyId} tr[data-id="${id}"]`);
    if (!tr) return;

    tr.innerHTML = `
        ${t.checkable ? '<td></td>' : ''}
        ${t.renderFilaEdit(r)}
        <td>
            <div class="tabla-acciones">
                <button class="btn-accion-success" onclick="guardarEdicionFila('${tablaNombre}', ${id})" title="Guardar">
                    <i class="bi bi-check-lg"></i>
                </button>
                <button class="btn-accion-muted" onclick="renderTabla('${tablaNombre}')" title="Cancelar">
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>
        </td>`;

    const primer = tr.querySelector('input');
    if (primer) { primer.focus(); primer.select(); }

    tr.querySelector('input')?.addEventListener('keydown', e => {
        if (e.key === 'Enter') guardarEdicionFila(tablaNombre, id);
        if (e.key === 'Escape') renderTabla(tablaNombre);
    });
}

async function guardarEdicionFila(tablaNombre, id) {
    const t = tablas[tablaNombre];
    const r = t.data.find(x => x.id === id);
    if (!r) return;

    const body = t.buildPutBody(r);
    if (!(body.nombre ?? body.label ?? body.codigo ?? body.nombreServicio)?.trim()) {
        mostrarToast('El nombre no puede estar vacío.', 'danger');
        return;
    }

    const token = localStorage.getItem('token');
    try {
        const res = await fetch(t.editUrl(id), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        mostrarToast('Guardado correctamente.');
        cargarTabla(tablaNombre);
        if (tablaNombre === 'gruposInforme') await cargarGruposInforme();
    } catch (err) {
        console.error('Error guardando edición:', err);
        mostrarToast('No se pudo guardar.', 'danger');
    }
}

// ── Eliminar ──
async function eliminar(nombre, id) {
    const labels = {
        resoluciones:  'resolución',
        parametros:    'parámetro',
        metodologias:  'metodología',
        tiposmuestra:  'tipo de muestra',
        categoriasDoc: 'categoría',
        gruposInforme: 'grupo de informe',
        precios:       'servicio',
    };
    const ok = await UI.confirmar({ titulo: `¿Eliminar esta ${labels[nombre] || 'entrada'}?`, subtexto: 'Esta acción no se puede deshacer.', textoConfirmar: 'Eliminar', tipo: 'danger' });
    if (!ok) return;

    const endpoints = {
        resoluciones:  `${API_URL}/resoluciones/${id}`,
        parametros:    `${API_URL}/parametros/${id}`,
        metodologias:  `${API_URL}/metodologias/${id}`,
        tiposmuestra:  `${API_URL}/tipos-muestra/${id}`,
        categoriasDoc: `${API_URL}/categorias-documento/${id}`,
        gruposInforme: `${API_URL}/grupos-informe/${id}`,
        equipos:       `${API_URL}/equipos/${id}`,
        precios:       `${API_URL}/precios/${id}`,
    };

    const token = localStorage.getItem('token');
    try {
        const res = await fetch(endpoints[nombre], {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        cargarTabla(nombre);
        if (nombre === 'gruposInforme') await cargarGruposInforme();
    } catch (err) {
        console.error(`Error eliminando ${nombre}:`, err);
        mostrarToast('No se pudo eliminar el elemento.', 'danger');
    }
}

// ── Metodologías de un parámetro ─────────────────────────────────────────────

let _metodoParamId   = null;
let _metodologiasList = [];  // cache para el select

async function verMetodologias(parametroId, parametroNombre) {
    _metodoParamId = parametroId;
    document.getElementById('metodoModalTitulo').textContent = `Metodologías — ${parametroNombre}`;
    document.getElementById('metodoTbody').innerHTML = window.LabLoader
        ? `<tr><td colspan="3">${window.LabLoader.inline('droplet', 'Cargando metodologías...')}</td></tr>`
        : '<tr><td colspan="3" style="padding:12px;color:#888">Cargando…</td></tr>';
    document.getElementById('metodoSearchInput').value = '';
    document.getElementById('metodoSelectMetod').value = '';
    document.getElementById('metodoComboDrop').style.display = 'none';
    document.getElementById('metodoOverlay').classList.add('visible');

    await Promise.all([
        _cargarMetodologiasDelParam(),
        _poblarSelectMetodologias(),
    ]);
}

async function _cargarMetodologiasDelParam() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/parametros/${_metodoParamId}/metodologias`, {
            headers: { 'Authorization': `Bearer ${token}` },
        });
        if (!res.ok) throw new Error();
        const lista = await res.json();
        _renderMetodoTabla(lista);
    } catch {
        document.getElementById('metodoTbody').innerHTML =
            '<tr><td colspan="3" style="color:var(--rojo,red);padding:12px">Error al cargar.</td></tr>';
    }
}

function _renderMetodoTabla(lista) {
    const tbody = document.getElementById('metodoTbody');
    if (lista.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="padding:12px;color:#888;text-align:center">Sin metodologías asociadas.</td></tr>';
        return;
    }
    tbody.innerHTML = lista.map(pm => {
        const opciones = TIPOS_ANALISIS.map(t =>
            `<option value="${t.value}" ${pm.tipoAnalisis === t.value ? 'selected' : ''}>${t.label}</option>`
        ).join('');
        return `
        <tr>
            <td>${escHtml(pm.metodologia?.nombre || '—')}</td>
            <td>${pm.matriz ? escHtml(pm.matriz.nombre) : '<span style="color:#aaa;font-style:italic">Cualquier matriz</span>'}</td>
            <td>
                <select class="form-control-custom metodo-tipo-select" style="font-size:12px;padding:4px 8px;"
                        onchange="actualizarTipoMetodologia(${pm.id}, this.value)">
                    <option value="">— Sin grupo —</option>
                    ${opciones}
                </select>
            </td>
            <td>
                <div class="tabla-acciones">
                    <button class="btn-accion-danger" onclick="quitarMetodologia(${pm.id})" title="Quitar">
                        <i class="bi bi-dash-circle"></i>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

async function _poblarSelectMetodologias() {
    const token = localStorage.getItem('token');
    try {
        if (_metodologiasList.length === 0) {
            const res = await fetch(`${API_URL}/metodologias`, { headers: { 'Authorization': `Bearer ${token}` } });
            if (!res.ok) return;
            _metodologiasList = (await res.json()).sort((a, b) =>
                a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
        }
        _initMetodoCombo();
    } catch {
        // silencioso
    }
}

function _renderComboDrop(query) {
    const input = document.getElementById('metodoSearchInput');
    const drop  = document.getElementById('metodoComboDrop');
    const q = query.toLowerCase();
    const filtrados = q ? _metodologiasList.filter(m => m.nombre.toLowerCase().includes(q)) : _metodologiasList;
    if (filtrados.length === 0) {
        drop.innerHTML = '<div class="metodo-combo-item metodo-combo-empty">Sin resultados</div>';
    } else {
        drop.innerHTML = filtrados.map(m =>
            `<div class="metodo-combo-item" data-id="${m.id}" data-nombre="${escHtml(m.nombre)}">${escHtml(m.nombre)}</div>`
        ).join('');
        drop.querySelectorAll('.metodo-combo-item').forEach(item => {
            item.addEventListener('mousedown', e => {
                e.preventDefault();
                document.getElementById('metodoSelectMetod').value = item.dataset.id;
                document.getElementById('metodoSearchInput').value = item.dataset.nombre;
                drop.style.display = 'none';
            });
        });
    }
    // Posicionar con fixed para escapar del overflow del modal
    const rect = input.getBoundingClientRect();
    drop.style.top   = (rect.bottom + 2) + 'px';
    drop.style.left  = rect.left + 'px';
    drop.style.width = rect.width + 'px';
    drop.style.display = 'block';
}

function _initMetodoCombo() {
    const input = document.getElementById('metodoSearchInput');
    const clone = input.cloneNode(true);
    input.parentNode.replaceChild(clone, input);

    clone.addEventListener('input', e => {
        document.getElementById('metodoSelectMetod').value = '';
        _renderComboDrop(e.target.value.trim());
    });
    clone.addEventListener('focus', () => _renderComboDrop(clone.value.trim()));
    clone.addEventListener('blur', () => {
        setTimeout(() => { document.getElementById('metodoComboDrop').style.display = 'none'; }, 150);
    });
}

async function agregarMetodologia() {
    const metodologiaId = document.getElementById('metodoSelectMetod').value;
    if (!metodologiaId) { mostrarToast('Seleccioná una metodología.', 'danger'); return; }

    const matrizVal = document.getElementById('metodoSelectMatriz').value;
    const tipoVal   = document.getElementById('metodoSelectTipo').value;
    const body = {
        metodologiaId: Number(metodologiaId),
        matrizId:      matrizVal ? Number(matrizVal) : null,
        tipoAnalisis:  tipoVal   || null,
    };

    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/parametros/${_metodoParamId}/metodologias`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify(body),
        });
        if (!res.ok) {
            const err = await res.text();
            mostrarToast(err || 'No se pudo agregar la metodología.', 'danger');
            return;
        }
        mostrarToast('Metodología agregada.', 'success');
        document.getElementById('metodoSearchInput').value = '';
        document.getElementById('metodoSelectMetod').value = '';
        document.getElementById('metodoSelectMatriz').value = '';
        document.getElementById('metodoSelectTipo').value = '';
        await _cargarMetodologiasDelParam();
    } catch {
        mostrarToast('Error de conexión.', 'danger');
    }
}

async function actualizarTipoParamDestino(destinoId, parametroId, tipoAnalisis) {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/resoluciones/${_currentResolucionId}/destinos/${destinoId}/parametros/${parametroId}/tipo-analisis`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ tipoAnalisis: tipoAnalisis || null }),
        });
        if (!res.ok) { mostrarToast('No se pudo actualizar el grupo.', 'danger'); return; }
        mostrarToast('Grupo actualizado.', 'success');
    } catch {
        mostrarToast('Error de conexión.', 'danger');
    }
}

async function actualizarTipoMetodologia(pmId, tipoAnalisis) {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/parametros/${_metodoParamId}/metodologias/${pmId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ tipoAnalisis: tipoAnalisis || null }),
        });
        if (!res.ok) { mostrarToast('No se pudo actualizar el grupo.', 'danger'); return; }
        mostrarToast('Grupo actualizado.', 'success');
    } catch {
        mostrarToast('Error de conexión.', 'danger');
    }
}

async function quitarMetodologia(pmId) {
    const ok = await UI.confirmar({
        titulo: '¿Quitar esta metodología?',
        subtexto: 'Se eliminará la asociación, no la metodología en sí.',
        textoConfirmar: 'Quitar',
        tipo: 'danger',
    });
    if (!ok) return;
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/parametros/${_metodoParamId}/metodologias/${pmId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` },
        });
        if (!res.ok) throw new Error();
        mostrarToast('Metodología quitada.', 'success');
        await _cargarMetodologiasDelParam();
    } catch {
        mostrarToast('No se pudo quitar la metodología.', 'danger');
    }
}

function cerrarMetodoOverlay(event) {
    if (event.target === event.currentTarget) {
        event.currentTarget.classList.remove('visible');
    }
}

// ============================================================
// PLANTILLAS
// ============================================================

let _todosLosParams = [];
let _plantillasData = [];
let _plantillaFiltro = '';
let _plantillaPagina = 1;
let _plantillaParamsSeleccionados = new Set();
const PLANTILLA_POR_PAG = 10;

async function cargarPlantillasTab() {
    await _cargarTodosParamsPlantilla();
    await _cargarPlantillasTodas();
    _renderTablaPlantillas();

    document.getElementById('filtroPlantillas').addEventListener('input', e => {
        _plantillaFiltro = e.target.value.toLowerCase();
        _plantillaPagina = 1;
        _renderTablaPlantillas();
    });
    document.getElementById('btnGuardarPlantilla').addEventListener('click', _guardarPlantilla);
    document.getElementById('plantillaFiltroParam').addEventListener('input', e => {
        _filtrarListaParams(e.target.value);
    });
}

async function _cargarTodosParamsPlantilla() {
    if (_todosLosParams.length > 0) return;
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/parametros`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) _todosLosParams = await res.json();
    } catch (e) { console.error('Error cargando parámetros:', e); }
}

async function _cargarPlantillasTodas() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/plantillas/todas`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) _plantillasData = await res.json();
    } catch (e) { console.error('Error cargando plantillas:', e); }
}

window._abrirModalPlantillaForm = function(plantilla = null) {
    const titulo = document.getElementById('plantillaFormTitulo');
    const btnGuardar = document.getElementById('btnGuardarPlantilla');

    if (plantilla) {
        document.getElementById('plantillaEditId').value = plantilla.id;
        document.getElementById('plantillaNombre').value = plantilla.nombre || '';
        document.getElementById('plantillaDescripcion').value = plantilla.descripcion || '';
        titulo.innerHTML = '<i class="bi bi-pencil" style="color:#d97706"></i> Editar plantilla';
        btnGuardar.innerHTML = '<i class="bi bi-check-lg"></i> Guardar cambios';
        _plantillaParamsSeleccionados = new Set((plantilla.parametros || []).map(p => p.id));
    } else {
        document.getElementById('plantillaEditId').value = '';
        document.getElementById('plantillaNombre').value = '';
        document.getElementById('plantillaDescripcion').value = '';
        titulo.innerHTML = '<i class="bi bi-plus-circle" style="color:#16a34a"></i> Nueva plantilla';
        btnGuardar.innerHTML = '<i class="bi bi-check-lg"></i> Guardar';
        _plantillaParamsSeleccionados = new Set();
    }

    document.getElementById('plantillaNombre').classList.remove('campo-error');
    _actualizarBotonParams();
    document.getElementById('plantillaFormOverlay').classList.add('visible');
    setTimeout(() => document.getElementById('plantillaNombre').focus(), 50);
};

window._cerrarModalPlantillaForm = function(event) {
    if (event.target === event.currentTarget) {
        event.currentTarget.classList.remove('visible');
    }
};

function _actualizarBotonParams() {
    const n = _plantillaParamsSeleccionados.size;
    const el = document.getElementById('plantillaParamContador');
    if (el) el.textContent = n > 0 ? `${n} parámetro${n > 1 ? 's' : ''} seleccionado${n > 1 ? 's' : ''}` : 'Sin parámetros seleccionados';
}

window._abrirModalPlantillaParams = function() {
    document.getElementById('plantillaFiltroParam').value = '';
    _renderListaParams([..._plantillaParamsSeleccionados]);
    document.getElementById('plantillaParamsOverlay').classList.add('visible');
    document.getElementById('plantillaFiltroParam').focus();
};

window._cerrarModalPlantillaParams = function(event) {
    if (event.target === event.currentTarget) {
        event.currentTarget.classList.remove('visible');
    }
};

window._confirmarModalPlantillaParams = function() {
    _plantillaParamsSeleccionados = new Set(
        Array.from(document.querySelectorAll('.check-plantilla-param:checked')).map(cb => parseInt(cb.value))
    );
    _actualizarBotonParams();
    document.getElementById('plantillaParamsOverlay').classList.remove('visible');
};

function _renderListaParams(checkedIds = []) {
    const checkedSet = new Set(checkedIds.map(Number));
    const contenedor = document.getElementById('plantillaParamLista');
    const activos = _todosLosParams.filter(p => p.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (activos.length === 0) {
        contenedor.innerHTML = '<p class="text-muted-pt" style="padding:8px;font-size:13px;">Sin parámetros disponibles.</p>';
        _actualizarPanelSeleccionados();
        return;
    }
    contenedor.innerHTML = activos.map(p => `
        <label style="display:flex;align-items:center;gap:8px;padding:5px 6px;border-radius:4px;cursor:pointer;font-size:13px;transition:background .1s;" class="plantilla-param-row"
               onmouseover="this.style.background='var(--bg-hover,#f3f4f6)'" onmouseout="this.style.background=''">
            <input type="checkbox" class="check-plantilla-param" value="${p.id}" data-nombre="${escHtml(p.nombre)}" data-unidad="${escHtml(p.unidad || '')}"
                   style="accent-color:var(--verde,#2e7d32);width:14px;height:14px;flex-shrink:0;"
                   ${checkedSet.has(p.id) ? 'checked' : ''}>
            <span style="flex:1;">${escHtml(p.nombre)}</span>
            ${p.unidad ? `<span style="font-size:11px;color:var(--text-muted,#6b7280);">${escHtml(p.unidad)}</span>` : ''}
        </label>
    `).join('');
    _actualizarPanelSeleccionados();
    document.querySelectorAll('.check-plantilla-param').forEach(cb =>
        cb.addEventListener('change', () => _actualizarPanelSeleccionados())
    );
}

function _actualizarPanelSeleccionados() {
    const checked = Array.from(document.querySelectorAll('.check-plantilla-param:checked'));
    const panel = document.getElementById('plantillaSeleccionadosLista');
    const contador = document.getElementById('plantillaParamContadorModal');
    const total = document.querySelectorAll('.check-plantilla-param').length;

    if (contador) contador.textContent = checked.length > 0 ? `${checked.length} de ${total}` : '';

    if (!panel) return;
    if (checked.length === 0) {
        panel.innerHTML = '<p style="font-size:13px;color:var(--text-muted,#9ca3af);padding:8px;text-align:center;margin:auto 0;">Ningún parámetro seleccionado</p>';
        return;
    }
    panel.innerHTML = checked.map(cb => `
        <div style="display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:5px;background:var(--verde-suave,#edf7ee);border:1px solid var(--verde-borde,#bbf7d0);">
            <span style="flex:1;font-size:13px;font-weight:600;color:var(--text,#111827);">${escHtml(cb.dataset.nombre)}</span>
            ${cb.dataset.unidad ? `<span style="font-size:11px;color:var(--text-muted,#6b7280);">${escHtml(cb.dataset.unidad)}</span>` : ''}
            <button type="button" onclick="_quitarParamSeleccionado('${cb.value}')"
                    style="background:none;border:none;cursor:pointer;color:var(--verde,#2e7d32);opacity:.6;padding:0 2px;font-size:14px;line-height:1;"
                    title="Quitar">×</button>
        </div>
    `).join('');
}

window._quitarParamSeleccionado = function(id) {
    const cb = document.querySelector(`.check-plantilla-param[value="${id}"]`);
    if (cb) { cb.checked = false; _actualizarPanelSeleccionados(); }
};

function _filtrarListaParams(termino) {
    const t = termino.toLowerCase().trim();
    document.querySelectorAll('.plantilla-param-row').forEach(row => {
        const nombre = row.querySelector('span')?.textContent.toLowerCase() || '';
        row.style.display = (!t || nombre.includes(t)) ? '' : 'none';
    });
}

async function _guardarPlantilla() {
    const nombre = document.getElementById('plantillaNombre').value.trim();
    if (!nombre) {
        document.getElementById('plantillaNombre').classList.add('campo-error');
        return;
    }
    document.getElementById('plantillaNombre').classList.remove('campo-error');

    const descripcion = document.getElementById('plantillaDescripcion').value.trim() || null;
    const parametroIds = [..._plantillaParamsSeleccionados];
    const editId = document.getElementById('plantillaEditId').value;
    const body = { nombre, descripcion, parametroIds };

    const token = localStorage.getItem('token');
    const btn = document.getElementById('btnGuardarPlantilla');
    btn.disabled = true;
    try {
        const url = editId ? `${API_URL}/plantillas/${editId}` : `${API_URL}/plantillas`;
        const method = editId ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        mostrarToast(editId ? 'Plantilla actualizada.' : 'Plantilla creada.', 'success');
        await _cargarPlantillasTodas();
        document.getElementById('plantillaFormOverlay').classList.remove('visible');
        _renderTablaPlantillas();
    } catch (e) {
        mostrarToast('Error al guardar la plantilla.', 'danger');
    } finally {
        btn.disabled = false;
    }
}

function _renderTablaPlantillas() {
    const filtrados = _plantillasData.filter(p =>
        !_plantillaFiltro ||
        p.nombre.toLowerCase().includes(_plantillaFiltro) ||
        (p.descripcion || '').toLowerCase().includes(_plantillaFiltro)
    );
    const total = filtrados.length;
    const inicio = (_plantillaPagina - 1) * PLANTILLA_POR_PAG;
    const pagina = filtrados.slice(inicio, inicio + PLANTILLA_POR_PAG);
    const tbody = document.getElementById('tablaPlantillasBody');

    if (total === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:24px;color:#6b7280;font-size:13px;">
            ${_plantillaFiltro ? 'Sin resultados' : 'No hay plantillas configuradas aún'}
        </td></tr>`;
        document.getElementById('paginadorPlantillas').innerHTML = '';
        return;
    }

    tbody.innerHTML = pagina.map(p => `
        <tr style="${!p.activo ? 'opacity:.55;' : ''}">
            <td style="font-weight:500">${escHtml(p.nombre)}${!p.activo ? ' <span style="font-size:11px;color:#b91c1c">(inactiva)</span>' : ''}</td>
            <td style="font-size:13px;color:#6b7280">${escHtml(p.descripcion || '—')}</td>
            <td style="font-size:13px">
                <span style="display:inline-flex;align-items:center;gap:4px;background:#f3f4f6;border-radius:12px;padding:2px 8px;font-size:12px;color:#374151;">
                    <i class="bi bi-list-check"></i> ${(p.parametros || []).length}
                </span>
            </td>
            <td>
                <div style="display:flex;gap:4px;">
                    <button class="btn-accion" onclick="_editarPlantilla(${p.id})" title="Editar">
                        <i class="bi bi-pencil"></i>
                    </button>
                    ${p.activo
                        ? `<button class="btn-accion btn-accion-gris" onclick="_togglePlantilla(${p.id}, false)" title="Desactivar">
                            <i class="bi bi-archive"></i>
                           </button>`
                        : `<button class="btn-accion btn-accion-verde" onclick="_togglePlantilla(${p.id}, true)" title="Activar">
                            <i class="bi bi-arrow-repeat"></i>
                           </button>`
                    }
                    <button class="btn-accion btn-accion-rojo" onclick="_eliminarPlantilla(${p.id}, '${escHtml(p.nombre)}')" title="Eliminar">
                        <i class="bi bi-trash3"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    // Paginador
    const totalPags = Math.ceil(total / PLANTILLA_POR_PAG);
    document.getElementById('paginadorPlantillas').innerHTML = totalPags <= 1 ? '' : `
        <button onclick="_plantillaIrPag(${_plantillaPagina - 1})" ${_plantillaPagina === 1 ? 'disabled' : ''}>‹</button>
        <span>${_plantillaPagina} / ${totalPags}</span>
        <button onclick="_plantillaIrPag(${_plantillaPagina + 1})" ${_plantillaPagina === totalPags ? 'disabled' : ''}>›</button>
    `;
}

window._plantillaIrPag = function(p) {
    _plantillaPagina = p;
    _renderTablaPlantillas();
};

window._editarPlantilla = function(id) {
    const p = _plantillasData.find(x => x.id === id);
    if (p) _abrirModalPlantillaForm(p);
};

window._togglePlantilla = async function(id, activar) {
    const token = localStorage.getItem('token');
    try {
        const endpoint = activar ? 'activar' : 'desactivar';
        const res = await fetch(`${API_URL}/plantillas/${id}/${endpoint}`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error();
        mostrarToast(activar ? 'Plantilla activada.' : 'Plantilla desactivada.', 'success');
        await _cargarPlantillasTodas();
        _renderTablaPlantillas();
    } catch {
        mostrarToast('Error al actualizar la plantilla.', 'danger');
    }
};

window._eliminarPlantilla = async function(id, nombre) {
    const ok = await UI.confirmar({
        titulo: `¿Eliminar "${nombre}"?`,
        subtexto: 'Esta acción no se puede deshacer.',
        textoConfirmar: 'Eliminar',
        tipo: 'danger',
    });
    if (!ok) return;
    const token = localStorage.getItem('token');
    try {
        const res = await fetch(`${API_URL}/plantillas/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error();
        mostrarToast('Plantilla eliminada.', 'success');
        await _cargarPlantillasTodas();
        _renderTablaPlantillas();
    } catch {
        mostrarToast('No se pudo eliminar la plantilla.', 'danger');
    }
};

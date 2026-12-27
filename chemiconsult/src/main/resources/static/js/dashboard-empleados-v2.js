// ════════════════════════════════════════════════════════════════
//  dashboard-empleados-v2.js — Adaptado al nuevo diseño (100% API)
// ════════════════════════════════════════════════════════════════

// ── Guard: solo EMPLEADO e IT ──
const rol = (localStorage.getItem("userRole") || "").toUpperCase();
if (!localStorage.getItem("token") || rol === "ROLE_CLIENTE") {
    window.location.href = "login.html";
}

// ── Datos del usuario ──
const userEmail = localStorage.getItem("userEmail");
const userName = localStorage.getItem("userName");
const nombre = userName || userEmail || "Usuario";
const iniciales = nombre
    .split(" ")
    .map((p) => p[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

// ── Header ──
const elHeaderNombre = document.getElementById("header-nombre");
const elHeaderRol    = document.getElementById("header-rol");
const elHeaderAvatar = document.getElementById("header-avatar");
if (elHeaderNombre) elHeaderNombre.textContent = nombre;
if (elHeaderRol)    elHeaderRol.textContent = rol === "ROLE_IT" ? "IT" : "Empleado";
if (elHeaderAvatar) elHeaderAvatar.textContent = iniciales;

// ── Fecha ──
const hoyStr = new Date().toLocaleDateString("es-AR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
});
const elFechaHoy = document.getElementById("fecha-hoy");
if (elFechaHoy) {
    elFechaHoy.textContent = hoyStr.charAt(0).toUpperCase() + hoyStr.slice(1);
}

// ── Sidebar: Tema y colapsar ──
(function initSidebar() {
    const savedTheme = localStorage.getItem("theme") || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);
    const themeIcon = document.getElementById("themeIcon");
    const themeText = document.getElementById("themeText");
    if (themeIcon) themeIcon.className = savedTheme === "dark" ? "bi bi-sun" : "bi bi-moon";
    if (themeText) themeText.textContent = savedTheme === "dark" ? "Modo claro" : "Modo oscuro";
})();

window.toggleTheme = function () {
    const root = document.documentElement;
    const isDark = root.getAttribute("data-theme") === "dark";
    const next = isDark ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    const themeIcon = document.getElementById("themeIcon");
    const themeText = document.getElementById("themeText");
    if (themeIcon) themeIcon.className = isDark ? "bi bi-moon" : "bi bi-sun";
    if (themeText) themeText.textContent = isDark ? "Modo oscuro" : "Modo claro";
};

window.toggleSidebar = function () {
    const sb = document.getElementById("sidebar");
    if (!sb) return;
    const collapsed = sb.classList.toggle("collapsed");
    const icon = document.getElementById("collapseIcon");
    if (icon) icon.className = collapsed ? "bi bi-chevron-right" : "bi bi-chevron-left";
};

// ── Variables globales de datos ──
let allEstudios = [];
let allMuestras = [];
let filteredMuestras = [];
let currentFilter = "todos";
let searchQuery = "";
let currentPage = 1;
let perPage = 10;

const ESTADOS_VISIBLES = new Set([
    "PENDIENTE",
    "EN_PROCESO",
    "DEMORADA",
    "COMPLETO_SIN_INFORME",
]);

// Caches para popovers KPI
let agendaSemanaDatos   = [];
let agendaHoyDatos      = [];
let agendaTodosDatos    = [];
let stockBajosDatos     = [];
let stockMediosDatos    = [];
let stockAltosDatos     = [];
let tareasProgresoDatos = [];
let tareasTodoDatos     = [];
let tareasRevisionDatos = [];

// ── Helpers ──
function normalizarEstado(estado) {
    return (estado || "").toString().toUpperCase().replace(/\s+/g, "_");
}

function labelEstado(estado) {
    const map = {
        PENDIENTE: "Pendiente",
        EN_PROCESO: "En proceso",
        COMPLETO_SIN_INFORME: "Completo sin informe",
        DEMORADA: "Demorada",
        COMPLETO: "Completo",
        CANCELADO: "Cancelado",
    };
    return map[normalizarEstado(estado)] || (estado || "-");
}

function parseFecha(valor) {
    if (!valor || valor === "-") return null;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(valor)) {
        const [d, m, y] = valor.split("/");
        return new Date(y, m - 1, d);
    }
    const f = new Date(valor);
    return isNaN(f.getTime()) ? null : f;
}

function formatearFechaDMY(valor) {
    if (!valor || valor === "-") return "-";
    if (typeof valor === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(valor))
        return valor;
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    const dia = String(fecha.getDate()).padStart(2, "0");
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const anio = fecha.getFullYear();
    return `${dia}/${mes}/${anio}`;
}

function calcularDiasAtraso(fechaLimite) {
    const f = parseFecha(fechaLimite);
    if (!f) return 0;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    f.setHours(0, 0, 0, 0);
    return Math.max(0, Math.ceil((hoy - f) / 86400000));
}

function escHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
}

// ── Toast ──
let _toastTimer = null;
function mostrarToast(msg) {
    const toast = document.getElementById("toastConfirm") || document.getElementById("toast");
    if (!toast) return;
    const msgEl = document.getElementById("toastMsg");
    if (msgEl) msgEl.textContent = msg;
    else toast.textContent = msg;
    toast.classList.add("visible", "show");
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => {
        toast.classList.remove("visible", "show");
    }, 3200);
}

// ════════════════════════════════
//  HELPER AUTENTICADO
// ════════════════════════════════
async function fetchDash(url, opts = {}) {
    const token = localStorage.getItem("token");
    const headers = { ...(opts.headers || {}), Authorization: `Bearer ${token}` };
    const resp = await fetch(url, { ...opts, headers });
    if (resp.status === 401) window.location.href = "/login.html";
    return resp;
}

// ════════════════════════════════
//  FILTRO DE TABLA, BUSCADOR Y CONTADORES
// ════════════════════════════════
function actualizarContadoresPills() {
    const counts = {
        todos:                allMuestras.length,
        PENDIENTE:            allMuestras.filter((m) => normalizarEstado(m.estado) === "PENDIENTE").length,
        EN_PROCESO:           allMuestras.filter((m) => normalizarEstado(m.estado) === "EN_PROCESO").length,
        COMPLETO_SIN_INFORME: allMuestras.filter((m) => normalizarEstado(m.estado) === "COMPLETO_SIN_INFORME").length,
        DEMORADA:             allMuestras.filter((m) => normalizarEstado(m.estado) === "DEMORADA").length,
        CANCELADO:            allEstudios.filter((m) => normalizarEstado(m.estado) === "CANCELADO").length,
    };
    const mapIds = {
        todos:                "cnt-todas",
        PENDIENTE:            "cnt-pendientes",
        EN_PROCESO:           "cnt-en-proceso",
        COMPLETO_SIN_INFORME: "cnt-sin-informe",
        DEMORADA:             "cnt-demoradas",
        CANCELADO:            "cnt-canceladas",
    };
    Object.entries(mapIds).forEach(([estado, id]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = counts[estado] ?? 0;
    });
}

function aplicarFiltros() {
    let base;
    if (currentFilter === "todos") {
        base = [...allMuestras];
    } else if (currentFilter === "CANCELADO") {
        base = allEstudios
            .filter((m) => normalizarEstado(m.estado) === "CANCELADO")
            .sort((a, b) => {
                const fa = parseFecha(a.fechaAlta), fb = parseFecha(b.fechaAlta);
                if (!fa && !fb) return 0;
                if (!fa) return 1;
                if (!fb) return -1;
                return fb - fa;
            })
            .slice(0, 20);
    } else {
        base = allMuestras.filter((m) => normalizarEstado(m.estado) === currentFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
        base = base.filter(
            (m) =>
                String(m.codigo || "").toLowerCase().includes(q) ||
                String(m.cliente || "").toLowerCase().includes(q) ||
                String(m.tipo || "").toLowerCase().includes(q)
        );
    }

    filteredMuestras = base;
    currentPage = 1;
    renderPage();
}

function filtrarTabla(estado, btn) {
    currentFilter = estado;
    document.querySelectorAll(".pill, .filtro-btn").forEach((b) => {
        const active = btn ? b === btn : b.dataset.filter === estado;
        b.classList.toggle("active", active);
    });
    cerrarMenuFlotante();
    aplicarFiltros();
}

document.getElementById("searchInput")?.addEventListener("input", function () {
    searchQuery = this.value || "";
    cerrarMenuFlotante();
    aplicarFiltros();
});

// ════════════════════════════════
//  BADGES (ESTILO NUEVO)
// ════════════════════════════════
function badgeHTML(estado) {
    const e = normalizarEstado(estado || "");
    if (e === "DEMORADA") {
        return (
            `<span class="badge badge-info">En proceso</span>` +
            `<span class="badge badge-danger"><i class="bi bi-clock"></i> Demorada</span>`
        );
    }
    const map = {
        PENDIENTE:            { cls: "badge-gray",   icon: "" },
        EN_PROCESO:           { cls: "badge-info",   icon: "" },
        COMPLETO_SIN_INFORME: { cls: "badge-warn",   icon: `<i class="bi bi-exclamation-triangle"></i> ` },
        COMPLETO:             { cls: "badge-ok",     icon: `<i class="bi bi-check2"></i> ` },
        CANCELADO:            { cls: "badge-gray",   icon: "" },
    };
    const cfg = map[e] || { cls: "badge-gray", icon: "" };
    return `<span class="badge ${cfg.cls}">${cfg.icon}${labelEstado(e)}</span>`;
}

// ════════════════════════════════
//  TABLA, PAGINACIÓN Y MENÚ FLOTANTE
// ════════════════════════════════
let _activeMenuSample = null;
let _activeDotsBtn = null;

function abrirMenuFlotante(e, id, codigo, estado, btnEl) {
    e.stopPropagation();
    const menu = document.getElementById("floatingMenu");
    if (!menu) return;

    if (menu.classList.contains("show") && _activeMenuSample?.id === String(id)) {
        cerrarMenuFlotante();
        return;
    }

    cerrarTodosLosPopoversKPI();
    cerrarMenuFlotante();

    _activeMenuSample = { id: String(id), codigo, estado: normalizarEstado(estado) };
    _activeDotsBtn = btnEl;
    btnEl.classList.add("open");

    const btnCancelar = menu.querySelector("[data-menu-action='cancelar']");
    if (btnCancelar) {
        btnCancelar.style.display = _activeMenuSample.estado !== "CANCELADO" ? "" : "none";
    }

    menu.classList.add("show");
    const rect = btnEl.getBoundingClientRect();
    const menuW = menu.offsetWidth || 175;
    const menuH = menu.offsetHeight || 130;
    const left = Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8));
    const top = Math.min(rect.bottom + 6, window.innerHeight - menuH - 8);
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
}

function cerrarMenuFlotante() {
    const menu = document.getElementById("floatingMenu");
    if (menu) menu.classList.remove("show");
    if (_activeDotsBtn) {
        _activeDotsBtn.classList.remove("open");
        _activeDotsBtn = null;
    }
    _activeMenuSample = null;
}

document.getElementById("floatingMenu")?.addEventListener("click", (e) => {
    e.stopPropagation();
    const btn = e.target.closest("button[data-menu-action]");
    if (!btn || !_activeMenuSample) return;
    const { id, codigo } = _activeMenuSample;
    const action = btn.dataset.menuAction;
    cerrarMenuFlotante();
    if (action === "detalle")  verDetalle(id);
    if (action === "archivos") abrirAltaInforme(id, codigo);
    if (action === "cancelar") abrirModalCancelar(id, codigo);
});

function renderPage() {
    const tablaBody = document.getElementById("tablaMuestrasBody");
    const pagInfo = document.getElementById("pagInfoEmpleado");
    const pagControls = document.getElementById("pagControlsEmpleado");
    if (!tablaBody || !pagInfo || !pagControls) return;

    const total = filteredMuestras.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * perPage;
    const end = Math.min(start + perPage, total);

    if (total === 0) {
        tablaBody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--text-sec);">No se encontraron muestras con los filtros actuales.</td></tr>`;
    } else {
        tablaBody.innerHTML = filteredMuestras.slice(start, end).map((m) => {
            const estadoNorm = normalizarEstado(m.estado);
            const isDemorada = estadoNorm === "DEMORADA";
            const atraso = isDemorada ? calcularDiasAtraso(m.fecha) : 0;

            let btnPrincipal = "";
            if (estadoNorm === "PENDIENTE") {
                btnPrincipal = `
                    <button type="button" class="btn-action btn-completar btn-avanzar"
                            data-id="${m.id}" data-estado="${estadoNorm}" title="Iniciar análisis">
                        <i class="bi bi-play-fill"></i> Iniciar
                    </button>`;
            } else if (estadoNorm === "EN_PROCESO" || isDemorada) {
                btnPrincipal = `
                    <button type="button" class="btn-action btn-completar btn-avanzar"
                            data-id="${m.id}" data-estado="${estadoNorm}" title="Marcar completo">
                        <i class="bi bi-check2-square"></i> Completar
                    </button>`;
            } else if (estadoNorm === "COMPLETO_SIN_INFORME") {
                btnPrincipal = `
                    <button type="button" class="btn-action btn-informe btn-pdf"
                            data-id="${m.id}" title="Generar informe PDF">
                        <i class="bi bi-file-earmark-text"></i> Informe
                    </button>`;
            }

            const fechaLimFmt = formatearFechaDMY(m.fecha);
            const fechaLimHtml = isDemorada
                ? `<span style="color:#dc2626; font-weight:600;">${fechaLimFmt}</span>${atraso > 0 ? `<span class="delay-tag">${atraso}d</span>` : ""}`
                : fechaLimFmt;

            return `
                <tr data-estado="${estadoNorm}" data-id="${m.id}" class="${isDemorada ? "row-delayed" : ""}">
                    <td class="proto-cell">#${escHtml(m.codigo)}</td>
                    <td>${escHtml(m.cliente)}</td>
                    <td>${escHtml(m.tipo)}</td>
                    <td>${badgeHTML(m.estado)}</td>
                    <td>${escHtml(m.fechaAlta || "-")}</td>
                    <td>${fechaLimHtml}</td>
                    <td class="actions-cell">
                        <div class="actions-group">
                            ${btnPrincipal}
                            <button type="button" class="btn-dots btn-kebab-float"
                                    data-id="${m.id}"
                                    data-codigo="${escHtml(m.codigo)}"
                                    data-estado="${estadoNorm}"
                                    title="Más acciones" aria-label="Más acciones">
                                <i class="bi bi-three-dots-vertical"></i>
                            </button>
                        </div>
                    </td>
                </tr>`;
        }).join("");
    }

    pagInfo.textContent = total === 0
        ? "Mostrando 0 de 0"
        : `Mostrando ${start + 1}–${end} de ${total}`;

    pagControls.innerHTML = "";
    const makeBtn = (html, disabled, active, onClick) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `page-btn${active ? " active" : ""}`;
        b.disabled = disabled;
        b.innerHTML = html;
        if (!disabled) b.addEventListener("click", onClick);
        return b;
    };

    pagControls.appendChild(
        makeBtn(`<i class="bi bi-chevron-left"></i>`, currentPage === 1, false, () => {
            currentPage--;
            renderPage();
        })
    );
    for (let i = 1; i <= totalPages; i++) {
        pagControls.appendChild(
            makeBtn(String(i), false, i === currentPage, () => {
                currentPage = i;
                renderPage();
            })
        );
    }
    pagControls.appendChild(
        makeBtn(`<i class="bi bi-chevron-right"></i>`, currentPage === totalPages, false, () => {
            currentPage++;
            renderPage();
        })
    );
}

document.getElementById("selectPorPaginaEmpleado")?.addEventListener("change", function () {
    perPage = parseInt(this.value, 10) || 10;
    currentPage = 1;
    renderPage();
});

// Delegación de clicks en la tabla
document.addEventListener("click", function (e) {
    const btnKebab = e.target.closest(".btn-kebab-float");
    if (btnKebab) {
        abrirMenuFlotante(
            e,
            btnKebab.dataset.id,
            btnKebab.dataset.codigo,
            btnKebab.dataset.estado,
            btnKebab
        );
        return;
    }

    const btnAvanzar = e.target.closest(".btn-avanzar");
    if (btnAvanzar) {
        cerrarMenuFlotante();
        avanzarEstado(btnAvanzar.dataset.id, btnAvanzar.dataset.estado, btnAvanzar);
        return;
    }

    const btnPdf = e.target.closest(".btn-pdf");
    if (btnPdf) {
        cerrarMenuFlotante();
        generarInformeDesdeDash(btnPdf.dataset.id);
        return;
    }

    const fila = e.target.closest("#tablaMuestrasBody tr[data-id]");
    if (fila && !e.target.closest(".actions-cell")) {
        cerrarMenuFlotante();
        verDetalle(fila.dataset.id);
        return;
    }

    if (!e.target.closest("#floatingMenu")) cerrarMenuFlotante();
    if (!e.target.closest(".kpi-popover") && !e.target.closest(".kpi-stat.clickable")) {
        cerrarTodosLosPopoversKPI();
    }
});

window.addEventListener("scroll", () => cerrarMenuFlotante(), true);
window.addEventListener("resize", () => cerrarMenuFlotante());

// ════════════════════════════════
//  CARGAR ESTUDIOS
// ════════════════════════════════
async function cargarEstudios() {
    const tablaBody = document.getElementById("tablaMuestrasBody");
    if (!tablaBody) return;
    tablaBody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:1.5rem; color:var(--text-sec);">Cargando muestras...</td></tr>`;
    try {
        const resp = await fetchDash(`${API_BASE}/api/estudios/activas`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const estudios = await resp.json();
        mostrarMuestras(estudios || []);
    } catch (err) {
        console.error("Error cargando estudios:", err);
        tablaBody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:1.5rem; color:#dc2626;">Error al cargar muestras.</td></tr>`;
    }
}

function mostrarMuestras(estudios) {
    const mapped = Array.isArray(estudios)
        ? estudios.map((est) => ({
            id: est.id || est._id || est.codigo || est.protocolo || null,
            codigo: est.nroProtocolo || est.protocolo || est.codigo || est.id || "-",
            cliente: est.cliente || est.clienteNombre || est.customer || "-",
            tipo: est.tipoMuestraNombre || est.tipo || est.tipoAnalisis || est.tipo_de_analisis || "-",
            estado: est.estado || est.status || "-",
            tieneInforme: (est.estado || est.status || "").toString().toUpperCase() === "COMPLETO",
            fechaAlta: formatearFechaDMY(
                est.fechaIngreso || est.fechaAlta || est.fecha_alta ||
                est.fechaCreacion || est.fecha_creacion || est.createdDate ||
                est.createdAt || est.fechaDeAlta || "-"
            ),
            fecha: est.fechaEntrega || est.fecha_entrega || est.deliveryDate || est.fecha || "-",
        }))
        : [];

    allEstudios = mapped;
    allMuestras = mapped
        .filter((m) => ESTADOS_VISIBLES.has(normalizarEstado(m.estado)))
        .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));

    actualizarContadoresPills();
    actualizarKPIs();
    aplicarFiltros();
}

function actualizarKPIs() {
    const pendientes         = allEstudios.filter((m) => normalizarEstado(m.estado) === "PENDIENTE").length;
    const enProceso          = allEstudios.filter((m) => normalizarEstado(m.estado) === "EN_PROCESO").length;
    const demoradas          = allEstudios.filter((m) => normalizarEstado(m.estado) === "DEMORADA").length;
    const completoSinInforme = allEstudios.filter((m) => normalizarEstado(m.estado) === "COMPLETO_SIN_INFORME").length;
    const activas            = pendientes + enProceso + demoradas + completoSinInforme;

    const elActivas    = document.getElementById("hub-activas");
    const elDemoradas  = document.getElementById("hub-demoradas");
    const elSinInforme = document.getElementById("hub-sin-informe");

    if (elActivas)    elActivas.textContent = activas;
    if (elDemoradas)  elDemoradas.textContent = demoradas;
    if (elSinInforme) elSinInforme.textContent = completoSinInforme;

    renderGraficoMes();
}

// ════════════════════════════════
//  GRÁFICO DE DONA SVG INTERACTIVO (API /kpi-mes)
// ════════════════════════════════
let _graficoOffset = 0; // 0 = mes actual, -1 = mes anterior...
let _activeDonutKey = null;
let _currentKpiMes = { pendientes: 0, enProceso: 0, completadas: 0, canceladas: 0, total: 0 };

const DONUT_SERIES = [
    { key: "pendientes",  label: "Pendientes", color: "#f59e0b" },
    { key: "enProceso",   label: "En proceso", color: "#0d6efd" },
    { key: "completadas", label: "Finalizadas", color: "#5EA504" },
    { key: "canceladas",  label: "Canceladas", color: "#9ca3af" },
];

async function renderGraficoMes() {
    const ahora = new Date();
    const target = new Date(ahora.getFullYear(), ahora.getMonth() + _graficoOffset, 1);
    const mes  = target.getMonth();
    const anio = target.getFullYear();

    const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    const labelStr = `${MESES[mes]} ${anio}`;
    const elLabel = document.getElementById("graficoMesLabel");
    if (elLabel) elLabel.textContent = labelStr;

    const btnSig = document.getElementById("btnGraficoSiguiente");
    if (btnSig) btnSig.disabled = _graficoOffset >= 0;

    const container = document.getElementById("donutWidgetBody");
    if (!container) return;

    let kpi = { pendientes: 0, enProceso: 0, completadas: 0, canceladas: 0, total: 0 };
    try {
        const r = await fetchDash(`${API_BASE}/api/estudios/kpi-mes?year=${anio}&month=${mes + 1}`);
        if (r.ok) kpi = await r.json();
    } catch (_) {}

    _currentKpiMes = kpi;
    _activeDonutKey = null;
    hideDonutTooltip();

    const total = kpi.total ?? 0;
    if (total === 0) {
        container.innerHTML = `
            <div class="donut-empty-box">
                <i class="bi bi-inbox"></i>
                <div class="donut-empty-num">0</div>
                <p class="donut-empty-txt">Sin muestras ingresadas en ${labelStr}</p>
                ${_graficoOffset !== 0 ? `<button type="button" class="btn-jump-active" id="btnVolverMesActual"><i class="bi bi-arrow-counterclockwise"></i> Ver mes actual</button>` : ""}
            </div>`;
        document.getElementById("btnVolverMesActual")?.addEventListener("click", () => {
            _graficoOffset = 0;
            renderGraficoMes();
        });
        return;
    }

    const r = 68;
    const circumference = 2 * Math.PI * r;
    let offset = 0;

    const slicesSvg = DONUT_SERIES.map((cfg) => {
        const val = kpi[cfg.key] || 0;
        if (val <= 0) return "";
        const dash = (val / total) * circumference;
        const seg = `<circle class="donut-slice" data-key="${cfg.key}" cx="95" cy="95" r="${r}"
            stroke="${cfg.color}" stroke-dasharray="${dash} ${circumference}" stroke-dashoffset="${-offset}" />`;
        offset += dash;
        return seg;
    }).join("");

    const legendHtml = DONUT_SERIES.map((cfg) => `
        <div class="donut-legend-item" data-key="${cfg.key}">
            <span class="donut-legend-left">
                <span class="donut-dot" style="background:${cfg.color};"></span>
                <span>${cfg.label}</span>
            </span>
            <span class="donut-legend-val">${kpi[cfg.key] || 0}</span>
        </div>`).join("");

    container.innerHTML = `
        <div class="donut-wrap">
            <svg class="donut-svg" viewBox="0 0 190 190" aria-label="Distribución de muestras de ${labelStr}">
                <circle cx="95" cy="95" r="${r}" fill="none" stroke="var(--borde-soft)" stroke-width="24" />
                ${slicesSvg}
            </svg>
            <div class="donut-center">
                <span class="donut-total">${total}</span>
                <span class="donut-sub">muestras</span>
            </div>
        </div>
        <div class="donut-legend">${legendHtml}</div>`;

    container.querySelectorAll(".donut-slice").forEach((el) => {
        const key = el.dataset.key;
        const cfg = DONUT_SERIES.find((c) => c.key === key);
        el.addEventListener("mouseenter", (ev) => {
            highlightDonut(key);
            moveDonutTooltip(ev, cfg.label, kpi[key] || 0, total);
        });
        el.addEventListener("mousemove", (ev) => moveDonutTooltip(ev, cfg.label, kpi[key] || 0, total));
        el.addEventListener("mouseleave", clearDonutHighlight);
    });

    container.querySelectorAll(".donut-legend-item").forEach((el) => {
        const key = el.dataset.key;
        el.addEventListener("mouseenter", () => highlightDonut(key));
        el.addEventListener("mouseleave", clearDonutHighlight);
        el.addEventListener("click", () => {
            _activeDonutKey = _activeDonutKey === key ? null : key;
            if (_activeDonutKey) highlightDonut(_activeDonutKey);
            else clearDonutHighlight();
        });
    });
}

function highlightDonut(key) {
    if (_activeDonutKey && _activeDonutKey !== key) return;
    document.querySelectorAll(".donut-slice").forEach((el) => {
        const match = el.dataset.key === key;
        el.classList.toggle("is-hovered", match);
        el.classList.toggle("is-dimmed", !match);
    });
    document.querySelectorAll(".donut-legend-item").forEach((el) => {
        el.classList.toggle("is-active", el.dataset.key === key);
    });
}

function clearDonutHighlight() {
    hideDonutTooltip();
    if (_activeDonutKey) {
        highlightDonut(_activeDonutKey);
        return;
    }
    document.querySelectorAll(".donut-slice").forEach((el) => el.classList.remove("is-hovered", "is-dimmed"));
    document.querySelectorAll(".donut-legend-item").forEach((el) => el.classList.remove("is-active"));
}

function moveDonutTooltip(event, label, value, total) {
    const tt = document.getElementById("donutTooltip");
    if (!tt) return;
    const pct = total > 0 ? ((value / total) * 100).toFixed(1) : "0.0";
    tt.textContent = `${label}: ${value} (${pct}%)`;
    tt.style.left = `${event.clientX}px`;
    tt.style.top = `${event.clientY}px`;
    tt.classList.add("show");
}

function hideDonutTooltip() {
    document.getElementById("donutTooltip")?.classList.remove("show");
}

document.getElementById("btnGraficoAnterior")?.addEventListener("click", () => {
    _graficoOffset--;
    renderGraficoMes();
});
document.getElementById("btnGraficoSiguiente")?.addEventListener("click", () => {
    if (_graficoOffset >= 0) return;
    _graficoOffset++;
    renderGraficoMes();
});

// ════════════════════════════════
//  POPOVERS DE KPIS (CLICK) — 100% API
// ════════════════════════════════
let _activeKpiKey = null;
let _activeKpiPopId = null;
let _activeKpiStatEl = null;

function cerrarTodosLosPopoversKPI() {
    document.querySelectorAll(".kpi-popover.show").forEach((p) => p.classList.remove("show"));
    if (_activeKpiStatEl) {
        _activeKpiStatEl.classList.remove("is-open");
        _activeKpiStatEl = null;
    }
    _activeKpiKey = null;
    _activeKpiPopId = null;
}

window.toggleKpiPopover = function (e, key, statEl, popId) {
    e.stopPropagation();
    const pop = document.getElementById(popId);
    if (!pop) return;

    if (pop.classList.contains("show") && _activeKpiKey === key && _activeKpiPopId === popId) {
        cerrarTodosLosPopoversKPI();
        return;
    }

    cerrarMenuFlotante();
    cerrarTodosLosPopoversKPI();

    _activeKpiKey = key;
    _activeKpiPopId = popId;
    _activeKpiStatEl = statEl;
    statEl.classList.add("is-open");

    let title = "", icon = "bi-info-circle", itemsHtml = "", emptyText = "Sin elementos.";

    if (key.startsWith("muestras-")) {
        const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
        let lista = [];
        if (key === "muestras-activas") {
            lista = allEstudios.filter((m) => ESTADOS_VISIBLES.has(normalizarEstado(m.estado)));
            title = `${lista.length} ACTIVAS`; icon = "bi-droplet-fill"; emptyText = "Sin muestras activas.";
        } else if (key === "muestras-demoradas") {
            lista = allEstudios.filter((m) => normalizarEstado(m.estado) === "DEMORADA");
            title = `${lista.length} DEMORADAS`; icon = "bi-exclamation-circle-fill"; emptyText = "Sin muestras demoradas.";
        } else if (key === "muestras-sin-informe") {
            lista = allEstudios.filter((m) => normalizarEstado(m.estado) === "COMPLETO_SIN_INFORME");
            title = `${lista.length} SIN INFORME`; icon = "bi-file-earmark-text-fill"; emptyText = "Sin muestras pendientes de informe.";
        }
        itemsHtml = lista.map((s) => {
            const st = normalizarEstado(s.estado);
            const dot = st === "DEMORADA" ? "#dc2626" : st === "COMPLETO_SIN_INFORME" ? "#f59e0b" : "#5EA504";
            const atraso = st === "DEMORADA" ? calcularDiasAtraso(s.fecha) : 0;
            const pill = st === "DEMORADA"
                ? `<span class="kpi-popover-pill danger">${atraso > 0 ? atraso + "d tarde" : "Demorada"}</span>`
                : st === "COMPLETO_SIN_INFORME"
                    ? `<span class="kpi-popover-pill warn">Sin informe</span>`
                    : `<span class="kpi-popover-pill info">${labelEstado(st)}</span>`;
            return `
                <div class="kpi-popover-item" data-open-detalle="${s.id}">
                    <div class="kpi-popover-left">
                        <span class="kpi-popover-dot" style="background:${dot};"></span>
                        <span class="kpi-popover-name" title="${escHtml(s.cliente)}">${escHtml(s.cliente)}</span>
                    </div>
                    <div class="kpi-popover-right">
                        <span class="kpi-popover-proto">${escHtml(s.codigo)}</span>
                        ${pill}
                    </div>
                </div>`;
        }).join("");
    } else if (key.startsWith("agenda-")) {
        const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
        const lista = key === "agenda-semana" ? agendaSemanaDatos : key === "agenda-hoy" ? agendaHoyDatos : agendaTodosDatos;
        title = `${lista.length} ${key === "agenda-semana" ? "ESTA SEMANA" : key === "agenda-hoy" ? "HOY" : "PENDIENTES"}`;
        icon = "bi-calendar-event-fill";
        emptyText = "Sin eventos en esta categoría.";
        itemsHtml = lista.map((m) => {
            const f = parseFecha(m.fecha || m.fechaProgramada || m.fechaMuestreo || m.fechaInicio);
            const dias = f ? Math.ceil((f - hoy) / 86400000) : null;
            const pillTxt = dias === 0 ? "Hoy" : dias === 1 ? "Mañana" : f ? formatearFechaDMY(f) : "—";
            const pillCls = dias === 0 ? "info" : (dias !== null && dias < 0) ? "danger" : "warn";
            const nombreEv = m.cliente || m.clienteNombre || m.nombreCliente || (m.tipo || "Evento");
            return `
                <div class="kpi-popover-item">
                    <div class="kpi-popover-left">
                        <span class="kpi-popover-dot" style="background:#0d6efd;"></span>
                        <span class="kpi-popover-name">${escHtml(nombreEv)}</span>
                    </div>
                    <div class="kpi-popover-right">
                        <span class="kpi-popover-pill ${pillCls}">${pillTxt}</span>
                    </div>
                </div>`;
        }).join("");
    } else if (key.startsWith("stock-")) {
        const isCrit = key === "stock-critico";
        const isBajo = key === "stock-bajo";
        const lista = isCrit ? stockBajosDatos : isBajo ? stockMediosDatos : stockAltosDatos;
        title = `${lista.length} ${isCrit ? "CRÍTICO" : isBajo ? "STOCK BAJO" : "OK"}`;
        icon = isCrit ? "bi-exclamation-triangle-fill" : isBajo ? "bi-box-seam" : "bi-check-circle-fill";
        emptyText = "Sin insumos en este estado.";
        const dot = isCrit ? "#dc2626" : isBajo ? "#f59e0b" : "#5EA504";
        const pillCls = isCrit ? "danger" : isBajo ? "warn" : "info";
        const pillTxt = isCrit ? "Crítico" : isBajo ? "Bajo" : "OK";
        itemsHtml = lista.map((i) => `
            <div class="kpi-popover-item">
                <div class="kpi-popover-left">
                    <span class="kpi-popover-dot" style="background:${dot};"></span>
                    <span class="kpi-popover-name">${escHtml(i.nombre || "—")}</span>
                </div>
                <div class="kpi-popover-right">
                    <span class="kpi-popover-proto">${escHtml((i.categoria || "").replace(/_/g, " ").toLowerCase())}</span>
                    <span class="kpi-popover-pill ${pillCls}">${pillTxt}</span>
                </div>
            </div>`).join("");
    } else if (key.startsWith("tareas-")) {
        const isProg = key === "tareas-progreso";
        const isTodo = key === "tareas-todo";
        const lista = isProg ? tareasProgresoDatos : isTodo ? tareasTodoDatos : tareasRevisionDatos;
        title = `${lista.length} ${isProg ? "EN PROGRESO" : isTodo ? "PENDIENTES" : "EN REVISIÓN"}`;
        icon = isProg ? "bi-play-circle-fill" : isTodo ? "bi-hourglass-split" : "bi-eye-fill";
        emptyText = "Sin tareas en esta categoría.";
        const dot = isProg ? "#0d6efd" : isTodo ? "#f59e0b" : "#7c3aed";
        const pillCls = isProg ? "info" : "warn";
        const pillTxt = isProg ? "En progreso" : isTodo ? "Pendiente" : "Revisión";
        itemsHtml = lista.map((t) => `
            <div class="kpi-popover-item">
                <div class="kpi-popover-left">
                    <span class="kpi-popover-dot" style="background:${dot};"></span>
                    <span class="kpi-popover-name">${escHtml(t.title || t.titulo || "—")}</span>
                </div>
                <div class="kpi-popover-right">
                    <span class="kpi-popover-proto">${escHtml(t.assignedTo || t.nombreAsignado || t.userName || "")}</span>
                    <span class="kpi-popover-pill ${pillCls}">${pillTxt}</span>
                </div>
            </div>`).join("");
    }

    pop.innerHTML = `
        <div class="kpi-popover-head"><i class="bi ${icon}"></i><span>${title}</span></div>
        <div class="kpi-popover-list">${itemsHtml || `<div class="kpi-popover-empty">${emptyText}</div>`}</div>`;
    pop.classList.add("show");

    pop.querySelectorAll("[data-open-detalle]").forEach((el) => {
        el.addEventListener("click", () => {
            const id = el.dataset.openDetalle;
            cerrarTodosLosPopoversKPI();
            verDetalle(id);
        });
    });
};

// ════════════════════════════════
//  CARGA DE KPIs: TAREAS, STOCK, AGENDA
// ════════════════════════════════
async function cargarTareasKPI() {
    try {
        const r = await fetchDash(`${API_BASE}/api/task`);
        if (!r.ok) return;
        const tareas = await r.json();
        tareasProgresoDatos = tareas.filter((t) => t.status === "IN_PROGRESS");
        tareasTodoDatos     = tareas.filter((t) => t.status === "TODO");
        tareasRevisionDatos = tareas.filter((t) => t.status === "EN_REVISION");

        const elTodo     = document.getElementById("hub-tareas-todo");
        const elProgreso = document.getElementById("hub-tareas-progreso");
        const elRevision = document.getElementById("hub-tareas-revision");
        if (elTodo)     elTodo.textContent = tareasTodoDatos.length;
        if (elProgreso) elProgreso.textContent = tareasProgresoDatos.length;
        if (elRevision) elRevision.textContent = tareasRevisionDatos.length;
    } catch { /* no bloquea el dashboard */ }
}

async function cargarStockKPI() {
    try {
        const r = await fetchDash(`${API_BASE}/api/stock`);
        if (!r.ok) return;
        const items = await r.json();
        stockBajosDatos  = items.filter((i) => i.nivel === "BAJO");
        stockMediosDatos = items.filter((i) => i.nivel === "MEDIO");
        stockAltosDatos  = items.filter((i) => i.nivel === "ALTO");

        const elCritico = document.getElementById("hub-stock-critico");
        const elBajo    = document.getElementById("hub-stock-bajo");
        const elOk      = document.getElementById("hub-stock-ok");
        if (elCritico) elCritico.textContent = stockBajosDatos.length;
        if (elBajo)    elBajo.textContent    = stockMediosDatos.length;
        if (elOk)      elOk.textContent      = stockAltosDatos.length;
    } catch { /* no bloquea el dashboard */ }
}

async function cargarMustreosKPI() {
    try {
        const r = await fetchDash(`${API_BASE}/api/muestreos`);
        if (!r.ok) return;
        const muestreos = await r.json();
        const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
        const finSemana = new Date(hoy.getTime() + 7 * 86400000);
        const pendientes = muestreos.filter((m) => m.estado === "PENDIENTE" || m.estado === "CONFIRMADO");
        const getFecha = (m) => parseFecha(m.fecha || m.fechaProgramada || m.fechaMuestreo || m.fechaInicio);

        agendaSemanaDatos = pendientes.filter((m) => { const f = getFecha(m); return f && f >= hoy && f <= finSemana; });
        agendaHoyDatos    = pendientes.filter((m) => { const f = getFecha(m); return f && f.toDateString() === hoy.toDateString(); });
        agendaTodosDatos  = pendientes;

        const elSemana = document.getElementById("hub-muestreos-semana");
        const elHoy    = document.getElementById("hub-muestreos-hoy");
        const elTotal  = document.getElementById("hub-muestreos-total");
        if (elSemana) elSemana.textContent = agendaSemanaDatos.length;
        if (elHoy)    elHoy.textContent    = agendaHoyDatos.length;
        if (elTotal)  elTotal.textContent  = agendaTodosDatos.length;
    } catch { /* no bloquea el dashboard */ }
}

// ════════════════════════════════
//  MODAL DETALLE (HERO + CHIPS + OPCIÓN B)
// ════════════════════════════════
let _detalleParamsCache = [];
let _detalleFiltroActual = "todos";
let _detalleQueryActual = "";
let _detalleExpandido = false;

async function verDetalle(id) {
    try {
        const resp = await fetchDash(`${API_BASE}/api/estudios/${id}/detalle`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const d = await resp.json();
        poblarModalDetalle(d);
        const modal = document.getElementById("modalDetalle");
        if (modal) modal.classList.add("visible", "show");
    } catch (err) {
        console.error("Error cargando detalle:", err);
        mostrarToast("Error al cargar el detalle");
    }
}

function _renderDetalleParametros() {
    const paramEl = document.getElementById("detalleParametros");
    const toggleWrap = document.getElementById("detailToggleWrap");
    const elCount = document.getElementById("detalleParamsCount");
    if (!paramEl) return;

    const filtrados = _detalleParamsCache.filter((p) => {
        const cargado = !!(p.valorResultado && String(p.valorResultado).trim() !== "");
        if (_detalleFiltroActual === "cargado" && !cargado) return false;
        if (_detalleFiltroActual === "pendiente" && cargado) return false;
        if (_detalleQueryActual && !(p.nombre || "").toLowerCase().includes(_detalleQueryActual)) return false;
        return true;
    });

    if (elCount) elCount.textContent = filtrados.length;

    if (filtrados.length === 0) {
        paramEl.innerHTML = `<span style="color:var(--text-sec); font-size:12px;">No hay parámetros que coincidan con el filtro.</span>`;
        if (toggleWrap) toggleWrap.innerHTML = "";
        return;
    }

    const LIMIT = 12;
    const mostrarTodos = _detalleExpandido || _detalleQueryActual.length > 0 || _detalleFiltroActual !== "todos";
    const visibles = mostrarTodos ? filtrados : filtrados.slice(0, LIMIT);

    paramEl.innerHTML = visibles.map((p) => {
        const cargado = !!(p.valorResultado && String(p.valorResultado).trim() !== "");
        const unidad = p.unidad ? ` (${escHtml(p.unidad)})` : "";
        return cargado
            ? `<span class="param-chip done" title="Resultado: ${escHtml(p.valorResultado)}"><i class="bi bi-check2"></i> ${escHtml(p.nombre)}${unidad}</span>`
            : `<span class="param-chip pending" title="Sin resultado cargado"><i class="bi bi-clock"></i> ${escHtml(p.nombre)}${unidad}</span>`;
    }).join("");

    if (toggleWrap) {
        if (filtrados.length > LIMIT && !_detalleQueryActual && _detalleFiltroActual === "todos") {
            toggleWrap.innerHTML = `<button type="button" class="btn-mini" id="btnToggleDetalleParams">
                <i class="bi bi-chevron-${_detalleExpandido ? "up" : "down"}"></i>
                ${_detalleExpandido ? "Colapsar lista" : `Ver todos los ${filtrados.length} parámetros`}
            </button>`;
            document.getElementById("btnToggleDetalleParams")?.addEventListener("click", () => {
                _detalleExpandido = !_detalleExpandido;
                _renderDetalleParametros();
            });
        } else {
            toggleWrap.innerHTML = "";
        }
    }
}

function poblarModalDetalle(d) {
    const estadoNorm = normalizarEstado(d.estado);
    const badge = document.getElementById("detalleEstadoBadge");
    if (badge) badge.innerHTML = badgeHTML(d.estado);

    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt("detalleProtocolo", d.nroProtocolo ? `#${d.nroProtocolo}` : "—");
    setTxt("detalleCliente", d.cliente || "—");
    setTxt("detalleMatriz", d.matrizNombre || "—");
    setTxt("detallePunto", d.puntoMuestreo || "—");
    setTxt("detalleTipoMuestra", d.tipoMuestraNombre || "—");
    setTxt("detalleFechaIngreso", formatearFechaDMY(d.fechaIngreso) || "—");
    setTxt("detalleObservaciones", d.observaciones || "Sin observaciones");

    const elEntrega = document.getElementById("detalleFechaEntrega");
    if (elEntrega) {
        elEntrega.textContent = formatearFechaDMY(d.fechaEntrega) || "—";
        elEntrega.style.color = estadoNorm === "DEMORADA" ? "#dc2626" : "";
    }

    const resSection = document.getElementById("detalleResolucionesSection");
    const resEl = document.getElementById("detalleResoluciones");
    if (resSection && resEl) {
        if (d.resolucionesAplicadas?.length) {
            resSection.style.display = "";
            resEl.innerHTML = d.resolucionesAplicadas
                .map((r) => `<span class="detail-res-badge"><i class="bi bi-journal-check"></i> ${escHtml(r)}</span>`)
                .join(" ");
        } else {
            resSection.style.display = "none";
        }
    }

    _detalleParamsCache = d.parametros || [];
    _detalleFiltroActual = "todos";
    _detalleQueryActual = "";
    _detalleExpandido = false;
    const inputBuscar = document.getElementById("detalleParamBuscar");
    if (inputBuscar) inputBuscar.value = "";
    document.querySelectorAll(".detalle-filter-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.filter === "todos");
    });

    const total = _detalleParamsCache.length;
    const cargados = _detalleParamsCache.filter((p) => p.valorResultado && String(p.valorResultado).trim() !== "").length;
    setTxt("detalleParamsProgreso", `${cargados} / ${total} cargados`);
    _renderDetalleParametros();

    const footerAcc = document.getElementById("detalleFooterAcciones");
    if (footerAcc) {
        const protoSafe = String(d.nroProtocolo || d.id).replace(/'/g, "\\'");
        const botones = [
            `<button type="button" class="btn-action btn-completar" onclick="abrirAltaInforme(${d.id}, '${protoSafe}')"><i class="bi bi-paperclip"></i> Archivos</button>`
        ];
        if (estadoNorm === "COMPLETO_SIN_INFORME") {
            botones.push(`<button type="button" class="btn-action btn-informe" onclick="generarInformeDesdeDash(${d.id})"><i class="bi bi-file-earmark-pdf"></i> Generar informe</button>`);
        }
        footerAcc.innerHTML = botones.join("");
    }
}

document.getElementById("detalleParamBuscar")?.addEventListener("input", function () {
    _detalleQueryActual = this.value.toLowerCase().trim();
    _renderDetalleParametros();
});
document.querySelectorAll(".detalle-filter-btn").forEach((btn) => {
    btn.addEventListener("click", function () {
        document.querySelectorAll(".detalle-filter-btn").forEach((b) => b.classList.remove("active"));
        this.classList.add("active");
        _detalleFiltroActual = this.dataset.filter;
        _renderDetalleParametros();
    });
});

const modalDetalle = document.getElementById("modalDetalle");
const cerrarModalDetalle = () => modalDetalle?.classList.remove("visible", "show");
document.getElementById("modalDetalleClose")?.addEventListener("click", cerrarModalDetalle);
document.getElementById("btnDetalleClose")?.addEventListener("click", cerrarModalDetalle);
modalDetalle?.addEventListener("click", (e) => { if (e.target === modalDetalle) cerrarModalDetalle(); });

// ════════════════════════════════
//  AVANZAR ESTADO
// ════════════════════════════════
const SIGUIENTE_ESTADO = {
    PENDIENTE: "EN_PROCESO",
    EN_PROCESO: "COMPLETO_SIN_INFORME",
    DEMORADA: "COMPLETO_SIN_INFORME",
};

let _completarPendiente = null;
const modalConfirmarCompleto = document.getElementById("modalConfirmarCompleto");
document.getElementById("modalConfirmarCompletoClose")?.addEventListener("click", cerrarModalConfirmarCompleto);
document.getElementById("btnConfirmarCompletoVolver")?.addEventListener("click", cerrarModalConfirmarCompleto);
modalConfirmarCompleto?.addEventListener("click", (e) => { if (e.target === modalConfirmarCompleto) cerrarModalConfirmarCompleto(); });
document.getElementById("btnConfirmarCompletoOk")?.addEventListener("click", () => {
    if (_completarPendiente) {
        const { id, estadoActual, btn } = _completarPendiente;
        cerrarModalConfirmarCompleto();
        _ejecutarAvanzarEstado(id, estadoActual, btn);
    }
});

function cerrarModalConfirmarCompleto() {
    modalConfirmarCompleto?.classList.remove("visible", "show");
    _completarPendiente = null;
    const okBtn = document.getElementById("btnConfirmarCompletoOk");
    const backBtn = document.getElementById("btnConfirmarCompletoVolver");
    if (okBtn) okBtn.style.display = "";
    if (backBtn) backBtn.textContent = "Cancelar";
}

async function avanzarEstado(id, estadoActual, btn) {
    if (estadoActual === "EN_PROCESO" || estadoActual === "DEMORADA") {
        const origHtml = btn ? btn.innerHTML : null;
        if (btn) { btn.disabled = true; btn.innerHTML = `<i class="bi bi-hourglass-split"></i>`; }
        try {
            const resp = await fetchDash(`${API_BASE}/api/estudios/${id}/detalle`);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const d = await resp.json();
            const faltantes = (d.parametros || []).filter((p) => !p.valorResultado || String(p.valorResultado).trim() === "");
            if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }

            if (faltantes.length > 0) {
                document.getElementById("modalConfirmarCompletoMsg").innerHTML =
                    `<strong style="color:#dc3545">Faltan resultados en ${faltantes.length} parámetro${faltantes.length > 1 ? "s" : ""}:</strong>` +
                    `<ul style="margin:.5rem 0 0 1rem;font-size:13px;color:var(--text-sec);">` +
                    faltantes.map((p) => `<li>${escHtml(p.nombre)}</li>`).join("") + `</ul>`;
                document.getElementById("btnConfirmarCompletoOk").style.display = "none";
                document.getElementById("btnConfirmarCompletoVolver").textContent = "Cerrar";
                modalConfirmarCompleto.classList.add("visible", "show");
                return;
            }
            _completarPendiente = { id, estadoActual, btn };
            document.getElementById("modalConfirmarCompletoMsg").innerHTML =
                "¿Confirmar que el análisis fue completado? El estado pasará a <strong>Completo sin informe</strong>.";
            document.getElementById("btnConfirmarCompletoOk").style.display = "";
            document.getElementById("btnConfirmarCompletoVolver").textContent = "Cancelar";
            modalConfirmarCompleto.classList.add("visible", "show");
        } catch (err) {
            console.error("Error validando resultados:", err);
            if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
            mostrarToast("Error al verificar los resultados del análisis");
        }
        return;
    }
    _ejecutarAvanzarEstado(id, estadoActual, btn);
}

async function _ejecutarAvanzarEstado(id, estadoActual, btn) {
    const siguiente = SIGUIENTE_ESTADO[estadoActual];
    if (!siguiente) return;
    const origHtml = btn ? btn.innerHTML : null;
    if (btn) { btn.disabled = true; btn.innerHTML = `<i class="bi bi-hourglass-split"></i>`; }
    try {
        const resp = await fetchDash(`${API_BASE}/api/estudios/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ estado: siguiente }),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        mostrarToast(`Estado actualizado: ${labelEstado(siguiente)}`);
        await cargarEstudios();
    } catch (err) {
        console.error("Error avanzando estado:", err);
        mostrarToast("Error al actualizar el estado");
        if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
    }
}

// ════════════════════════════════
//  CANCELAR MUESTRA
// ════════════════════════════════
let _cancelarMuestraId = null;
const modalCancelarMuestra = document.getElementById("modalCancelarMuestra");
document.getElementById("modalCancelarClose")?.addEventListener("click", cerrarModalCancelar);
document.getElementById("btnCancelarCancelar")?.addEventListener("click", cerrarModalCancelar);
modalCancelarMuestra?.addEventListener("click", (e) => { if (e.target === modalCancelarMuestra) cerrarModalCancelar(); });

function abrirModalCancelar(id, codigo) {
    _cancelarMuestraId = id;
    document.getElementById("modalCancelarMsg").textContent =
        `¿Cancelar la muestra ${codigo}? El registro se conserva con estado Cancelado.`;
    document.getElementById("inputMotivoCancelacionM").value = "";
    modalCancelarMuestra.classList.add("visible", "show");
    setTimeout(() => document.getElementById("inputMotivoCancelacionM")?.focus(), 100);
}

function cerrarModalCancelar() {
    modalCancelarMuestra?.classList.remove("visible", "show");
    _cancelarMuestraId = null;
}

document.getElementById("btnConfirmarCancelar")?.addEventListener("click", async function () {
    const id = _cancelarMuestraId;
    if (!id) return;
    const motivo = document.getElementById("inputMotivoCancelacionM").value.trim();
    this.disabled = true;
    this.innerHTML = `<i class="bi bi-hourglass-split"></i> Cancelando...`;
    try {
        const resp = await fetchDash(`${API_BASE}/api/estudios/${id}/cancelar`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ motivo }),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        cerrarModalCancelar();
        mostrarToast("Muestra cancelada correctamente");
        await cargarEstudios();
    } catch (err) {
        console.error("Error cancelando muestra:", err);
        mostrarToast("Error al cancelar la muestra");
    } finally {
        this.disabled = false;
        this.innerHTML = `<i class="bi bi-x-circle"></i> Confirmar cancelación`;
    }
});

// ════════════════════════════════
//  ARCHIVOS DE MUESTRA
// ════════════════════════════════
let altaInformeAnalisisId = null;
const modalAltaInforme = document.getElementById("modalAltaInforme");
document.getElementById("altaInformeClose")?.addEventListener("click", cerrarAltaInforme);
document.getElementById("altaInformeCancelar")?.addEventListener("click", cerrarAltaInforme);
modalAltaInforme?.addEventListener("click", (e) => { if (e.target === modalAltaInforme) cerrarAltaInforme(); });
document.getElementById("btnUploadAltaInforme")?.addEventListener("click", onUploadAltaInforme);

function abrirAltaInforme(id, protocolo) {
    altaInformeAnalisisId = id;
    document.getElementById("altaInformeTitulo").textContent = `Archivos — ${protocolo || id}`;
    document.getElementById("inputAltaInformePdf").value = "";
    const errEl = document.getElementById("altaInformeError");
    if (errEl) { errEl.textContent = ""; errEl.style.display = "none"; }
    modalAltaInforme.classList.add("visible", "show");
    cargarListaArchivos(id);
}

function cerrarAltaInforme() {
    modalAltaInforme?.classList.remove("visible", "show");
    altaInformeAnalisisId = null;
}

async function cargarListaArchivos(analisisId) {
    const contenedor = document.getElementById("listaArchivos");
    if (!contenedor) return;
    contenedor.innerHTML = `<span style="font-size:13px;color:var(--text-sec);">Cargando...</span>`;
    try {
        const r = await fetchDash(`${API_BASE}/api/estudios/${analisisId}/archivos`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const docs = await r.json();
        if (!docs?.length) {
            contenedor.innerHTML = `<span style="font-size:13px;color:var(--text-sec);">Sin archivos todavía.</span>`;
            return;
        }
        contenedor.innerHTML = docs.map((d) => `
            <div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--borde-soft);">
                <i class="bi bi-file-earmark-pdf" style="color:#ef4444;font-size:16px;flex-shrink:0;"></i>
                <span style="flex:1;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(d.nombre || d.id)}</span>
                <button type="button" class="btn-mini" onclick="descargarArchivoModal(${analisisId},'${d.id}')" title="Descargar"><i class="bi bi-download"></i></button>
                <button type="button" class="btn-mini" style="color:#dc2626;" onclick="eliminarArchivoModal(${analisisId},'${d.id}')" title="Eliminar"><i class="bi bi-trash"></i></button>
            </div>`).join("");
    } catch (err) {
        contenedor.innerHTML = `<span style="font-size:13px;color:#ef4444;">Error al cargar archivos.</span>`;
    }
}

window.descargarArchivoModal = function (analisisId, docId) {
    fetchDash(`${API_BASE}/api/estudios/${analisisId}/archivos/${docId}`)
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); })
        .then((blob) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url; a.download = `documento_${docId}.pdf`; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        })
        .catch(() => mostrarToast("Error al descargar el archivo."));
};

window.eliminarArchivoModal = async function (analisisId, docId) {
    try {
        const r = await fetchDash(`${API_BASE}/api/estudios/${analisisId}/archivos/${docId}`, { method: "DELETE" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        mostrarToast("Archivo eliminado");
        await cargarListaArchivos(analisisId);
        await cargarEstudios();
    } catch {
        mostrarToast("Error al eliminar el archivo.");
    }
};

async function onUploadAltaInforme() {
    const input = document.getElementById("inputAltaInformePdf");
    const errEl = document.getElementById("altaInformeError");
    const btn = document.getElementById("btnUploadAltaInforme");
    if (!input.files?.[0]) {
        errEl.textContent = "Seleccioná un archivo PDF.";
        errEl.style.display = "block";
        return;
    }
    errEl.style.display = "none";
    btn.disabled = true;
    btn.innerHTML = `<i class="bi bi-hourglass-split"></i> Subiendo...`;
    try {
        const fd = new FormData();
        fd.append("file", input.files[0], input.files[0].name);
        const resp = await fetchDash(`${API_BASE}/api/estudios/${altaInformeAnalisisId}/documento`, {
            method: "POST",
            body: fd,
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        mostrarToast("Archivo subido correctamente");
        input.value = "";
        await cargarListaArchivos(altaInformeAnalisisId);
        await cargarEstudios();
    } catch {
        errEl.textContent = "Error al subir el archivo.";
        errEl.style.display = "block";
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<i class="bi bi-upload me-1"></i> Subir archivo`;
    }
}

// ════════════════════════════════
//  GENERAR INFORME PDF
// ════════════════════════════════
async function generarInformeDesdeDash(id) {
    mostrarToast("Generando informe...");
    try {
        const resp = await fetchDash(`${API_BASE}/api/estudios/${id}/generar-informe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ equipoIds: [] }),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `informe_${id}.pdf`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        mostrarToast("Informe generado correctamente");
        await cargarEstudios();
    } catch {
        mostrarToast("Error al generar el informe.");
    }
}

// ════════════════════════════════
//  ACCIONES RÁPIDAS + ESCAPE
// ════════════════════════════════
document.getElementById("btnAccionNuevaMuestra")?.addEventListener("click", () => {
    window.location.href = "muestras.html?nueva=1";
});
document.getElementById("btnAccionAltaTarea")?.addEventListener("click", () => {
    window.location.href = "task.html?nueva=1";
});
document.getElementById("btnAccionAltaStock")?.addEventListener("click", () => {
    window.location.href = "stock.html?nueva=1";
});

document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    cerrarMenuFlotante();
    cerrarTodosLosPopoversKPI();
    cerrarModalDetalle();
    cerrarModalConfirmarCompleto();
    cerrarModalCancelar();
    cerrarAltaInforme();
});

// ════════════════════════════════
//  MI COLA DE ANÁLISIS (solo EMPLEADO)
// ════════════════════════════════
(function initColaDash() {
    if (rol !== "ROLE_EMPLEADO") return;
    const panel  = document.getElementById("colaDashPanel");
    const body   = document.getElementById("colaDashBody");
    const grid   = document.getElementById("colaDashGrid");
    const empty  = document.getElementById("colaDashEmpty");
    const badge  = document.getElementById("colaDashBadge");
    const toggle = document.getElementById("colaDashToggle");
    const refresh = document.getElementById("colaDashRefresh");
    if (!panel) return;
    panel.style.display = "";

    let collapsed = false;
    toggle?.addEventListener("click", () => {
        collapsed = !collapsed;
        body?.classList.toggle("collapsed", collapsed);
        toggle.classList.toggle("collapsed", collapsed);
        const lbl = document.getElementById("colaDashToggleLabel");
        if (lbl) lbl.textContent = collapsed ? "Mostrar" : "Ocultar";
    });
    refresh?.addEventListener("click", () => window.cargarMiCola());

    window.cargarMiCola = async function () {
        if (grid) grid.innerHTML = "";
        if (empty) empty.style.display = "none";
        try {
            const r = await fetchDash(`${API_BASE}/api/mi-cola`);
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            const grupos = await r.json();
            const total = grupos.reduce((s, g) => s + g.totalPendientes, 0);
            if (badge) badge.textContent = `${total} pendiente${total !== 1 ? "s" : ""}`;
            if (!grupos.length) {
                if (empty) {
                    empty.style.display = "flex";
                    empty.innerHTML = '<i class="bi bi-check2-circle"></i> Sin análisis pendientes en tu cola';
                }
                return;
            }
            const ESTADO_CFG = {
                PENDIENTE:   { lbl: "Pendiente",   cls: "ce-pendiente" },
                EN_PROCESO:  { lbl: "En proceso",  cls: "ce-proceso"   },
                DEMORADA:    { lbl: "Demorada",    cls: "ce-demorada"  },
                EN_REVISION: { lbl: "En revisión", cls: "ce-revision"  },
            };
            grupos.forEach((grupo) => {
                const card = document.createElement("div");
                card.className = "cola-param-card";
                const filas = grupo.muestras.slice(0, 3).map((m) => {
                    const cfg = ESTADO_CFG[m.estado] || { lbl: m.estado, cls: "" };
                    return `<div class="cola-sample-row">
                        <div>
                            <div class="cola-sample-proto">#${escHtml(m.nroProtocolo)}</div>
                            <div class="cola-sample-client">${escHtml(m.clienteNombre || "")}</div>
                        </div>
                        <span class="cola-muestra-chip ${cfg.cls}">${cfg.lbl}</span>
                    </div>`;
                }).join("");
                const resto = grupo.muestras.length - 3;
                card.innerHTML = `
                    <div class="cola-param-head">
                        <div>
                            <div class="cola-param-name">${escHtml(grupo.parametroNombre)}</div>
                            ${grupo.unidad ? `<div class="cola-param-unit">${escHtml(grupo.unidad)}</div>` : ""}
                        </div>
                        <div class="cola-count-circle">${grupo.totalPendientes}</div>
                    </div>
                    <div class="cola-sample-list">${filas}</div>
                    ${resto > 0 ? `<div class="cola-dash-mas">+${resto} más</div>` : ""}`;
                grid?.appendChild(card);
            });
        } catch (err) {
            console.error("Error cargando mi cola:", err);
            if (empty) {
                empty.style.display = "flex";
                empty.innerHTML = '<i class="bi bi-exclamation-circle"></i> Error al cargar la cola de análisis';
            }
        }
    };

    window.cargarMiCola();
})();

/* ── Mostrar / ocultar KPIs y Gráfico (con persistencia) ── */
function togglePanelDash(panel) {
    const kpiGrid    = document.querySelector('.kpi-grid');
    const bottomGrid = document.querySelector('.bottom-grid');
    const asideGraf  = bottomGrid ? bottomGrid.querySelector('aside.panel-card') : null;
    const btnKpis    = document.getElementById('btnToggleKpis');
    const btnGraf    = document.getElementById('btnToggleGrafico');

    if (panel === 'kpis' && kpiGrid) {
        const oculto = kpiGrid.classList.toggle('panel-hidden');
        if (btnKpis) btnKpis.classList.toggle('is-hidden', oculto);
        localStorage.setItem('dash_hide_kpis', oculto ? '1' : '0');
    }

    if (panel === 'grafico' && asideGraf && bottomGrid) {
        const oculto = asideGraf.classList.toggle('panel-hidden');
        bottomGrid.classList.toggle('sin-grafico', oculto);
        if (btnGraf) btnGraf.classList.toggle('is-hidden', oculto);
        localStorage.setItem('dash_hide_grafico', oculto ? '1' : '0');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('dash_hide_kpis') === '1') {
        togglePanelDash('kpis');
    }
    if (localStorage.getItem('dash_hide_grafico') === '1') {
        togglePanelDash('grafico');
    }
});

// ── Inicialización ──
cargarEstudios();
cargarTareasKPI();
cargarStockKPI();
cargarMustreosKPI();
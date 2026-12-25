/* ── js/header.js — Header unificado para todos los módulos ── */
document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('header-container');
    if (!container) return;

    // Lee el título desde data-title="Agenda" (o usa el <title> de la página como fallback)
    const titulo = container.dataset.title || document.title.split('|')[0].trim();

    container.innerHTML = `
        <div class="page-header">
            <div>
                <h1>${titulo}</h1>
                <p id="fecha-hoy"></p>
            </div>
            <div class="header-user">
                <div class="header-user-info">
                    <p class="header-user-name" id="header-nombre">—</p>
                    <p class="header-user-role" id="header-rol">—</p>
                </div>
                <div class="avatar-circle" id="header-avatar">--</div>
            </div>
        </div>
    `;

    // Llama a la función de ui.js que llena la fecha, nombre, rol y avatar
    if (typeof inicializarHeader === 'function') {
        inicializarHeader();
    }
});
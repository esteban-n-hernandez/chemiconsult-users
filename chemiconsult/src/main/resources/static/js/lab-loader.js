const LabLoader = (() => {
    let overlay = null;
    let showTimer = null;
    let rotateTimer = null;
    let inlineSeq = 0;

    function buildIcon(name, suffix = "") {
        if (name === "droplet") {
            return `
      <svg viewBox="0 0 100 100" width="80" height="80">
        <ellipse class="ll-ripple" cx="50" cy="72" rx="22" ry="7" fill="none" stroke="#7cd832" stroke-width="3"/>
        <path class="ll-drop" d="M50 18 C50 18 32 42 32 54 A18 18 0 0 0 68 54 C68 42 50 18 50 18 Z" fill="#5EA504"/>
      </svg>`;
        }
        if (name === "document") {
            return `
      <svg viewBox="0 0 100 100" width="80" height="80">
        <rect x="22" y="14" width="56" height="72" rx="6" fill="var(--bg-subtle, #f2f7e9)" stroke="var(--text-main, #1a1a2e)" stroke-width="3.5"/>
        <line class="ll-doc-line" x1="34" y1="34" x2="66" y2="34" stroke="#5EA504" stroke-width="4" stroke-linecap="round"/>
        <line class="ll-doc-line" x1="34" y1="48" x2="66" y2="48" stroke="#7cd832" stroke-width="4" stroke-linecap="round"/>
        <line class="ll-doc-line" x1="34" y1="62" x2="54" y2="62" stroke="#4a8403" stroke-width="4" stroke-linecap="round"/>
        <circle cx="72" cy="74" r="14" fill="#5EA504"/>
        <path d="M66 74 L70 78 L78 70" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
        }
        if (name === "calendar") {
            const gradId = `llCalGrad${suffix}`;
            return `
      <svg viewBox="0 0 100 100" width="76" height="76">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#7cd832"/>
            <stop offset="100%" stop-color="#5EA504"/>
          </linearGradient>
        </defs>
        <!-- Cuerpo del calendario -->
        <rect x="14" y="22" width="72" height="64" rx="10"
              fill="var(--bg-surface, #ffffff)"
              stroke="var(--text-main, #1a1a2e)"
              stroke-width="3.5"/>
        <!-- Franja superior fija con el mismo verde del flask -->
        <path d="M14 32 A10 10 0 0 1 24 22 L76 22 A10 10 0 0 1 86 32 L86 42 L14 42 Z"
              fill="url(#${gradId})"/>
        <!-- Borde superior para cerrar limpio el trazo -->
        <path d="M14 42 L86 42" stroke="var(--text-main, #1a1a2e)" stroke-width="2.5"/>
        <!-- Anillas -->
        <line x1="34" y1="14" x2="34" y2="28" stroke="var(--text-main, #1a1a2e)" stroke-width="4" stroke-linecap="round"/>
        <line x1="66" y1="14" x2="66" y2="28" stroke="var(--text-main, #1a1a2e)" stroke-width="4" stroke-linecap="round"/>
        <!-- 6 cuadraditos de días animándose en secuencia -->
        <rect class="ll-cal-day" x="25" y="51" width="13" height="10" rx="2.5" fill="#7cd832"/>
        <rect class="ll-cal-day" x="43.5" y="51" width="13" height="10" rx="2.5" fill="#5EA504"/>
        <rect class="ll-cal-day" x="62" y="51" width="13" height="10" rx="2.5" fill="#f59e0b"/>
        <rect class="ll-cal-day" x="25" y="67" width="13" height="10" rx="2.5" fill="#5EA504"/>
        <rect class="ll-cal-day" x="43.5" y="67" width="13" height="10" rx="2.5" fill="#7cd832"/>
        <rect class="ll-cal-day" x="62" y="67" width="13" height="10" rx="2.5" fill="#64748b"/>
      </svg>`;
        }
        if (name === "tasks") {
            const gradId = `llTasksGrad${suffix}`;
            return `
      <svg viewBox="0 0 100 110" width="74" height="82">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#7cd832"/>
            <stop offset="100%" stop-color="#5EA504"/>
          </linearGradient>
        </defs>
        <!-- Cuerpo del portapapeles -->
        <rect x="18" y="18" width="64" height="80" rx="10"
              fill="var(--bg-surface, #ffffff)"
              stroke="var(--text-main, #1a1a2e)"
              stroke-width="3.5"/>
        <!-- Clip superior fijo en verde lima -->
        <rect x="34" y="10" width="32" height="14" rx="5"
              fill="url(#${gradId})"
              stroke="var(--text-main, #1a1a2e)"
              stroke-width="3"/>
        <!-- Fila 1 -->
        <rect class="ll-task-box" x="30" y="38" width="12" height="12" rx="3" fill="#e2e8f0"/>
        <path class="ll-task-check" d="M33 44 L35.5 46.5 L39.5 41.5" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="48" y="42" width="24" height="5" rx="2.5" fill="#cbd5e1"/>
        <!-- Fila 2 -->
        <rect class="ll-task-box" x="30" y="58" width="12" height="12" rx="3" fill="#e2e8f0"/>
        <path class="ll-task-check" d="M33 64 L35.5 66.5 L39.5 61.5" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="48" y="62" width="24" height="5" rx="2.5" fill="#cbd5e1"/>
        <!-- Fila 3 -->
        <rect class="ll-task-box" x="30" y="78" width="12" height="12" rx="3" fill="#e2e8f0"/>
        <path class="ll-task-check" d="M33 84 L35.5 86.5 L39.5 81.5" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="48" y="82" width="18" height="5" rx="2.5" fill="#cbd5e1"/>
      </svg>`;
        }
        const clipId = `llFlaskClip${suffix}`;
        const gradId = `llLiquidGrad${suffix}`;
        return `
      <svg viewBox="0 0 100 120" width="80" height="96">
        <defs>
          <clipPath id="${clipId}">
            <path d="M40 16 L40 48 L15 98 Q12 106 20 106 L80 106 Q88 106 85 98 L60 48 L60 16 Z"/>
          </clipPath>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7cd832"/>
            <stop offset="100%" stop-color="#5EA504"/>
          </linearGradient>
        </defs>
        <g clip-path="url(#${clipId})">
          <g class="ll-wave">
            <path d="M -20 68 Q -5 62, 10 68 T 40 68 T 70 68 T 100 68 T 130 68 T 160 68 L 160 115 L -20 115 Z" fill="url(#${gradId})"/>
          </g>
          <circle class="ll-bubble" cx="42" cy="96" r="3"/>
          <circle class="ll-bubble" cx="56" cy="100" r="2.2"/>
          <circle class="ll-bubble" cx="49" cy="92" r="3.5"/>
        </g>
        <path d="M36 16 L64 16 M40 16 L40 48 L15 98 Q12 106 20 106 L80 106 Q88 106 85 98 L60 48 L60 16"
              fill="none" stroke="var(--text-main, #1a1a2e)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }

    const PRESETS = {
        page: {
            icon: "flask",
            title: "Cargando módulo...",
            subtitle: "Preparando el espacio de trabajo",
        },
        table: {
            icon: "droplet",
            title: "Consultando registros...",
            subtitle: "Obteniendo datos actualizados",
        },
        analisis: {
            icon: "flask",
            title: "Procesando parámetros...",
            subtitle: "Guardando resultados de la muestra",
        },
        informe: {
            icon: "document",
            title: "Generando informe PDF...",
            steps: [
                "Leyendo parámetros fisicoquímicos...",
                "Verificando límites normativos...",
                "Compilando informe para el cliente...",
            ],
        },
        email: {
            icon: "document",
            title: "Enviando notificación...",
            subtitle: "Despachando informe al cliente",
        },
    };

    function ensureDOM() {
        if (overlay) return true;
        if (!document.body) return false;
        overlay = document.createElement("div");
        overlay.className = "lab-loader-overlay";
        overlay.setAttribute("role", "status");
        overlay.setAttribute("aria-live", "polite");
        overlay.innerHTML = `
      <div class="lab-loader-card">
        <div class="lab-loader-icon"></div>
        <div>
          <p class="lab-loader-title"></p>
          <p class="lab-loader-subtitle"></p>
        </div>
        <div class="lab-loader-bar"><div class="lab-loader-bar-fill"></div></div>
      </div>
    `;
        document.body.appendChild(overlay);
        return true;
    }

    function show(variant = "page", customTitle = null, customSubtitle = null, delayMs = 150) {
        if (!ensureDOM()) return;
        clearTimeout(showTimer);
        clearInterval(rotateTimer);

        const preset = PRESETS[variant] || PRESETS.page;
        overlay.dataset.variant = variant;
        overlay.querySelector(".lab-loader-icon").innerHTML = buildIcon(preset.icon);
        overlay.querySelector(".lab-loader-title").textContent = customTitle || preset.title;

        const subtitleEl = overlay.querySelector(".lab-loader-subtitle");
        if (customSubtitle) {
            subtitleEl.textContent = customSubtitle;
        } else if (preset.steps && preset.steps.length) {
            let i = 0;
            subtitleEl.textContent = preset.steps[0];
            rotateTimer = setInterval(() => {
                i = (i + 1) % preset.steps.length;
                subtitleEl.textContent = preset.steps[i];
            }, 1500);
        } else {
            subtitleEl.textContent = preset.subtitle || "";
        }

        showTimer = setTimeout(() => {
            overlay.classList.add("is-visible");
        }, delayMs);
    }

    function hide() {
        clearTimeout(showTimer);
        clearInterval(rotateTimer);
        if (overlay) overlay.classList.remove("is-visible");
    }

    function inline(icon = "flask", text = "Cargando...") {
        const safeText = typeof window.escHtml === "function" ? window.escHtml(text) : String(text ?? "");
        const suffix = `-inl-${++inlineSeq}`;
        return `<div class="lab-loader-inline" role="status" aria-live="polite">${buildIcon(icon, suffix)}<span>${safeText}</span></div>`;
    }

    window.addEventListener("pageshow", hide);

    const api = {show, hide, inline};
    window.LabLoader = api;
    return api;
})();
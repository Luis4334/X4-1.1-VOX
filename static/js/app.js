// ============================================================
// MFM ORINOCO – Vue 3 Application (app.js) v3 – Sidebar + Data Cruda
// ============================================================
const { createApp, ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } = Vue;

function alarmClass(value, cfg) {
  if (!cfg) return '';
  const v = parseFloat(value);
  if (isNaN(v)) return '';
  if (cfg.SP_HH !== null && v >= cfg.SP_HH) return 'alarm-hh';
  if (cfg.SP_H !== null && v >= cfg.SP_H) return 'alarm-h';
  if (cfg.SP_LL !== null && v <= cfg.SP_LL) return 'alarm-ll';
  if (cfg.SP_L !== null && v <= cfg.SP_L) return 'alarm-l';
  return '';
}

// ═══════════════════════════════════════════════════════════════
// ROOT APP
// ═══════════════════════════════════════════════════════════════
const App = {
  template: `
  <div id="app" class="flex flex-col h-screen bg-bg-primary font-sans overflow-hidden">

    <!-- ══ HEADER ══ -->
    <header class="hdr flex-shrink-0 z-20">
      <div class="hdr-logo">
        <img src="/static/img/Vox-X4,%20Logo.png" alt="Vox X4" class="h-10 object-contain" />
        <div class="hdr-logo-text">
         
        </div>
      </div>
      <!-- Indicador de Prueba en Progreso -->
      <div v-if="proc.b_Prueba_en_Progreso"
           class="flex items-center gap-1.5 px-4 py-1.5 bg-red-600/35 border-2 border-red-500 rounded-lg
                  text-red-500 text-xs font-black uppercase tracking-widest animate-pulse select-none shadow-[0_0_12px_rgba(239,68,68,0.35)]">
        <span>🔴</span>
        <span>Prueba en Proceso</span>
      </div>
      <div class="flex items-center gap-4">
        <button @click="toggleTheme" 
                class="theme-toggle-btn w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 transition-colors border border-border"
                :title="isLightMode ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro'">
          <span v-if="isLightMode" class="text-accent-yellow text-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="size-6">
  <path d="M12 2.25a.75.75 0 0 1 .75.75v2.25a.75.75 0 0 1-1.5 0V3a.75.75 0 0 1 .75-.75ZM7.5 12a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM18.894 6.166a.75.75 0 0 0-1.06-1.06l-1.591 1.59a.75.75 0 1 0 1.06 1.061l1.591-1.59ZM21.75 12a.75.75 0 0 1-.75.75h-2.25a.75.75 0 0 1 0-1.5H21a.75.75 0 0 1 .75.75ZM17.834 18.894a.75.75 0 0 0 1.06-1.06l-1.59-1.591a.75.75 0 1 0-1.061 1.06l1.59 1.591ZM12 18a.75.75 0 0 1 .75.75V21a.75.75 0 0 1-1.5 0v-2.25A.75.75 0 0 1 12 18ZM7.758 17.303a.75.75 0 0 0-1.061-1.06l-1.591 1.59a.75.75 0 0 0 1.06 1.061l1.591-1.59ZM6 12a.75.75 0 0 1-.75.75H3a.75.75 0 0 1 0-1.5h2.25A.75.75 0 0 1 6 12ZM6.697 7.757a.75.75 0 0 0 1.06-1.06l-1.59-1.591a.75.75 0 0 0-1.061 1.06l1.59 1.591Z" />
</svg>
</span>
          <span v-else class="text-blue-300 text-lg"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="size-6">
  <path fill-rule="evenodd" d="M9.528 1.718a.75.75 0 0 1 .162.819A8.97 8.97 0 0 0 9 6a9 9 0 0 0 9 9 8.97 8.97 0 0 0 3.463-.69.75.75 0 0 1 .981.98 10.503 10.503 0 0 1-9.694 6.46c-5.799 0-10.5-4.7-10.5-10.5 0-4.368 2.667-8.112 6.46-9.694a.75.75 0 0 1 .818.162Z" clip-rule="evenodd" />
</svg>
</span>
        </button>
        <div class="hdr-clock">{{ clock }}</div>
        <div class="w-2.5 h-2.5 rounded-full transition-all duration-300"
             :style="!connected
               ? 'background:#ef4444;box-shadow:0 0 6px #ef4444'
               : db_ok
                 ? 'background:var(--accent-green);box-shadow:0 0 6px var(--accent-green)'
                 : 'background:#f97316;box-shadow:0 0 6px #f97316'"
             :title="!connected ? 'Sin conexión WebSocket' : db_ok ? 'BD MySQL conectada' : 'WebSocket OK — BD MySQL desconectada'"
        ></div>
      </div>
      <div class="hdr-title">
        
        <img src="/static/img/Logo_vox_home.png" alt="Vox Home" class="h-10 object-contain" />
      </div>
    </header>

    <!-- ══ BODY (sidebar + content) ══ -->
    <div class="flex flex-1 overflow-hidden">

      <!-- ════ SIDEBAR COLAPSABLE ════ -->
      <aside :class="[
        'sidebar-nav flex-shrink-0 flex flex-col transition-all duration-300 ease-in-out z-30',
        sidebarOpen ? 'w-52' : 'w-14'
      ]">
        <!-- Toggle button -->
        <button @click="sidebarOpen = !sidebarOpen"
                class="sidebar-toggle flex items-center justify-center h-8 w-full border-b border-border hover:bg-white/10 transition-colors">
          <span class="text-accent-yellow text-lg font-bold select-none">
            {{ sidebarOpen ? '◀' : '☰' }}
          </span>
        </button>

        <!-- Nav links -->
        <nav class="flex flex-col gap-1 p-2 flex-1 overflow-y-auto">
          <div v-for="item in navItems" :key="item.key" class="flex flex-col gap-0.5">
            <!-- Botón Principal -->
            <button @click="handleNavClick(item)"
                    :class="[
                      'nav-side-btn flex items-center gap-2 w-full rounded-lg transition-all duration-200 text-left',
                      (page === item.key || (item.children && item.children.some(c => c.key === page)) || (item.key === 'conf_instrum' && page === 'pvt')) ? 'nav-side-active bg-accent-blue text-white' : 'nav-side-idle text-text-secondary hover:bg-white/10',
                      sidebarOpen ? 'px-3 py-1.5' : 'px-0 py-1.5 justify-center'
                    ]">
              <span class="text-base flex-shrink-0 flex items-center justify-center" v-html="item.icon"></span>
              <span v-if="sidebarOpen" class="text-xs font-semibold truncate leading-tight flex-1">{{ item.label }}</span>
              <span v-if="sidebarOpen && item.key === 'conf_instrum' && !configAuth.unlocked" class="text-[11px] opacity-80" title="Acceso protegido">🔒</span>
              <span v-if="sidebarOpen && item.children" class="nav-side-chevron text-[10px] text-text-secondary">
                {{ expandedMenus[item.key] ? '▼' : '▶' }}
              </span>
            </button>
            
            <!-- Items del Submenú -->
            <div v-if="sidebarOpen && item.children && expandedMenus[item.key]" class="flex flex-col gap-0.5 pl-6 mt-0.5">
              <button v-for="child in item.children" :key="child.key"
                      @click="handleChildClick(item, child)"
                      :class="[
                        'nav-sub-btn flex items-center gap-2 w-full rounded-lg py-1 px-3 transition-all duration-200 text-left text-xs',
                        page === child.key ? 'nav-sub-active bg-accent-steel text-white font-bold' : 'nav-sub-idle text-text-secondary hover:bg-text-primary/5 hover:text-text-primary'
                      ]">
                <span class="truncate leading-tight">{{ child.label }}</span>
              </button>
              <button v-if="item.key === 'conf_instrum' && configAuth.unlocked"
                      @click="lockConfig"
                      class="nav-sub-btn nav-sub-idle flex items-center gap-1.5 w-full rounded-lg py-1 px-3 mt-1 transition-all duration-200 text-left text-[11px] text-text-secondary hover:text-text-primary border-t border-border/30 pt-1.5">
                <span>🔒</span>
                <span class="truncate leading-tight">Bloquear Configuración</span>
              </button>
            </div>
          </div>
        </nav>

        <!-- Bottom section -->
        <div class="sidebar-footer p-1.5 border-t border-border flex flex-col gap-1">
          <button @click="toggleLazos"
                  :class="[
                    'flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-bold transition-all w-full',
                    lazos ? 'bg-accent-red text-white' : 'bg-yellow-700 text-white',
                    sidebarOpen ? 'justify-start' : 'justify-center'
                  ]">
            <span class="text-sm flex-shrink-0">{{ lazos ? '🔴' : '🟡' }}</span>
            <span v-if="sidebarOpen" class="text-xs truncate">{{ lazos ? 'Deshab. Lazos' : 'Habilit. Lazos' }}</span>
          </button>

          <template v-if="page === 'proceso'">
            <button @click="openPid('PIC-01')"
                    :class="['flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-semibold bg-bg-tag text-white hover:brightness-110 transition-all w-full',
                              sidebarOpen ? 'justify-start' : 'justify-center']">
              <span class="flex-shrink-0">⚙️</span>
              <span v-if="sidebarOpen">PIC-01</span>
            </button>
            <button @click="openPid('LIC-01')"
                    :class="['flex items-center gap-2 rounded-lg px-2 py-1 text-xs font-semibold bg-bg-tag text-white hover:brightness-110 transition-all w-full',
                              sidebarOpen ? 'justify-start' : 'justify-center']">
              <span class="flex-shrink-0">⚙️</span>
              <span v-if="sidebarOpen">LIC-01</span>
            </button>
          </template>
        </div>
      </aside>

      <!-- ════ CONTENT ════ -->
      <div class="flex-1 overflow-hidden h-full flex flex-col min-w-0">
        <proceso-page v-if="page==='proceso'"
          :proc="proc" :pid_p="pid_p" :pid_n="pid_n"
          :alarmas="alarmas" :lazos="lazos"
          :comm-errors="commErrors"
          :instrument-selection="instrumentSelection"
          @open-pid="openPid"/>

        <div v-if="page==='inicio_prueba'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <inicio-prueba-page :proc="proc" :instrument-selection="instrumentSelection" @toast="showToast" />
        </div>

        <div v-if="page==='propiedades'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <propiedades-page @open-pvt="page='pvt'" @toast="showToast" />
        </div>

        <div v-if="page==='pvt'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <pvt-page :proc="proc" @back="page='propiedades'" @toast="showToast" />
        </div>

        <div v-if="page==='historico_alarmas'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <historico-alarmas-page />
        </div>

        <div v-if="page==='reportes'" class="flex-1 overflow-y-auto overflow-x-hidden flex items-center justify-center">
          <reportes-page />
        </div>

        <div v-if="page==='data_cruda'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <data-cruda-page :proc="proc"/>
        </div>

        <div v-if="page==='prueba_progreso'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <prueba-progreso-page :proc="proc" />
        </div>

        <div v-if="page==='rangos'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <rangos-page
            :alarmas="alarmas"
            :proc="proc"
            :instrument-selection="instrumentSelection"
            @saved="loadAlarmas"
            @toast="showToast"/>
        </div>

        <div v-if="page==='config_instrument_2'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <config-instrument-2-page
            :instrument-selection="instrumentSelection"
            @toast="showToast"/>
        </div>

        <div v-if="page==='calibracion'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <calibracion-page @toast="showToast" />
        </div>

        <div v-if="page==='config_instrument_3'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <config-instrument-3-page @toast="showToast" />
        </div>

        <div v-if="page==='daq_config'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <daq-config-page />
        </div>

        <div v-if="page==='hart_config'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <hart-config-page />
        </div>

        <div v-if="page==='config_reporte'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <config-reporte-page @toast="showToast" />
        </div>

        <div v-if="page==='modbus_rtu_config'" class="flex-1 overflow-y-auto overflow-x-hidden">
          <modbus-rtu-config-page />
        </div>

        <div v-if="page==='variable_canvas'" class="flex-1 overflow-hidden">
          <variable-canvas-page
            :proc="proc"
            :pid_p="pid_p"
            :pid_n="pid_n"
            :alarmas="alarmas"
            :lazos="lazos"
            :instrument-selection="instrumentSelection"
            @open-pid="openPid" />
        </div>
      </div>
    </div>

    <!-- PID Modal -->
    <pid-modal v-if="modalPid.show"
      :pid="modalPid.pid==='PIC-01' ? pid_p : pid_n"
      :tag="modalPid.pid"
      :control-pid-gas="instrumentSelection.b_Control_PID_Gas"
      @close="modalPid.show=false"
      @save="savePid"/>

    <!-- Modal Acceso Configuración (Mantenimiento) -->
    <div v-if="configAuth.showModal" class="modal-overlay" @click.self="configAuth.showModal = false">
      <div class="pvt-modal-card animation-scale-in">
        <div class="prop-card-hdr">
          <div class="prop-card-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            Acceso a Configuración
          </div>
          <button type="button" @click="configAuth.showModal = false" class="text-text-secondary hover:text-text-primary text-lg leading-none cursor-pointer bg-transparent border-0" title="Cerrar">✕</button>
        </div>
        <form @submit.prevent="submitConfigAuth" class="p-5 flex flex-col gap-3.5">
          <p class="text-xs text-text-secondary leading-relaxed">
            Ingrese las credenciales de mantenimiento para acceder al menú de configuración.
          </p>
          <div class="prop-tile">
            <div class="prop-lbl">Usuario</div>
            <input ref="configUserInput"
                   type="text"
                   v-model.trim="configAuth.usuario"
                   @input="configAuth.error = ''"
                   placeholder="mantenimiento"
                   autocomplete="off"
                   required
                   class="prop-input" />
          </div>
          <div class="prop-tile">
            <div class="prop-lbl">Contraseña</div>
            <div class="flex items-center gap-2">
              <input :type="configAuth.showPassword ? 'text' : 'password'"
                     v-model="configAuth.password"
                     @input="configAuth.error = ''"
                     placeholder="••••••••"
                     autocomplete="off"
                     required
                     class="prop-input" />
              <button type="button"
                      @click="configAuth.showPassword = !configAuth.showPassword"
                      class="prop-btn prop-btn-cancel px-2.5 py-2 flex-shrink-0"
                      :title="configAuth.showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'">
                {{ configAuth.showPassword ? '🙈' : '👁' }}
              </button>
            </div>
          </div>
          <div v-if="configAuth.error" class="px-3 py-2 rounded-lg text-xs font-semibold border" style="background:rgba(220,38,38,0.12);border-color:rgba(220,38,38,0.4);color:#ef4444;">
            {{ configAuth.error }}
          </div>
          <div class="flex justify-end gap-2.5 pt-1">
            <button type="button" @click="configAuth.showModal = false" class="prop-btn prop-btn-cancel">
              Cancelar
            </button>
            <button type="submit" :disabled="configAuth.loading" class="prop-btn prop-btn-edit">
              {{ configAuth.loading ? 'Verificando...' : 'Ingresar' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Toasts -->
    <div class="toast-container">
      <div v-for="t in toasts" :key="t.id" :class="['toast',t.type]">{{ t.msg }}</div>
    </div>
  </div>`,

  setup() {
    const page = ref('proceso');
    const connected = ref(false);
    const db_ok = ref(false);
    const lazos = ref(true);
    const toasts = ref([]);
    const alarmas = ref([]);
    const clock = ref('--:--:--');
    const sidebarOpen = ref(true);
    
    const isLightMode = ref(false);

    function toggleTheme() {
      isLightMode.value = !isLightMode.value;
      if (isLightMode.value) {
        document.documentElement.classList.add('light-theme');
        localStorage.setItem('theme', 'light');
      } else {
        document.documentElement.classList.remove('light-theme');
        localStorage.setItem('theme', 'dark');
      }
    }

    // Inicializar el tema
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
      isLightMode.value = true;
      document.documentElement.classList.add('light-theme');
    }

    const expandedMenus = reactive({
      conf_instrum: false,
      prueba: false
    });

    const instrumentSelection = reactive({
      b_Control_PID_Gas: false,
      b_PID_POSIC_SW: false,
      b_Sw_Wedge_Gas: false,
      b_SW_DIL_MEDIDO_CALC: false,
      b_Sw_Wedge_Gas_2: false,
      b_SEL_LAMINAR: false,
      b_SEL_T_baja: false
    });

    const CONFIG_PAGES = new Set([
      'variable_canvas', 'propiedades', 'pvt', 'rangos',
      'config_instrument_2', 'config_instrument_3', 'calibracion',
      'daq_config', 'hart_config', 'modbus_rtu_config', 'config_reporte'
    ]);

    const configAuth = reactive({
      unlocked: sessionStorage.getItem('x4_config_unlocked') === '1',
      showModal: false,
      usuario: '',
      password: '',
      showPassword: false,
      error: '',
      loading: false,
      pendingPage: null
    });
    const configUserInput = ref(null);

    function openConfigAuthModal(pendingPage = null) {
      configAuth.error = '';
      configAuth.usuario = '';
      configAuth.password = '';
      configAuth.showPassword = false;
      configAuth.pendingPage = pendingPage;
      configAuth.showModal = true;
      nextTick(() => { configUserInput.value?.focus(); });
    }

    async function submitConfigAuth() {
      if (configAuth.loading) return;
      configAuth.loading = true;
      configAuth.error = '';
      try {
        const res = await fetch('/api/config-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            usuario: configAuth.usuario,
            password: configAuth.password
          })
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok) {
          configAuth.unlocked = true;
          sessionStorage.setItem('x4_config_unlocked', '1');
          configAuth.showModal = false;
          configAuth.password = '';
          configAuth.error = '';
          sidebarOpen.value = true;
          expandedMenus.conf_instrum = true;
          if (configAuth.pendingPage) {
            page.value = configAuth.pendingPage;
            configAuth.pendingPage = null;
          }
          showToast('🔓 Acceso a Configuración habilitado');
        } else {
          configAuth.error = d.error || 'Usuario o contraseña incorrectos';
          configAuth.password = '';
        }
      } catch (e) {
        configAuth.error = 'Error de conexión al validar credenciales';
      } finally {
        configAuth.loading = false;
      }
    }

    function lockConfig() {
      configAuth.unlocked = false;
      sessionStorage.removeItem('x4_config_unlocked');
      expandedMenus.conf_instrum = false;
      if (CONFIG_PAGES.has(page.value)) {
        page.value = 'proceso';
      }
      showToast('🔒 Configuración bloqueada');
    }

    function handleNavClick(item) {
      if (item.key === 'conf_instrum' && !configAuth.unlocked) {
        openConfigAuthModal(null);
        return;
      }
      if (item.children) {
        if (!sidebarOpen.value) {
          sidebarOpen.value = true;
          expandedMenus[item.key] = true;
        } else {
          expandedMenus[item.key] = !expandedMenus[item.key];
        }
      } else {
        page.value = item.key;
        if (window?.innerWidth < 768) sidebarOpen.value = false;
      }
    }

    function handleChildClick(item, child) {
      if (item.key === 'conf_instrum' && !configAuth.unlocked) {
        openConfigAuthModal(child.key);
        return;
      }
      page.value = child.key;
      if (window?.innerWidth < 768) sidebarOpen.value = false;
    }

    const navItems = [
      { key: 'proceso', icon: `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="currentColor"><path d="M240-440h360v-80H240v80Zm0-120h360v-80H240v80Zm-80 400q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h640q33 0 56.5 23.5T880-720v480q0 33-23.5 56.5T800-160H160Zm0-80h640v-480H160v480Zm0 0v-480 480Z"/></svg>`, label: 'Inicio / Proceso' },
      { key: 'historico_alarmas', icon: `<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="currentColor"><path d="M440-120v-200h80v200h-80Zm323-101L621-362l57-57 141 142-56 56Zm-566 0-56-56 141-142 57 57-142 141Zm3-539v40h560v-40H200Zm124 120 12 40h288l12-40H324Zm12 120q-26 0-47-15.5T260-576l-20-64h-40q-33 0-56.5-23.5T120-720v-120h720v120q0 33-23.5 56.5T760-640h-40l-26 68q-9 23-29 37.5T620-520H336ZM200-760v40-40Z"/></svg>`, label: 'Hist. Alarmas' },
      {
        key: 'prueba',
        icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24px" height="24px" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path fill="currentColor" d="M13 3H6v18h12V8" opacity=".2" stroke="none"/><path fill="currentColor" d="m9 9 3 3 -3 3Z" opacity=".2" stroke="none"/><path d="M13 3H6v18h12V8"/><path d="m9 9 3 3 -3 3Z"/><path d="M8 18h8"/></g></svg>',
        label: 'Prueba',
        children: [
          { key: 'inicio_prueba', label: 'Inicio Prueba' },
          { key: 'data_cruda', label: 'Data Cruda' },
          { key: 'prueba_progreso', label: 'Prueba Progreso' },
          { key: 'reportes', label: 'Reportes' },
        ]
      },
      {
        key: 'conf_instrum',
        icon: `
<svg xmlns="http://www.w3.org/2000/svg" height="48px" viewBox="0 -960 960 960" width="25px" fill="currentColor"><path d="m388-80-20-126q-19-7-40-19t-37-25l-118 54-93-164 108-79q-2-9-2.5-20.5T185-480q0-9 .5-20.5T188-521L80-600l93-164 118 54q16-13 37-25t40-18l20-127h184l20 126q19 7 40.5 18.5T669-710l118-54 93 164-108 77q2 10 2.5 21.5t.5 21.5q0 10-.5 21t-2.5 21l108 78-93 164-118-54q-16 13-36.5 25.5T592-206L572-80H388Zm48-60h88l14-112q33-8 62.5-25t53.5-41l106 46 40-72-94-69q4-17 6.5-33.5T715-480q0-17-2-33.5t-7-33.5l94-69-40-72-106 46q-23-26-52-43.5T538-708l-14-112h-88l-14 112q-34 7-63.5 24T306-642l-106-46-40 72 94 69q-4 17-6.5 33.5T245-480q0 17 2.5 33.5T254-413l-94 69 40 72 106-46q24 24 53.5 41t62.5 25l14 112Zm44-210q54 0 92-38t38-92q0-54-38-92t-92-38q-54 0-92 38t-38 92q0 54 38 92t92 38Zm0-130Z"/></svg>`,
        label: 'Configuracion',
        children: [
          { key: 'variable_canvas', label: 'Monitor Variables' },
          { key: 'propiedades', label: 'Propiedades' },
          { key: 'rangos', label: 'Rangos y Alarmas' },
          { key: 'config_instrument_2', label: 'Seleccion Instrumentos' },
          { key: 'config_instrument_3', label: 'Selección de Fórmulas' },
          { key: 'calibracion', label: 'Datos Calibración' },
          { key: 'daq_config', label: 'Config AI/AO/DI/DO' },
          { key: 'hart_config', label: 'Config HART' },
          { key: 'modbus_rtu_config', label: 'Configuración Modbus' },
          { key: 'config_reporte', label: 'Config de Reporte' },
        ]
      },
    ];

    const proc = reactive({
      r_LIT_001: 0, r_WC: 0, PDI_01: 0, r_Q_gas_STD: 0, r_P_Gas: 0, r_T_Gas: 0,
      r_P_Oil: 0, r_PDT_02: 0, r_T_oil_F: 0, r_T_Oil_C: 0, r_Q_gas: 0,
      r_GVoidF: 0, r_v_oil_medida: 0, r_nivel_aux: 0, dp_nivel_aux: 0, r_DP_gas: 0, r_Transmisor_Gas: 0,
      PCV_01_cv: 0, LCV_01_cv: 0, timestamp: '--',
      Est_Q_Liq: 0, Est_Q_Crudo: 0, Est_Q_Neto: 0, Est_Q_Dil: 0, Est_Q_Agua: 0, Est_Q_Gas: 0,
      Q_Liq: 0, Q_Crudo: 0, Q_Neto: 0, Q_Dil: 0, Q_Agua: 0, Q_Gas: 0,
      // ── Estado de Prueba ──────────────────────────
      b_Prueba_en_Progreso: false,
      b_Parada_en_Progreso: false,
      ad_TIEMPO_inicio_prueba: [0,0,0,0,0,0,0,0],
      ad_TIEMPO_prueba: [0,0,0,0,0,0,0,0],
      ar_TIEMPO_prueba_TOTAL: [0,0,0,0,0,0,0,0],
      ad_IHM_HORA_inicio: [0,0,0,0,0,0,0,0],
      // ── Tags Inicio Prueba ────────────────────────
      i_duracion_prueba_horas: 0,
      as_Codigo_pozo_16: '', as_Codigo_pozo_17: '', as_Codigo_pozo_03: '',
      as_Codigo_pozo_06: '', as_Codigo_pozo_08: '', as_Codigo_pozo_18: '',
      as_Codigo_pozo_19: '',
      r_T_Yac_C: 0, r_API_formacion_BM: 0, r_API_2: 0, r_API_1: 0, r_caudal_dil_BM: 0,
      i_posicion_combo_box_1: 0, i_posicion_combo_box_2: 0,
    });
    const pid_p = reactive({ instrumento: 'PIC-01', modo: 'Manual', PV: 0, CV: 0, SP: 0, CV_manual: 0, Kp: 1.2, Ki: 0.08, Kd: 0.05 });
    const pid_n = reactive({ instrumento: 'LIC-01', modo: 'Manual', PV: 0, CV: 0, SP: 0, CV_manual: 0, Kp: 1.0, Ki: 0.10, Kd: 0.02 });
    const modalPid = reactive({ show: false, pid: 'PIC-01' });
    const commErrors = reactive({});

    let clockTimer;
    const tickClock = () => { clock.value = new Date().toLocaleTimeString('es-VE'); };

    function showToast(msg, type = 'success') {
      const id = Date.now();
      toasts.value.push({ id, msg, type });
      setTimeout(() => { toasts.value = toasts.value.filter(t => t.id !== id); }, 3000);
    }

    async function loadAlarmas() {
      try { alarmas.value = await (await fetch('/api/alarmas')).json(); } catch (e) { }
    }

    function openPid(tag) { modalPid.pid = tag; modalPid.show = true; }

    async function savePid(payload) {
      try {
        const r = await fetch(`/api/pid/${payload.instrumento}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        });
        if (r.ok) {
          const d = await r.json();
          Object.assign(payload.instrumento === 'PIC-01' ? pid_p : pid_n, d);
          showToast(`✅ ${payload.instrumento} guardado`);
          modalPid.show = false;
        }
      } catch (e) { showToast('❌ Error al guardar', 'error'); }
    }

    async function toggleLazos() {
      try {
        const d = await (await fetch('/api/plc/lazos', { method: 'POST' })).json();
        lazos.value = d.lazos_habilitados;
        showToast(lazos.value ? '✅ Lazos habilitados' : '⚠️ Lazos deshabilitados', lazos.value ? 'success' : 'error');
      } catch (e) { }
    }

    let socket;
    onMounted(() => {
      loadAlarmas();
      clockTimer = setInterval(tickClock, 1000);
      tickClock();
      socket = io({ transports: ['websocket'], reconnectionDelay: 1000 });
      window._appSocket = socket;  // Exponer globalmente para subcomponentes
      socket.on('connect', () => { connected.value = true; });
      socket.on('disconnect', () => { connected.value = false; });
      socket.on('process_data', d => {
        Object.assign(proc, d.process);
        Object.assign(pid_p, d.pid_presion);
        Object.assign(pid_n, d.pid_nivel);
        lazos.value = d.lazos_habilitados;
        db_ok.value  = d.db_ok ?? false;
        const incomingErrs = d.comm_errors || {};
        Object.keys(commErrors).forEach(k => { if (!(k in incomingErrs)) delete commErrors[k]; });
        Object.assign(commErrors, incomingErrs);
        if (d.instrument_selection) {
          Object.assign(instrumentSelection, d.instrument_selection);
        }
      });
      socket.on('pid_updated', d => { Object.assign(d.instrumento === 'PIC-01' ? pid_p : pid_n, d); });
      socket.on('pid_config', d => {
        if (d['PIC-01']) Object.assign(pid_p, d['PIC-01']);
        if (d['LIC-01']) Object.assign(pid_n, d['LIC-01']);
      });
    });
    onUnmounted(() => { clearInterval(clockTimer); if (socket) socket.disconnect(); });

    return {
      page, connected, db_ok, lazos, toasts, alarmas, clock, proc, pid_p, pid_n, modalPid, commErrors,
      sidebarOpen, navItems, openPid, savePid, toggleLazos, loadAlarmas, showToast,
      expandedMenus, handleNavClick, handleChildClick, instrumentSelection, isLightMode, toggleTheme,
      configAuth, configUserInput, submitConfigAuth, lockConfig
    };
  }
};

// ═══════════════════════════════════════════════════════════════
// PROCESO PAGE  –  Imagen P&ID + tags superpuestos (shifted right)
// ═══════════════════════════════════════════════════════════════
const PID_DEFAULT_TAGS = [
  { key: 'lit_01',           label: 'LIT-01 / LIT-01-Aux', group: 'Nivel' },
  { key: 'fit_03',           label: 'FIT-03',              group: 'Gas' },
  { key: 'pit_01',           label: 'PIT-01',              group: 'Gas' },
  { key: 'tit_02',           label: 'TIT-02',              group: 'Gas' },
  { key: 'laminar_a',        label: 'Laminar A',           group: 'Líquido' },
  { key: 'wedge',            label: 'Wedge (inH2O)',        group: 'Líquido' },
  { key: 'wedge_presion',    label: 'Wedge Presión (PSIG)', group: 'Líquido' },
  { key: 'tit_01',           label: 'TIT-01',              group: 'Líquido' },
  { key: 'wc',               label: 'WC',                  group: 'Líquido' },
  { key: 'vit_01',           label: 'VIT-01',              group: 'Líquido' },
  { key: 'gas_01',           label: 'A %GAS-01',           group: 'Líquido' },
  { key: 'coriolis_density', label: 'Coriolis: Densidad',  group: 'Coriolis' },
  { key: 'coriolis_temp',    label: 'Coriolis: Temp.',     group: 'Coriolis' },
  { key: 'coriolis_flow',    label: 'Coriolis: Caudal',    group: 'Coriolis' },
  { key: 'pic_01',           label: 'PIC-01 / PCV-01',     group: 'Válvulas' },
  { key: 'lic_01',           label: 'LIC-01 / LCV-01',     group: 'Válvulas' },
];

function _defaultPidTagVis() {
  const obj = {};
  PID_DEFAULT_TAGS.forEach(t => { obj[t.key] = true; });
  return obj;
}

const ProcesoPage = {
  name: 'ProcesoPage',
  props: ['proc', 'pid_p', 'pid_n', 'alarmas', 'lazos', 'instrumentSelection', 'commErrors'],
  emits: ['open-pid'],
  template: `
  <div class="flex flex-col h-full overflow-hidden">
    <!-- ══ CANVAS con imagen de fondo P&ID ══ -->
    <div class="pid-wrap">

      <!-- INDICADOR MÉTODO DE LÍQUIDO ACTIVO EN CÁLCULOS -->
      <div class="pid-active-method" style="position: absolute; top: 12px; left: 12px; z-index: 10; display: flex; align-items: center; gap: 8px; background: rgba(10, 18, 30, 0.85); border: 1.5px solid #0f3d5c; padding: 6px 12px; border-radius: 6px; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">
        <span style="font-size: 11px; font-weight: 700; color: #a5b4fc; text-transform: uppercase; letter-spacing: 0.5px;">Método Activo:</span>
        <span class="inst-mode-badge" :class="activeMethodBadgeClass" style="font-size: 11px; font-weight: 800; padding: 2px 6px; border-radius: 4px;">
          {{ activeMethodLabel }}
        </span>
      </div>

      <!-- Imagen del P&ID -->
      <img src="/static/img/pid_fondos.png" class="pid-bg-img"
           alt="P&ID Diagrama"
           @error="imgError=true"
           v-show="!imgError"/>

      <!-- Fallback si la imagen no existe -->
      <div v-if="imgError" class="pid-no-img">
        📁 Copia tu imagen del P&ID a:<br/>
        <code>static/img/pid_fondo.png</code><br/>
        y recarga la página.
      </div>

      <!-- ══ OVERLAY NIVEL SEPARADOR (LIT-01 + Corte de Agua WC animado) ══ -->
      <div class="tank-overlay">
        <div class="tank-liquid"
             :style="{ height: levelPct + '%' }">
          <div class="tank-level-wave"
               :class="{ 'is-water-top': wcPct >= 99 }"
               v-if="levelPct > 2 && levelPct < 98"></div>
          <div class="tank-oil"></div>
          <div class="tank-water"
               :style="{ height: wcPct + '%' }">
            <div class="tank-water-wave" v-if="wcPct > 1 && wcPct < 99 && levelPct > 4"></div>
            <span class="tank-wc-label" v-if="waterLevelPct >= 14">WC {{ fmt(wcPct, 0) }}%</span>
          </div>
        </div>
        <div class="tank-gloss"></div>
        <div class="tank-scale">
          <span>100</span>
          <span>50</span>
          <span>0</span>
        </div>
      </div>

      <!-- TAG LIT-01 (junto al tanque) -->
      <div v-if="isTagVisible('lit_01')" class="pid-tag li-tag" :class="tagCls(instrumentSelection?.b_PID_POSIC_SW ? 'r_nivel_aux' : 'r_LIT_001')">
        <div class="pt-name">{{ instrumentSelection?.b_PID_POSIC_SW ? 'LIT-01-Aux' : 'LIT-01' }}<span v-if="isErr(instrumentSelection?.b_PID_POSIC_SW ? 'r_nivel_aux' : 'r_LIT_001')" class="pt-err-badge">ERR</span></div>
        <div class="pt-val">{{ valFmt(instrumentSelection?.b_PID_POSIC_SW ? 'r_nivel_aux' : 'r_LIT_001', 1) }}<span class="pt-unit"> %</span></div>
        <div class="li-bar-wrap">
          <div class="li-bar-fill" :style="{width: Math.min(100,Math.max(0,(instrumentSelection?.b_PID_POSIC_SW ? proc.r_nivel_aux : proc.r_LIT_001)||0))+'%'}"></div>
        </div>
      </div>
      <!-- ════ FILA SUPERIOR: FIT-03 | PIT-01 | TIT-02 ════ -->
      <div v-if="isTagVisible('fit_03') || isTagVisible('pit_01') || isTagVisible('tit_02')" class="pid-tag-group top-row">
        <div v-if="isTagVisible('fit_03')" class="pid-tag" :class="tagCls('r_Q_gas_STD')">
          <div class="pt-name">FIT-03<span v-if="isErr('r_Q_gas_STD')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('r_Q_gas_STD', 2) }}<span class="pt-unit"> MSCFD</span></div>
        </div>
        <div v-if="isTagVisible('pit_01')" class="pid-tag" :class="tagCls('r_P_Gas')">
          <div class="pt-name">PIT-01<span v-if="isErr('r_P_Gas')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('r_P_Gas', 2) }}<span class="pt-unit"> PSIG</span></div>
        </div>
        <div v-if="isTagVisible('tit_02')" class="pid-tag" :class="tagCls('r_T_Gas', 'r_T_oil_F')">
          <div class="pt-name">TIT-02<span v-if="isErr('r_T_Gas')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">
            <span v-if="alarmCls('r_T_Gas')" class="pt-alarm-icon">🔴</span>
            {{ valFmt('r_T_Gas', 1) }}<span class="pt-unit"> °C</span>
          </div>
          <div class="pt-val pt-secondary">{{ valFmt('r_T_oil_F', 2) }}<span class="pt-unit"> °F</span><span v-if="isErr('r_T_oil_F')" class="pt-err-badge">ERR</span></div>
        </div>
      </div>

      <!-- ════ FILA INFERIOR: LAMINAR A | WEDGE | WEDGE PRESIÓN | TIT-01 | WC | VIT-01 | A % GAS-01 ════ -->
      <div v-if="isTagVisible('laminar_a') || isTagVisible('wedge') || isTagVisible('wedge_presion') || isTagVisible('tit_01') || isTagVisible('wc') || isTagVisible('vit_01') || isTagVisible('gas_01')" class="pid-tag-group bot-row">
        <div v-if="isTagVisible('laminar_a')" class="pid-tag" :class="tagCls('PDI_01')">
          <div class="pt-name">Laminar A<span v-if="isErr('PDI_01')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('PDI_01', 2) }}<span class="pt-unit"> inH2O</span></div>
        </div>
        <div v-if="isTagVisible('wedge')" class="pid-tag" :class="tagCls('r_PDT_02')">
          <div class="pt-name">Wedge<span v-if="isErr('r_PDT_02')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('r_PDT_02', 2) }}<span class="pt-unit"> inH2O</span></div>
        </div>
        <div v-if="isTagVisible('wedge_presion')" class="pid-tag" :class="tagCls('r_P_Oil')">
          <div class="pt-name">Wedge Presión<span v-if="isErr('r_P_Oil')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('r_P_Oil', 2) }}<span class="pt-unit"> PSIG</span></div>
        </div>
        <div v-if="isTagVisible('tit_01')" class="pid-tag" :class="tagCls('r_T_Oil_C')">
          <div class="pt-name">TIT-01<span v-if="isErr('r_T_Oil_C')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('r_T_Oil_C', 2) }}<span class="pt-unit"> °C</span></div>
        </div>
        <div v-if="isTagVisible('wc')" class="pid-tag" :class="tagCls('r_WC')">
          <div class="pt-name">WC<span v-if="isErr('r_WC')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('r_WC', 1) }}<span class="pt-unit"> %</span></div>
          <div class="li-bar-wrap">
            <div class="li-bar-fill" :style="{width: Math.min(100,Math.max(0,proc.r_WC||0))+'%'}"></div>
          </div>
        </div>
        <div v-if="isTagVisible('vit_01')" class="pid-tag" :class="tagCls('r_v_oil_medida')">
          <div class="pt-name">VIT-01<span v-if="isErr('r_v_oil_medida')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('r_v_oil_medida', 1) }}<span class="pt-unit"> CP</span></div>
        </div>
        <div v-if="isTagVisible('gas_01')" class="pid-tag" :class="tagCls('r_GVoidF')">
          <div class="pt-name">A %GAS-01<span v-if="isErr('r_GVoidF')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">
            <span v-if="alarmCls('r_GVoidF')" class="pt-alarm-icon">🔥</span>
            {{ valFmt('r_GVoidF', 1) }}<span class="pt-unit"> %</span>
          </div>
        </div>
      </div>

      <!-- ════ FILA CORIOLIS ════ -->
      <div v-if="isTagVisible('coriolis_density') || isTagVisible('coriolis_temp') || isTagVisible('coriolis_flow')" class="pid-tag-group" style="left: 35%; top: 75%;">
        <div v-if="isTagVisible('coriolis_density')" class="pid-tag" :class="tagCls('Coriolis_Density')">
          <div class="pt-name">Densidad<span v-if="isErr('Coriolis_Density')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('Coriolis_Density', 3) }}<span class="pt-unit"> gr/cm³</span></div>
        </div>
        <div v-if="isTagVisible('coriolis_temp')" class="pid-tag" :class="tagCls('Coriolis_Temp')">
          <div class="pt-name">Temperatura<span v-if="isErr('Coriolis_Temp')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ valFmt('Coriolis_Temp', 2) }}<span class="pt-unit"> °F</span></div>
        </div>
        <div v-if="isTagVisible('coriolis_flow')" class="pid-tag" :class="tagCls('Coriolis_Vol_flow_Rate', 'r_caudal_dil_BM')">
          <div class="pt-name">Caudal<span v-if="isErr('Coriolis_Vol_flow_Rate') || isErr('r_caudal_dil_BM')" class="pt-err-badge">ERR</span></div>
          <div class="pt-val">{{ (isErr('Coriolis_Vol_flow_Rate') || isErr('r_caudal_dil_BM')) ? '0.00' : fmt(proc.r_caudal_dil_BM, 2) }}<span class="pt-unit"> BB/D</span></div>
        </div>
      </div>

      <!-- ══ PIC-01 / PCV-01 ══ -->
      <div v-if="isTagVisible('pic_01')" class="pid-valve-block pcv-pos">
        <div class="pvb-row">
          <span class="pvb-tag-lbl">PIC-01</span>
          <button class="pvb-mode" :class="pid_p.modo==='Manual'?'manual':'auto'"
            @click="$emit('open-pid','PIC-01')">{{ pid_p.modo }}</button>
        </div>
        <div class="pvb-cv-row">PCV-01&nbsp;<span class="pvb-cv">{{ fmt(pid_p.CV,1) }}%</span></div>
      </div>

      <!-- ══ LIC-01 / LCV-01 ══ -->
      <div v-if="isTagVisible('lic_01')" class="pid-valve-block lcv-pos">
        <div class="pvb-row">
          <span class="pvb-tag-lbl">LIC-01</span>
          <button class="pvb-mode" :class="pid_n.modo==='Manual'?'manual':'auto'"
            @click="$emit('open-pid','LIC-01')">{{ pid_n.modo }}</button>
        </div>
        <div class="pvb-cv-row">LCV-01&nbsp;<span class="pvb-cv">{{ fmt(pid_n.CV,1) }}%</span></div>
      </div>

      <!-- Banner lazos deshabilitados -->
      <div v-if="!lazos" class="pid-lazos-banner">⚠️ LAZOS DESHABILITADOS</div>

      <!-- ══ TARJETAS CANVAS PERSONALIZADAS (solo lectura) ══ -->
      <!-- Cargadas desde canvas_layout, actualizadas cada 2s con valores Modbus -->
      <div v-for="card in canvasCards" :key="card.id"
           class="var-card absolute pointer-events-none select-none"
           :style="{
             left:        card.pos_x + 'px',
             top:         card.pos_y + 'px',
             borderColor: card._error ? '#ef4444' : card._color.border,
             boxShadow:   card._error ? '0 4px 16px rgba(239,68,68,0.45)' : ('0 4px 16px rgba(0,0,0,0.4), 0 0 8px ' + card._color.glow),
             zIndex:      50,
           }">
        <div class="var-card-bar" :style="{ background: card._error ? '#ef4444' : card._color.gradient }"></div>
        <div class="var-card-body">
          <div class="text-[10px] font-bold uppercase tracking-widest truncate flex items-center gap-1"
               :style="{ color: card._error ? '#f87171' : card._color.text }">
            <span class="truncate">{{ card.var_label || card.var_name }}</span>
            <span v-if="card._error" class="px-1 rounded bg-red-600 text-white text-[8px]">ERR</span>
          </div>
          <div class="text-[9px] font-mono opacity-60 truncate" style="color:var(--text-secondary)">
            {{ card.var_name }}
          </div>
          <div class="var-card-value font-mono" :style="{ color: card._error ? '#f87171' : card._color.text }">
            {{ card._error ? '0.0000' : (card._live_val !== null && card._live_val !== undefined ? Number(card._live_val).toFixed(4) : '—') }}
          </div>
        </div>
      </div>

    </div>

    <!-- TABLAS INFERIORES -->
    <div class="flex-shrink-0 bg-bg-card border border-transparent rounded-b-xl overflow-hidden mt-0.5">
      <table class="w-full text-xs">
        <thead>
          <tr class="bg-bg-surface text-text-primary font-semibold border-b border-transparent">
            <th class="py-1 px-2 uppercase text-[10px]">TIPO</th>
            <th class="py-1 px-2 uppercase text-[10px]">Q LIQ (BBLD)</th>
            <th class="py-1 px-2 uppercase text-[10px]">Q CRUDO (BBLD)</th>
            <th class="py-1 px-2 uppercase text-[10px]">Q NETO (BBLD)</th>
            <th class="py-1 px-2 uppercase text-[10px]">Q DIL (BBLD)</th>
            <th class="py-1 px-2 uppercase text-[10px]">Q AGUA (BBLD)</th>
            <th class="py-1 px-2 uppercase text-[10px]">Q GAS (MCFD)</th>
          </tr>
        </thead>
        <tbody class="text-text-primary">
          <!-- Fila 1: Caudales Estimados (durante prueba activa) -->
          <tr class="border-b border-transparent bg-text-primary/5">
            <td class="text-center py-1.5"><span class="font-bold bg-accent-yellow/20 text-accent-yellow px-2 py-0.5 rounded text-[10px]">ESTIMADOS</span></td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Est_Q_Liq?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Est_Q_Crudo?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Est_Q_Neto?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Est_Q_Dil?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Est_Q_Agua?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Est_Q_Gas?.toFixed(3) || '0.000' }}</td>
          </tr>

          <!-- Fila 2: Caudales Medidos (en tiempo real) -->
          <tr>
            <td class="text-center py-1.5"><span class="font-bold bg-accent-blue/20 text-accent-blue px-2 py-0.5 rounded text-[10px]">MEDIDOS</span></td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Q_Liq?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Q_Crudo?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Q_Neto?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Q_Dil?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Q_Agua?.toFixed(3) || '0.000' }}</td>
            <td class="text-center font-mono text-[11px] py-1.5">{{ proc.Q_Gas?.toFixed(3) || '0.000' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>`,

  setup(props) {
    const { ref, reactive, computed, onMounted, onUnmounted } = Vue;
    const imgError    = ref(false);
    const canvasCards = ref([]);   // Tarjetas personalizadas del canvas_layout
    const tagVis      = reactive(_defaultPidTagVis());
    let _cardPollTimer = null;

    const isTagVisible = (key) => tagVis[key] !== false;

    function _applyTagVis(tagsObj) {
      if (!tagsObj || typeof tagsObj !== 'object') return;
      PID_DEFAULT_TAGS.forEach(t => {
        if (Object.prototype.hasOwnProperty.call(tagsObj, t.key)) {
          tagVis[t.key] = !!tagsObj[t.key];
        }
      });
    }

    async function loadTagVisibility() {
      try {
        const res = await fetch('/api/pid_tags_visibility');
        const data = await res.json();
        if (data && data.tags) _applyTagVis(data.tags);
      } catch (e) { /* silencioso */ }
    }

    function _onTagVisSocket(payload) {
      if (payload && payload.tags) _applyTagVis(payload.tags);
    }

    const fmt = (v, d = 2) => (v !== undefined && v !== null) ? parseFloat(v).toFixed(d) : '—';

    // Paleta de colores — debe coincidir con VariableCanvasPage
    const COLOR_MAP = {
      blue:   { text: '#60a5fa', border: '#2563eb', glow: 'rgba(37,99,235,0.35)',  gradient: 'linear-gradient(90deg,#1e3a8a,#2563eb)' },
      cyan:   { text: '#22d3ee', border: '#06b6d4', glow: 'rgba(6,182,212,0.35)',  gradient: 'linear-gradient(90deg,#164e63,#0891b2)' },
      green:  { text: '#4ade80', border: '#16a34a', glow: 'rgba(22,163,74,0.35)',  gradient: 'linear-gradient(90deg,#14532d,#16a34a)' },
      yellow: { text: '#fbbf24', border: '#d97706', glow: 'rgba(217,119,6,0.35)',  gradient: 'linear-gradient(90deg,#78350f,#d97706)' },
      red:    { text: '#f87171', border: '#dc2626', glow: 'rgba(220,38,38,0.35)',  gradient: 'linear-gradient(90deg,#7f1d1d,#dc2626)' },
      purple: { text: '#c084fc', border: '#9333ea', glow: 'rgba(147,51,234,0.35)', gradient: 'linear-gradient(90deg,#4c1d95,#9333ea)' },
    };

    // Cargar tarjetas del canvas y enriquecer con valores vivos
    async function loadCanvasCards() {
      try {
        const [layoutRes, varsRes] = await Promise.all([
          fetch('/api/canvas_layout'),
          fetch('/api/modbus_rtu/variables/list'),
        ]);
        const layout = await layoutRes.json();
        const vars   = await varsRes.json();
        if (!Array.isArray(layout)) return;
        // Crear mapa de valores vivos y estado de error
        const valMap = {};
        const errMap = {};
        (Array.isArray(vars) ? vars : []).forEach(v => {
          valMap[v.var_name] = v.current_val;
          errMap[v.var_name] = !!v.error;
        });
        // Combinar layout con valores y paleta de colores
        canvasCards.value = layout.map(c => ({
          ...c,
          _error:    !!errMap[c.var_name],
          _live_val: errMap[c.var_name] ? 0.0 : (valMap[c.var_name] !== undefined ? valMap[c.var_name] : c.current_val),
          _color:    COLOR_MAP[c.color] || COLOR_MAP.blue,
        }));
      } catch (e) {
        console.warn('[ProcesoPage] Error cargando canvas_layout:', e);
      }
    }

    onMounted(() => {
      loadCanvasCards();
      loadTagVisibility();
      if (window._appSocket) {
        window._appSocket.on('pid_tags_visibility_updated', _onTagVisSocket);
      }
      _cardPollTimer = setInterval(loadCanvasCards, 1000);
    });
    onUnmounted(() => {
      if (_cardPollTimer) clearInterval(_cardPollTimer);
      if (window._appSocket) {
        window._appSocket.off('pid_tags_visibility_updated', _onTagVisSocket);
      }
    });


    const alarmMap = computed(() => {
      const m = {};
      (props.alarmas || []).forEach(a => { m[a.instrumento] = a; });
      return m;
    });

    function alarmCls(key) {
      const tagMap = {
        r_Q_gas_STD: 'FI-03',
        r_P_Gas: 'PI-01',
        r_T_Oil_C: 'TI-01',
        r_LIT_001: 'LI-01',
        r_nivel_aux: 'NIV-AUX',
        PDI_01: 'PDI-01',
        r_PDT_02: 'PDI-02',
        r_PDT_03: 'PDI-03',
        r_DP_gas: 'PDI-04',
        r_Transmisor_Gas: 'PDI-04',
        r_P_Oil: 'PI-02',
        r_T_Gas: 'TI-02',
        r_GVoidF: 'GAS-01',
        r_v_oil_medida: 'VI-01',
        r_WC: 'WC',
        Coriolis_Density: 'Coriolis_Density',
        Coriolis_Temp: 'Coriolis_Temp',
        Coriolis_Vol_flow_Rate: 'Coriolis_Vol_flow_Rate',
      };
      const tag = tagMap[key] || key;
      const cfg = alarmMap.value[tag] || (tag === 'Coriolis_Vol_flow_Rate' ? alarmMap.value['Coriolis_Vol_flow_Ra'] : null);
      if (!cfg) return '';
      return alarmClass(props.proc[key], cfg);
    }

    const activeLevel = computed(() => {
      const isAux = props.instrumentSelection?.b_PID_POSIC_SW;
      return parseFloat(isAux ? props.proc.r_nivel_aux : props.proc.r_LIT_001) || 0;
    });
    const levelPct = computed(() => Math.min(100, Math.max(0, activeLevel.value)));
    const wcPct = computed(() => {
      const v = parseFloat(props.proc?.r_WC);
      return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0;
    });
    const waterLevelPct = computed(() => (levelPct.value * wcPct.value) / 100);

    const activeMethodLabel = computed(() => {
      if (props.proc.b_Laminar) return '🌀 LAMINAR';
      if (props.proc.b_Wedge) return '🔷 WEDGE';
      const tm = props.proc.i_Tipo_medidor;
      if (tm === 1) return '🌀 LAMINAR';
      if (tm === 2) return '🔷 WEDGE';
      return '❓ INDETERMINADO';
    });

    const activeMethodBadgeClass = computed(() => {
      if (props.proc.b_Laminar) return 'badge-purple';
      if (props.proc.b_Wedge) return 'badge-teal';
      const tm = props.proc.i_Tipo_medidor;
      if (tm === 1) return 'badge-purple';
      if (tm === 2) return 'badge-teal';
      return 'badge-gray';
    });

    const isErr = (key) => !!(props.commErrors && props.commErrors[key]);
    const tagCls = (key, key2) => [alarmCls(key), (isErr(key) || (key2 && isErr(key2))) ? 'comm-error' : ''];
    const valFmt = (key, d = 2) => isErr(key) ? (0).toFixed(d) : fmt(props.proc[key], d);

    return { fmt, alarmCls, isErr, tagCls, valFmt, imgError, levelPct, wcPct, waterLevelPct, activeMethodLabel, activeMethodBadgeClass, canvasCards, isTagVisible };
  }
};

// ═══════════════════════════════════════════════════════════════
// DATA CRUDA PAGE – Gráfica de tendencia con Chart.js
// ═══════════════════════════════════════════════════════════════
const DataCrudaPage = {
  name: 'DataCrudaPage',
  props: ['proc'],
  template: `
  <div class="p-4 flex flex-col gap-4">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-text-primary tracking-wide">📊 Data Cruda – Tendencias</h1>
        <p class="text-xs text-text-secondary mt-0.5">Histórico y tiempo real de variables de proceso</p>
      </div>
      <div class="flex flex-wrap gap-2 items-center">
        <span class="text-xs text-text-secondary font-semibold">Ventana:</span>
        <div class="flex items-center gap-1 flex-wrap">
          <button v-for="r in timeRanges" :key="r.key"
                  @click="selectRange(r.key)"
                  :class="[
                    'px-2.5 py-1 rounded-md text-xs font-bold border transition-all',
                    selectedRange === r.key
                      ? 'bg-accent-blue text-white border-accent-blue shadow-sm'
                      : 'bg-bg-card text-text-secondary border-border hover:text-text-primary hover:border-accent-blue/50'
                  ]">
            {{ r.label }}
          </button>
        </div>
        <button v-if="proc.b_Prueba_en_Progreso"
                @click="soloPrueba = !soloPrueba; if (selectedRange !== 'live') fetchHistory(true)"
                :class="[
                  'px-2.5 py-1 rounded-md text-[11px] font-bold border transition-all',
                  soloPrueba
                    ? 'bg-accent-green text-white border-accent-green'
                    : 'bg-bg-card text-text-secondary border-border hover:text-text-primary'
                ]"
                title="Filtrar solo los registros de la prueba en progreso">
          {{ soloPrueba ? '✓ Solo Prueba Activa' : 'Solo Prueba Activa' }}
        </button>
        <button v-if="selectedRange !== 'live'"
                @click="fetchHistory(true)"
                :disabled="loadingHistory"
                class="px-2 py-1 text-xs font-bold bg-bg-card text-text-primary border border-border rounded hover:border-accent-blue disabled:opacity-50 transition-all"
                title="Actualizar histórico">
          ↻
        </button>
        <span class="text-[11px] font-mono text-text-secondary min-w-[82px] text-right">
          {{ loadingHistory ? 'Cargando...' : rangeStatusText }}
        </span>
        <button @click="clearHistory"
                class="px-3 py-1 text-xs font-semibold bg-accent-red hover:brightness-110 text-white rounded transition-all">
          🗑 Limpiar
        </button>
        <button @click="paused = !paused"
                :class="['px-3 py-1 text-xs font-semibold text-white rounded transition-all',
                          paused ? 'bg-accent-green hover:brightness-110' : 'bg-yellow-700 hover:brightness-110']">
          {{ paused ? '▶ Reanudar' : '⏸ Pausar' }}
        </button>
      </div>
    </div>

    <!-- SELECCIÓN DE VARIABLES -->
    <div class="flex flex-wrap gap-2">
      <button v-for="v in variables" :key="v.key"
              @click="v.active = !v.active; updateChart()"
              :class="['flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all',
                        v.active ? 'text-white border-transparent' : 'border-border text-text-secondary bg-transparent hover:bg-text-primary/5']"
              :style="v.active ? {background: v.color, boxShadow: '0 0 8px '+v.color+'66'} : {}">
        <span class="w-2 h-2 rounded-full flex-shrink-0" :style="{background: v.active ? '#fff' : v.color}"></span>
        {{ v.label }}
      </button>
    </div>

    <!-- GRÁFICA PRINCIPAL -->
    <div class="bg-bg-card rounded-xl border border-border p-4" style="height: 360px;">
      <canvas ref="chartCanvas" style="width:100%;height:100%;"></canvas>
    </div>

    <!-- VALORES ACTUALES en cards -->
    <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-3">
      <div v-for="v in variables" :key="v.key"
           class="data-card bg-bg-surface rounded-xl border p-3 flex flex-col gap-1 transition-all"
           :style="{borderColor: v.color+'55'}">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold tracking-wider" :style="{color: v.color}">{{ v.label }}</span>
          <span class="w-2 h-2 rounded-full" :style="{background: v.active ? v.color : 'var(--text-secondary)'}"></span>
        </div>
        <div class="font-mono text-2xl font-bold text-text-primary leading-none">
          {{ fmtVal(proc[v.key], v.decimals) }}
        </div>
        <div class="text-xs text-text-secondary">{{ v.unit }}</div>
        <!-- Mini sparkline indicator -->
        <div class="mt-1 h-1 rounded-full bg-border overflow-hidden">
          <div class="h-full rounded-full transition-all duration-500"
               :style="{
                 width: getPercent(v.key, v.min, v.max)+'%',
                 background: v.color
               }"></div>
        </div>
      </div>
    </div>

    <!-- TABLA SNAPSHOT -->
    <div class="bg-bg-card rounded-xl border border-border overflow-hidden">
      <div class="px-4 py-3 border-b border-border flex items-center justify-between">
        <span class="text-sm font-bold text-text-primary">📋 Últimos Valores Registrados</span>
        <span class="text-xs text-text-secondary font-mono">{{ proc.timestamp || '--' }}</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-border">
              <th class="px-4 py-2 text-left text-text-secondary font-semibold">Variable</th>
              <th class="px-4 py-2 text-right text-text-secondary font-semibold">Valor</th>
              <th class="px-4 py-2 text-right text-text-secondary font-semibold">Unidad</th>
              <th class="px-4 py-2 text-right text-text-secondary font-semibold">Mín (ventana)</th>
              <th class="px-4 py-2 text-right text-text-secondary font-semibold">Máx (ventana)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="v in variables" :key="v.key"
                class="border-b border-border hover:bg-text-primary/5 transition-colors">
              <td class="px-4 py-2 font-bold" :style="{color: v.color}">{{ v.label }}</td>
              <td class="px-4 py-2 text-right font-mono text-text-primary font-semibold">{{ fmtVal(proc[v.key], v.decimals) }}</td>
              <td class="px-4 py-2 text-right text-text-secondary">{{ v.unit }}</td>
              <td class="px-4 py-2 text-right font-mono text-blue-400">{{ histStats[v.key] ? fmtVal(histStats[v.key].min, v.decimals) : '—' }}</td>
              <td class="px-4 py-2 text-right font-mono text-orange-400">{{ histStats[v.key] ? fmtVal(histStats[v.key].max, v.decimals) : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>`,

  setup(props) {
    const chartCanvas = ref(null);
    const paused = ref(false);
    const selectedRange = ref('1h');
    const soloPrueba = ref(false);
    const loadingHistory = ref(false);
    const historyError = ref('');
    let chartInstance = null;
    let refreshTimer = null;
    let lastLivePush = 0;

    const timeRanges = [
      { key: 'live', label: 'En vivo', horas: 0,  refreshMs: 0 },
      { key: '1h',   label: '1h',      horas: 1,  refreshMs: 15000 },
      { key: '2h',   label: '2h',      horas: 2,  refreshMs: 15000 },
      { key: '4h',   label: '4h',      horas: 4,  refreshMs: 30000 },
      { key: '8h',   label: '8h',      horas: 8,  refreshMs: 30000 },
      { key: '24h',  label: '24h',     horas: 24, refreshMs: 30000 },
    ];

    const variables = reactive([
      { key: 'r_Q_gas_STD',    label: 'FI-03 (Flujo Gas)',    unit: 'MSCFD', color: '#5ac8d4', active: true,  decimals: 2, min: 0, max: 10 },
      { key: 'r_P_Gas',        label: 'PI-01 (Presión Gas)',  unit: 'PSIG',  color: '#e6a817', active: true,  decimals: 1, min: 0, max: 500 },
      { key: 'r_T_Oil_C',      label: 'TI-01 (Temp. Mezcla)', unit: '°C',    color: '#e67e22', active: true,  decimals: 2, min: 0, max: 100 },
      { key: 'r_LIT_001',      label: 'LIT-01 (Nivel)',       unit: '%',     color: '#27a766', active: true,  decimals: 1, min: 0, max: 100 },
      { key: 'r_T_Gas',        label: 'TI-02 (Temp. Gas)',    unit: '°C',    color: '#c0392b', active: false, decimals: 1, min: 0, max: 100 },
      { key: 'r_GVoidF',       label: 'GVF-01 (Corte Gas)',   unit: '%',     color: '#9b59b6', active: false, decimals: 1, min: 0, max: 100 },
      { key: 'r_v_oil_medida', label: 'VI-01 (Viscosidad)',   unit: 'CP',    color: '#3498db', active: false, decimals: 1, min: 0, max: 200 },
    ]);

    // Historia de cada variable
    const historyLabels = ref([]);
    const historyData = reactive({});
    const histStats = reactive({});

    variables.forEach(v => {
      historyData[v.key] = [];
      histStats[v.key] = null;
    });

    const rangeStatusText = computed(() => {
      if (historyError.value) return historyError.value;
      const rObj = timeRanges.find(r => r.key === selectedRange.value);
      const lbl = rObj ? rObj.label : selectedRange.value;
      return `${lbl} · ${historyLabels.value.length} pts`;
    });

    function fmtVal(val, d = 2) {
      if (val === undefined || val === null) return '—';
      return parseFloat(val).toFixed(d);
    }

    function getPercent(key, min, max) {
      const v = parseFloat(props.proc[key] || 0);
      return Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));
    }

    function recomputeStats() {
      variables.forEach(v => {
        const arr = historyData[v.key] || [];
        let min = null;
        let max = null;
        for (let i = 0; i < arr.length; i++) {
          const val = arr[i];
          if (val === null || val === undefined || !Number.isFinite(Number(val))) continue;
          const n = Number(val);
          if (min === null || n < min) min = n;
          if (max === null || n > max) max = n;
        }
        histStats[v.key] = (min !== null && max !== null) ? { min, max } : null;
      });
    }

    function clearHistory() {
      historyLabels.value = [];
      variables.forEach(v => {
        historyData[v.key] = [];
        histStats[v.key] = null;
      });
      if (chartInstance) {
        chartInstance.data.labels = [];
        chartInstance.data.datasets.forEach(ds => { ds.data = []; });
        chartInstance.update('none');
      }
    }

    function buildDatasets() {
      return variables.map(v => ({
        label: v.label,
        data: [...historyData[v.key]],
        borderColor: v.color,
        backgroundColor: v.color + '22',
        borderWidth: v.active ? 2 : 0,
        pointRadius: 0,
        pointHoverRadius: 4,
        fill: false,
        spanGaps: true,
        tension: 0.25,
        hidden: !v.active,
        yAxisID: 'y',
      }));
    }

    function initChart() {
      if (!chartCanvas.value) return;
      if (chartInstance) { chartInstance.destroy(); chartInstance = null; }

      chartInstance = new Chart(chartCanvas.value, {
        type: 'line',
        data: {
          labels: [],
          datasets: buildDatasets(),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 0 },
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              display: false,
            },
            tooltip: {
              backgroundColor: 'rgba(22,27,34,0.97)',
              borderColor: '#30363d',
              borderWidth: 1,
              titleColor: '#e8eaed',
              bodyColor: '#9aa3af',
              titleFont: { family: 'Inter', size: 11 },
              bodyFont: { family: 'Roboto Mono', size: 11 },
              padding: 10,
            },
          },
          scales: {
            x: {
              grid: { color: 'rgba(148,163,184,0.16)' },
              ticks: { color: '#64748b', font: { family: 'Roboto Mono', size: 10 }, maxTicksLimit: 10 },
              border: { color: 'rgba(148,163,184,0.28)' },
            },
            y: {
              grid: { color: 'rgba(148,163,184,0.16)' },
              ticks: { color: '#64748b', font: { family: 'Roboto Mono', size: 10 } },
              border: { color: 'rgba(148,163,184,0.28)' },
            },
          },
        },
      });
    }

    function updateChart() {
      if (!chartInstance) return;
      chartInstance.data.datasets = buildDatasets();
      chartInstance.data.labels = [...historyLabels.value];
      chartInstance.update('none');
    }

    function clearRefreshTimer() {
      if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
    }

    async function fetchHistory(force = false) {
      const rObj = timeRanges.find(r => r.key === selectedRange.value);
      if (!rObj || rObj.key === 'live') return;
      if (!force && paused.value) return;
      loadingHistory.value = true;
      historyError.value = '';
      try {
        const keys = variables.map(v => v.key).join(',');
        const url = `/api/tendencias?horas=${rObj.horas}&solo_prueba=${soloPrueba.value ? 1 : 0}&vars=${encodeURIComponent(keys)}`;
        const res = await fetch(url);
        const d = await res.json();
        if (!res.ok || !d.ok) {
          historyError.value = 'Error al cargar';
          return;
        }
        historyLabels.value = Array.isArray(d.labels) ? [...d.labels] : [];
        const series = d.series || {};
        variables.forEach(v => {
          historyData[v.key] = Array.isArray(series[v.key]) ? [...series[v.key]] : [];
        });
        recomputeStats();
        updateChart();
      } catch (e) {
        historyError.value = 'Sin conexión';
      } finally {
        loadingHistory.value = false;
      }
    }

    function pushLivePoint() {
      const ts = Date.now();
      if (ts - lastLivePush < 1000) return;
      lastLivePush = ts;
      const now = new Date().toLocaleTimeString('es-VE');
      const MAX_LIVE = 120;

      historyLabels.value.push(now);
      if (historyLabels.value.length > MAX_LIVE) historyLabels.value.shift();

      variables.forEach(v => {
        const val = parseFloat(props.proc[v.key] || 0);
        historyData[v.key].push(val);
        if (historyData[v.key].length > MAX_LIVE) historyData[v.key].shift();
      });

      recomputeStats();
      updateChart();
    }

    function selectRange(rangeKey) {
      selectedRange.value = rangeKey;
      historyError.value = '';
      clearRefreshTimer();
      const rObj = timeRanges.find(r => r.key === rangeKey);
      if (!rObj) return;
      if (rangeKey === 'live') {
        clearHistory();
        lastLivePush = 0;
        pushLivePoint();
      } else {
        fetchHistory(true);
        if (rObj.refreshMs > 0) {
          refreshTimer = setInterval(() => fetchHistory(false), rObj.refreshMs);
        }
      }
    }

    watch(() => props.proc.timestamp, () => {
      if (selectedRange.value === 'live' && !paused.value) {
        pushLivePoint();
      }
    });

    onMounted(() => {
      nextTick(() => {
        initChart();
        selectRange('1h');
      });
    });

    onUnmounted(() => {
      clearRefreshTimer();
      if (chartInstance) chartInstance.destroy();
    });

    return {
      chartCanvas, variables, paused, fmtVal, getPercent, clearHistory,
      histStats, updateChart, timeRanges, selectedRange, selectRange,
      soloPrueba, loadingHistory, rangeStatusText, fetchHistory
    };
  }
};

// ═══════════════════════════════════════════════════════════════
// PID MODAL
// ═══════════════════════════════════════════════════════════════
const PidModal = {
  name: 'PidModal',
  props: ['pid', 'tag', 'controlPidGas'],
  emits: ['close', 'save'],
  template: `
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal">
      <div class="modal-header">
        <h3>{{ tag }} – {{ tag==='PIC-01' ? (controlPidGas ? 'Control de Nivel (PCV-01)' : 'Control de Presión (PCV-01)') : 'Control de Nivel (LCV-01)' }}</h3>
        <button class="modal-close" @click="$emit('close')">✕</button>
      </div>
      <div class="modal-body">
        <table class="form-table">
          <tr>
            <td class="label-cell">PV</td>
            <td class="value-cell">
              <span class="val-display">{{ fmt(pid.PV,3) }}</span>
              <span style="font-size:10px;color:var(--text-secondary);"> {{ tag==='PIC-01' ? (controlPidGas ? '%' : 'PSIG') : '%' }}</span>
            </td>
          </tr>
          <tr>
            <td class="label-cell">CV</td>
            <td class="value-cell">
              <span class="val-display">{{ fmt(pid.CV,2) }}</span>
              <span style="font-size:10px;color:var(--text-secondary);"> %</span>
            </td>
          </tr>
          <tr>
            <td class="label-cell">SP</td>
            <td class="value-cell"><input type="number" v-model.number="form.SP" step="0.1"/></td>
          </tr>
          <tr>
            <td class="label-cell">MANUAL / AUTO</td>
            <td class="value-cell">
              <div class="mode-toggle">
                <button class="mode-opt" :class="form.modo==='Manual'?'active manual':''" @click="form.modo='Manual'">Manual</button>
                <button class="mode-opt" :class="form.modo==='Auto'?'active auto':''"   @click="form.modo='Auto'">Auto</button>
              </div>
            </td>
          </tr>
          <tr v-if="form.modo==='Manual'">
            <td class="label-cell">CV Manual</td>
            <td class="value-cell"><input type="number" v-model.number="form.CV_manual" step="0.5" min="0" max="100"/></td>
          </tr>
          <tr v-if="form.modo==='Manual'">
            <td class="label-cell">SP Manual</td>
            <td class="value-cell"><input type="number" v-model.number="form.SP_manual" step="0.5"/></td>
          </tr>
        </table>
        <div class="pid-section">
          <h4>⚙️ Parámetros PID</h4>
          <div class="pid-grid">
            <div class="pid-field"><label>Kp</label><input type="number" v-model.number="form.Kp" step="0.01" min="0"/></div>
            <div class="pid-field"><label>Ki</label><input type="number" v-model.number="form.Ki" step="0.001" min="0"/></div>
            <div class="pid-field"><label>Kd</label><input type="number" v-model.number="form.Kd" step="0.001" min="0"/></div>
          </div>
        </div>
        <button class="btn-save" @click="save">💾 Guardar</button>
      </div>
    </div>
  </div>`,

  setup(props, { emit }) {
    const fmt = (v, d = 2) => parseFloat(v || 0).toFixed(d);
    const form = reactive({
      SP: props.pid.SP, modo: props.pid.modo,
      CV_manual: props.pid.CV_manual, SP_manual: props.pid.SP,
      Kp: props.pid.Kp, Ki: props.pid.Ki, Kd: props.pid.Kd,
    });
    function save() {
      emit('save', {
        instrumento: props.tag, SP: form.SP, modo: form.modo,
        CV_manual: form.CV_manual, Kp: form.Kp, Ki: form.Ki, Kd: form.Kd
      });
    }
    return { fmt, form, save };
  }
};

// ═══════════════════════════════════════════════════════════════
// RANGOS PAGE
// ═══════════════════════════════════════════════════════════════
const RangosPage = {
  name: 'RangosPage',
  props: ['alarmas', 'proc', 'instrumentSelection'],
  emits: ['saved', 'toast'],
  template: `
  <div class="p-4">
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div class="page-title">Configuración de Instrumentos – Rangos y Alarmas</div>
      <button
        @click="toggleExtraCols"
        class="btn-rt-save"
        :style="hideExtraCols
          ? 'display:inline-flex;align-items:center;gap:7px;background:rgba(59,130,246,0.18);border:1px solid rgba(59,130,246,0.55);color:#60a5fa;padding:6px 14px;font-size:12px;'
          : 'display:inline-flex;align-items:center;gap:7px;background:rgba(148,163,184,0.14);border:1px solid rgba(148,163,184,0.35);color:#cbd5e1;padding:6px 14px;font-size:12px;'"
        :title="hideExtraCols ? 'Mostrar columnas Mínimo, Máximo, DB, RAW H y RAW L' : 'Ocultar columnas Mínimo, Máximo, DB, RAW H y RAW L'">
        <svg v-if="!hideExtraCols" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="width:18px;height:18px;flex-shrink:0;">
          <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
        </svg>
        <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" style="width:18px;height:18px;flex-shrink:0;">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
        </svg>
        <span>{{ hideExtraCols ? 'Mostrar Mín/Máx, DB y RAW' : 'Ocultar Mín/Máx, DB y RAW' }}</span>
      </button>
    </div>
    <div class="rangos-table-wrap">
      <table class="rangos-table">
        <thead>
          <tr>
            <th>Instrumento</th><th>Descripción</th><th>Unidad</th>
            <th class="th-live">Valor Actual</th>
            <th v-if="!hideExtraCols">Mínimo</th><th v-if="!hideExtraCols">Máximo</th>
            <th>SP HH</th><th>SP H</th><th>SP L</th><th>SP LL</th>
            <th v-if="!hideExtraCols">DB</th><th v-if="!hideExtraCols">RAW H</th><th v-if="!hideExtraCols">RAW L</th>
            <th class="th-modo">Modo</th>
            <th class="th-val-man">Valor Manual</th>
            <th>Guardar</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in localRows" :key="row.instrumento"
              :class="[row.modo_manual ? 'row-manual' : '', alarmClass(row)]">
            <td class="td-tag">{{ row.instrumento }}</td>
            <td style="text-align:left;font-size:11px;color:var(--text-secondary)">{{ row.descripcion }}</td>
            <td>{{ row.unidad }}</td>
            <!-- Valor en tiempo real -->
            <td class="td-live">
              <span class="live-dot" :class="liveColor(row)"></span>
              <span class="live-val" :class="liveColor(row)">
                {{ fmtLive(row) }}
              </span>
            </td>
            <td v-if="!hideExtraCols"><input class="rt-input" type="number" v-model.number="row.minimo"  step="0.1"/></td>
            <td v-if="!hideExtraCols"><input class="rt-input" type="number" v-model.number="row.maximo"  step="0.1"/></td>
            <td><input class="rt-input" type="number" v-model.number="row.SP_HH"  step="0.1"/></td>
            <td><input class="rt-input" type="number" v-model.number="row.SP_H"   step="0.1"/></td>
            <td><input class="rt-input" type="number" v-model.number="row.SP_L"   step="0.1"/></td>
            <td><input class="rt-input" type="number" v-model.number="row.SP_LL"  step="0.1"/></td>
            <td v-if="!hideExtraCols"><input class="rt-input" type="number" v-model.number="row.DB"     step="0.1"/></td>
            <td v-if="!hideExtraCols"><input class="rt-input" type="number" v-model.number="row.RAW_H" step="any" :title="row.instrumento === 'NIV-AUX' ? 'DP Máx 100% Nivel Aux (inH₂O)' : ''"/></td>
            <td v-if="!hideExtraCols"><input class="rt-input" type="number" v-model.number="row.RAW_L" step="any" :title="row.instrumento === 'NIV-AUX' ? 'DP Mín 0% Nivel Aux (inH₂O)' : ''"/></td>
            <!-- Modo Auto/Manual -->
            <td class="td-modo">
              <button
                v-if="row.instrumento.includes('Coriolis_Vol_flow_Ra')"
                disabled
                class="btn-modo"
                :class="!instrumentSelection.b_SW_DIL_MEDIDO_CALC ? 'btn-modo-manual' : 'btn-modo-auto'"
                style="cursor: default"
                title="Modo controlado desde Inicio de Prueba">
                {{ !instrumentSelection.b_SW_DIL_MEDIDO_CALC ? '🔴 Manual' : '🟢 Auto' }}
              </button>
              <button
                v-else
                :class="['btn-modo', row.modo_manual ? 'btn-modo-manual' : 'btn-modo-auto']"
                @click="toggleModo(row)"
                :title="row.modo_manual ? 'Clic para volver a Automático' : 'Clic para activar Manual'">
                {{ row.modo_manual ? '🔴 Manual' : '🟢 Auto' }}
              </button>
            </td>
            <!-- Valor Manual -->
            <td class="td-val-man">
              <input
                v-if="row.instrumento.includes('Coriolis_Vol_flow_Ra')"
                class="rt-input rt-input-man"
                type="text"
                disabled
                value="N/A"
                style="opacity:0.3;cursor:not-allowed; text-align: center;"
              />
              <input
                v-else
                class="rt-input rt-input-man"
                type="number" step="0.01"
                :disabled="!row.modo_manual"
                v-model.number="row.valor_manual"
                :placeholder="row.modo_manual ? 'Ingrese valor' : '—'"
                :style="row.modo_manual ? '' : 'opacity:0.3;cursor:not-allowed'"
              />
            </td>
            <td><button class="btn-rt-save" @click="saveRow(row)">Guardar</button></td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal: advertencia al activar Modo Manual -->
    <div v-if="modalManual.show" class="modal-overlay" @click.self="modalManual.show=false">
      <div class="modal-box" style="max-width:420px">
        <div class="modal-title" style="color:#f97316">&#9888;&#65039; Activar Modo Manual</div>
        <div class="modal-body">
          Estás a punto de forzar el instrumento
          <strong style="color:#ffd040">{{ modalManual.instrumento }}</strong> en <strong style="color:#ff6b6b">Modo Manual</strong>.<br><br>
          <span style="font-size:12px;color:var(--text-secondary)">
            Al confirmar y guardar, el sistema fijará el <b>Valor Manual</b> con máxima prioridad sobre cualquier comunicación automática (<b>HART, Modbus RTU o DAQ</b>). Cuando vuelvas a <b>Automático</b>, retomará la lectura en tiempo real de tu instrumento sin conflictos.
          </span>
        </div>
        <div class="modal-actions">
          <button class="btn-modal-cancel" @click="modalManual.show=false">Cancelar</button>
          <button class="btn-modal-confirm" @click="confirmManual">Sí, activar Manual</button>
        </div>
      </div>
    </div>
  </div>`,


  setup(props, { emit }) {
    const { ref, onMounted } = Vue;
    const localRows = ref([]);
    const hideExtraCols = ref(localStorage.getItem('x4_rangos_hide_extra') === '1');

    function toggleExtraCols() {
      hideExtraCols.value = !hideExtraCols.value;
      try {
        localStorage.setItem('x4_rangos_hide_extra', hideExtraCols.value ? '1' : '0');
      } catch (e) {}
    }

    // Mapa instrumento → clave en proc (WebSocket)
    const LIVE_MAP = {
      'FI-03':                  'r_Q_gas_STD',
      'GAS-01':                 'r_GVoidF',
      'LI-01':                  'r_LIT_001',
      'PDI-01':                 'PDI_01',
      'PDI-02':                 'r_PDT_02',
      'PDI-03':                 'PDI_03',
      'PDI-04':                 'r_DP_gas',
      'PI-01':                  'r_P_Gas',
      'PI-02':                  'r_P_Oil',
      'TI-01':                  'r_T_Oil_C',
      'TI-02':                  'r_T_Gas',
      'VI-01':                  'r_v_oil_medida',
      'WC':                     'r_WC',
      'NIV-AUX':                'r_nivel_aux',
      'Coriolis_Density':       'Coriolis_Density',
      'Coriolis_Temp':          'Coriolis_Temp',
      'Coriolis_Vol_flow_Rate': 'r_caudal_dil_BM',
      'Coriolis_Vol_flow_Ra':   'r_caudal_dil_BM',
    };

    // Devuelve el valor live formateado
    function fmtLive(row) {
      const key = LIVE_MAP[row.instrumento] || row.instrumento;
      const v = key ? props.proc?.[key] : undefined;
      if (v === undefined || v === null || isNaN(Number(v))) return '—';
      return parseFloat(v).toFixed(2);
    }

    // Clase de color según si está en alarma o normal
    function liveColor(row) {
      const key = LIVE_MAP[row.instrumento] || row.instrumento;
      const v = key ? parseFloat(props.proc?.[key]) : NaN;
      if (isNaN(v)) return 'live-neutral';
      if (v >= row.SP_HH || v <= row.SP_LL) return 'live-alarm';
      if (v >= row.SP_H  || v <= row.SP_L)  return 'live-warn';
      return 'live-ok';
    }

    // Clase de la fila entera si en alarma
    function alarmClass(row) {
      const c = liveColor(row);
      if (c === 'live-alarm') return 'row-alarm';
      if (c === 'live-warn')  return 'row-warn';
      return '';
    }

    async function cargar() {
      try {
        const r = await fetch('/api/alarmas');
        const data = await r.json();
        localRows.value = data.map(row => ({
          ...row,
          modo_manual:  row.modo_manual  ? 1 : 0,
          valor_manual: row.valor_manual ?? null,
          RAW_H:        row.RAW_H        ?? null,
          RAW_L:        row.RAW_L        ?? null,
        }));
      } catch (e) { /* sin BD */ }
    }

    onMounted(cargar);

    // Modal de confirmación para modo Manual
    const { reactive: _reactive } = Vue;
    const modalManual = _reactive({ show: false, instrumento: '', _row: null });

    function toggleModo(row) {
      if (row.modo_manual) {
        // Volver a Automático: sin confirmación
        row.modo_manual = 0;
        row.valor_manual = null;
      } else {
        // Pasar a Manual: mostrar advertencia
        modalManual._row = row;
        modalManual.instrumento = row.instrumento;
        modalManual.show = true;
      }
    }

    function confirmManual() {
      if (modalManual._row) {
        modalManual._row.modo_manual = 1;
        if (modalManual._row.valor_manual === null || modalManual._row.valor_manual === '' || isNaN(modalManual._row.valor_manual)) {
          const cur = fmtLive(modalManual._row);
          modalManual._row.valor_manual = (cur !== '—' && !isNaN(parseFloat(cur))) ? parseFloat(cur) : 0;
        }
      }
      modalManual.show = false;
    }

    async function saveRow(row) {
      try {
        const payload = {
          ...row,
          minimo: (row.minimo !== '' && row.minimo !== null && !isNaN(row.minimo)) ? Number(row.minimo) : null,
          maximo: (row.maximo !== '' && row.maximo !== null && !isNaN(row.maximo)) ? Number(row.maximo) : null,
          SP_HH: (row.SP_HH !== '' && row.SP_HH !== null && !isNaN(row.SP_HH)) ? Number(row.SP_HH) : null,
          SP_H: (row.SP_H !== '' && row.SP_H !== null && !isNaN(row.SP_H)) ? Number(row.SP_H) : null,
          SP_L: (row.SP_L !== '' && row.SP_L !== null && !isNaN(row.SP_L)) ? Number(row.SP_L) : null,
          SP_LL: (row.SP_LL !== '' && row.SP_LL !== null && !isNaN(row.SP_LL)) ? Number(row.SP_LL) : null,
          DB: (row.DB !== '' && row.DB !== null && !isNaN(row.DB)) ? Number(row.DB) : 2.0,
          RAW_H: (row.RAW_H !== '' && row.RAW_H !== null && !isNaN(row.RAW_H)) ? Number(row.RAW_H) : null,
          RAW_L: (row.RAW_L !== '' && row.RAW_L !== null && !isNaN(row.RAW_L)) ? Number(row.RAW_L) : null,
          modo_manual: row.modo_manual ? 1 : 0,
          valor_manual: (row.modo_manual && row.valor_manual !== '' && row.valor_manual !== null && !isNaN(row.valor_manual)) ? Number(row.valor_manual) : null,
        };
        const r = await fetch(`/api/alarmas/${row.instrumento}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (r.ok) {
          emit('saved');
          const modoLabel = payload.modo_manual ? `Manual (${payload.valor_manual ?? '—'})` : 'Automático';
          emit('toast', `✅ ${row.instrumento} guardado — Modo: ${modoLabel}`);
          await cargar();
        } else {
          emit('toast', '❌ Error al guardar en servidor', 'error');
        }
      } catch (e) { emit('toast', '❌ Error al guardar', 'error'); }
    }

    return { localRows, hideExtraCols, toggleExtraCols, modalManual, toggleModo, confirmManual, saveRow, fmtLive, liveColor, alarmClass };
  }
};
// ═══════════════════════════════════════════════════════════════
// INICIO PRUEBA PAGE
// ═══════════════════════════════════════════════════════════════
const InicioPruebaPage = {
  name: 'InicioPruebaPage',
  props: ['proc', 'instrumentSelection'],
  emits: ['toast'],

  template: `
  <div class="p-6 flex flex-col gap-6 w-full  mx-auto animation-fade-in overflow-y-auto h-full">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-text-primary tracking-wide flex items-center gap-2">
        <span class="text-accent-yellow"><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z" />
</svg>
</span> Inicio de Prueba
      </h1>
      <div v-if="proc.b_Prueba_en_Progreso" class="flex items-center gap-2 px-4 py-1.5 bg-red-500/20 border border-red-500/50 rounded-full animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.3)]">
        <div class="w-2 h-2 rounded-full bg-red-500"></div>
        <span class="text-red-400 text-xs font-black uppercase tracking-widest">Prueba Activa</span>
      </div>
    </div>

    <!-- PANEL SUPERIOR -->
    <div class="grid grid-cols-1 lg:grid-cols-4 gap-6">
      
      <!-- Datos Inicio de Prueba (Ocupa 3 columnas) -->
      <div class="lg:col-span-3 bg-bg-card border border-border rounded-xl overflow-hidden shadow-lg flex flex-col">
        <div class="bg-accent-blue/20 px-5 py-3 border-b border-border flex items-center justify-between">
          <h2 class="text-xs font-bold text-accent-blue uppercase tracking-widest">Datos Inicio de Prueba</h2>
          <div class="text-xs text-text-secondary">
            <span class="font-bold text-text-primary">Duración:</span> {{ proc.i_duracion_prueba_horas ?? 0 }} Horas
          </div>
        </div>
        
        <div class="p-5 grid grid-cols-1 sm:grid-cols-3 gap-6 flex-1 items-center">
          
          <div class="flex flex-col gap-1">
            <span class="text-[10px] font-bold text-text-secondary uppercase tracking-wider"> Código de Reporte</span>
            <span class="text-lg font-mono text-text-primary font-medium bg-bg-primary px-3 py-1.5 rounded border border-border w-fit">
              {{ proc.as_Codigo_pozo_16 || '—' }}
            </span>
          </div>

          <div class="flex flex-col gap-1">
            <span class="text-[10px] font-bold text-text-secondary uppercase tracking-wider">Fecha de Inicio</span>
            <span class="text-base font-mono text-accent-yellow">
              {{ String(proc.ad_TIEMPO_inicio_prueba?.[2] ?? 0).padStart(2, '0') }} /
              {{ String(proc.ad_TIEMPO_inicio_prueba?.[1] ?? 0).padStart(2, '0') }} /
              {{ proc.ad_TIEMPO_inicio_prueba?.[0] ?? '0000' }}
            </span>
            <div class="text-[10px] font-bold text-text-secondary mt-1">
              Hora: <span class="text-text-primary font-mono">{{ String(proc.ad_TIEMPO_inicio_prueba?.[3] ?? 0).padStart(2, '0') }}:{{ String(proc.ad_TIEMPO_inicio_prueba?.[4] ?? 0).padStart(2, '0') }}:{{ String(proc.ad_TIEMPO_inicio_prueba?.[5] ?? 0).padStart(2, '0') }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-1">
            <span class="text-[10px] font-bold text-text-secondary uppercase tracking-wider"> Num. Reporte</span>
            <span class="text-base text-text-primary mb-1">{{ proc.as_Codigo_pozo_19 || '—' }}</span>
            
            <span class="text-[10px] font-bold text-text-secondary uppercase tracking-wider mt-2">Tiempo Transc.</span>
            <span class="text-base font-mono text-accent-green">
              {{ String(proc.ar_TIEMPO_prueba_TOTAL?.[3] ?? 0).padStart(2, '0') }}:{{ String(proc.ar_TIEMPO_prueba_TOTAL?.[5] ?? 0).padStart(2, '0') }}:{{ String(proc.ar_TIEMPO_prueba_TOTAL?.[6] ?? 0).padStart(2, '0') }}
            </span>
          </div>

        </div>
      </div>

      <!-- Controles (Ocupa 1 columna) -->
      <div class="bg-bg-card border border-border rounded-xl shadow-lg p-5 flex flex-col gap-4 justify-center">
        <button @click="showCargar = true" class="w-full px-4 py-3 bg-accent-orange hover:bg-orange-500 text-text-primary text-xs font-bold uppercase rounded-lg transition-all shadow-lg flex items-center justify-center gap-2">
          <span>📝</span> Cargar Datos
        </button>
        
        <button v-if="!proc.b_Prueba_en_Progreso" @click="iniciarPrueba" class="w-full px-4 py-3 bg-accent-yellow text-black hover:bg-yellow-400 text-xs font-black uppercase rounded-lg transition-all shadow-lg flex items-center justify-center gap-2">
          <span>▶</span> Iniciar Prueba
        </button>
        
        <button v-if="proc.b_Prueba_en_Progreso" @click="pararPrueba" class="w-full px-4 py-3 bg-accent-red hover:bg-red-500 text-text-primary text-xs font-bold uppercase rounded-lg transition-all shadow-lg flex items-center justify-center gap-2">
          <span>⏹</span> Detener
        </button>
        
        <button v-if="proc.b_Prueba_en_Progreso" @click="abortarPrueba" class="w-full px-4 py-3 bg-transparent border border-red-500 text-red-500 hover:bg-red-500/10 text-xs font-bold uppercase rounded-lg transition-all flex items-center justify-center gap-2">
          <span>✕</span> Abortar
        </button>
      </div>

    </div>

    <!-- PANEL INFERIOR: Datos Generales -->
    <div class="bg-bg-card border border-border rounded-xl shadow-lg overflow-hidden flex-1">
      <div class="bg-bg-surface px-5 py-3 border-b border-border flex items-center gap-3">
        <span class="text-accent-steel text-lg">📋</span>
        <h2 class="text-xs font-bold text-text-primary uppercase tracking-widest">Datos Generales de la Prueba</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-bg-primary/50 text-[10px] text-text-secondary uppercase tracking-wider border-b border-border">
              <th class="py-3 px-5 font-semibold">Parámetro</th>
              <th class="py-3 px-5 font-semibold">Valores Registrados</th>
            </tr>
          </thead>
          <tbody class="text-xs text-text-primary divide-y divide-border/50">
            <tr class="hover:bg-bg-primary/30 transition-colors">
              <td class="py-2.5 px-5 font-medium text-text-secondary"> Lugar de la Prueba</td>
              <td class="py-2.5 px-5 text-text-primary">{{ proc.as_Codigo_pozo_17 || '—' }}</td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors">
              <td class="py-2.5 px-5 font-medium text-text-secondary"> Código del Pozo</td>
              <td class="py-2.5 px-5 text-accent-yellow font-bold">{{ proc.as_Codigo_pozo_03 || '—' }}</td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors">
              <td class="py-2.5 px-5 font-medium text-text-secondary"> Método de Producción</td>
              <td class="py-2.5 px-5 text-text-primary">{{ proc.as_Codigo_pozo_06 || '—' }}</td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors">
              <td class="py-2.5 px-5 font-medium text-text-secondary"> RPM Bomba / Diámetro Disco</td>
              <td class="py-2.5 px-5 text-text-primary font-mono">{{ proc.as_Codigo_pozo_08 || '—' }}</td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors">
              <td class="py-2.5 px-5 font-medium text-text-secondary"> Inyección Diluente</td>
              <td class="py-2.5 px-5 text-text-primary font-mono">{{ proc.as_Codigo_pozo_18 || '—' }}</td>
            </tr>
            
            <tr class="hover:bg-bg-primary/30 transition-colors bg-bg-surface/30">
              <td class="py-2.5 px-5 pl-10 font-medium text-text-secondary relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary">↳</span> Temperatura de Yacimiento
              </td>
              <td class="py-2.5 px-5 text-accent-steel font-mono">{{ (proc.r_T_Yac_C ?? 0).toFixed(3) }} <span class="text-text-secondary text-[10px]">°C</span></td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors bg-bg-surface/30">
              <td class="py-2.5 px-5 pl-10 font-medium text-text-secondary relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary">↳</span> API de Formación
              </td>
              <td class="py-2.5 px-5 text-accent-steel font-mono">{{ (proc.r_API_formacion_BM ?? 0).toFixed(3) }} <span class="text-text-secondary text-[10px]">@60°F y 1Atm</span></td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors bg-bg-surface/30">
              <td class="py-2.5 px-5 pl-10 font-medium text-text-secondary relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary">↳</span> API de la Mezcla
              </td>
              <td class="py-2.5 px-5 text-accent-steel font-mono">{{ (proc.r_API_2 ?? 0).toFixed(3) }} <span class="text-text-secondary text-[10px]">@60°F y 1Atm</span></td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors bg-bg-surface/30">
              <td class="py-2.5 px-5 pl-10 font-medium text-text-secondary relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary">↳</span> API de Diluente
              </td>
              <td class="py-2.5 px-5 text-accent-steel font-mono">{{ (proc.r_API_1 ?? 0).toFixed(3) }} <span class="text-text-secondary text-[10px]">@60°F y 1Atm</span></td>
            </tr>
            <tr class="hover:bg-bg-primary/30 transition-colors bg-bg-surface/30">
              <td class="py-2.5 px-5 pl-10 font-medium text-text-secondary relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary">↳</span> Caudal de Diluente
              </td>
              <td class="py-2.5 px-5 text-accent-steel font-mono">{{ (proc.r_caudal_dil_BM ?? 0).toFixed(3) }} <span class="text-text-secondary text-[10px]">BBD</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- MODAL CARGAR DATOS -->
    <div v-if="showCargar" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animation-fade-in" @click.self="showCargar = false">
      <div class="bg-bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        <div class="bg-bg-surface px-6 py-4 border-b border-border flex items-center justify-between">
          <h3 class="text-sm font-bold text-text-primary tracking-wide flex items-center gap-2">
            <span class="text-accent-blue">📝</span> Cargar Datos de Inicio de Prueba
          </h3>
          <button @click="showCargar = false" class="text-text-secondary hover:text-text-primary transition-colors p-1">
            ✕
          </button>
        </div>
        
        <div class="p-6 overflow-y-auto flex-1 custom-scrollbar grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
          
          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">(16c) Lugar de la Prueba</label>
            <input v-model="form.lugar" type="text" maxlength="16" class="w-full bg-bg-primary border border-border rounded-lg px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-blue transition-colors" />
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">(6c) Número de Pozo</label>
            <input v-model="form.pozo" type="text" maxlength="6" class="w-full bg-bg-primary border border-border rounded-lg px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-blue transition-colors" />
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">(6c) Método de Producción</label>
            <div class="flex items-center gap-2">
              <select v-model.number="form.comboMetodo" @change="onComboMetodoChange" class="flex-1 bg-bg-primary border border-border rounded-lg px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-blue transition-colors appearance-none">
                <option v-for="(op, idx) in metodosProduccion" :key="idx" :value="idx">{{ op }}</option>
              </select>
              <span class="text-xs text-text-secondary whitespace-nowrap bg-bg-surface px-2 py-1.5 rounded border border-border">Actual: {{ proc.as_Codigo_pozo_06 || '—' }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">(4c) RPM / Diámetro Disco</label>
            <input v-model="form.rpm" type="text" maxlength="4" class="w-full bg-bg-primary border border-border rounded-lg px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-blue transition-colors" />
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">(4c) Inyección de Diluente</label>
            <div class="flex items-center gap-2">
              <select v-model.number="form.comboInyeccion" @change="onComboInyeccionChange" class="flex-1 bg-bg-primary border border-border rounded-lg px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-blue transition-colors appearance-none">
                <option v-for="(op, idx) in inyeccionOpciones" :key="idx" :value="idx">{{ op }}</option>
              </select>
              <span class="text-xs text-text-secondary whitespace-nowrap bg-bg-surface px-2 py-1.5 rounded border border-border">Actual: {{ proc.as_Codigo_pozo_18 || '—' }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Duración Prueba (Horas)</label>
            <input v-model.number="form.duracionHoras" type="number" step="1" min="0" class="w-full bg-bg-primary border border-border rounded-lg px-3 py-2 text-accent-yellow font-mono text-sm outline-none focus:border-accent-yellow transition-colors" />
          </div>

          <div class="col-span-full border-t border-border/50 my-2"></div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Temperatura de Yacimiento</label>
            <div class="relative">
              <input v-model.number="form.tempYac" type="number" step="0.001" class="w-full bg-bg-primary border border-border rounded-lg pl-3 pr-10 py-2 text-text-primary text-sm outline-none focus:border-accent-steel transition-colors" />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-secondary">°C</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">API de Formación</label>
            <div class="relative">
              <input v-model.number="form.apiFormacion" type="number" step="0.001" class="w-full bg-bg-primary border border-border rounded-lg pl-3 pr-24 py-2 text-text-primary text-sm outline-none focus:border-accent-steel transition-colors" />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-text-secondary">@60°F, 1Atm</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">API de Mezcla</label>
            <div class="relative">
              <input v-model.number="form.apiMezcla" type="number" step="0.001" class="w-full bg-bg-primary border border-border rounded-lg pl-3 pr-24 py-2 text-text-primary text-sm outline-none focus:border-accent-steel transition-colors" />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-text-secondary">@60°F, 1Atm</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">API de Diluente</label>
            <div class="relative">
              <input v-model.number="form.apiDiluente" type="number" step="0.001" class="w-full bg-bg-primary border border-border rounded-lg pl-3 pr-24 py-2 text-text-primary text-sm outline-none focus:border-accent-steel transition-colors" />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-text-secondary">@60°F, 1Atm</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between">
              <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Caudal de Diluente</label>
              <span v-if="form.comboInyeccion === 1 && instrumentSelection.b_SW_DIL_MEDIDO_CALC" class="text-[10px] text-accent-teal font-mono">Modo Instrumento (FIT-05)</span>
              <span v-else-if="form.comboInyeccion === 0" class="text-[10px] text-text-secondary font-mono">Sin inyección</span>
            </div>
            <div class="relative">
              <input v-model.number="form.caudalDiluente" :disabled="form.comboInyeccion === 0 || instrumentSelection.b_SW_DIL_MEDIDO_CALC" type="number" step="0.001" :class="{'opacity-50 cursor-not-allowed bg-bg-surface': form.comboInyeccion === 0 || instrumentSelection.b_SW_DIL_MEDIDO_CALC}" class="w-full bg-bg-primary border border-border rounded-lg pl-3 pr-12 py-2 text-text-primary text-sm outline-none focus:border-accent-steel transition-colors" />
              <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-text-secondary">BBL/D</span>
            </div>
            
            <!-- Nuevo selector de Flujo de Diluente -->
            <div v-if="form.comboInyeccion === 1" class="flex gap-2 mt-2">
              <button type="button" @click.prevent="setDiluente('MANUAL')" 
                      class="flex-1 py-1.5 text-[11px] font-bold rounded transition-colors border"
                      :class="!instrumentSelection.b_SW_DIL_MEDIDO_CALC ? 'bg-accent-purple border-accent-purple text-white shadow' : 'bg-bg-surface border-border text-text-secondary hover:text-text-primary'">
                MANUAL
              </button>
              <button type="button" @click.prevent="setDiluente('INSTRUM')" 
                      class="flex-1 py-1.5 text-[11px] font-bold rounded transition-colors border"
                      :class="instrumentSelection.b_SW_DIL_MEDIDO_CALC ? 'bg-accent-teal border-accent-teal text-white shadow' : 'bg-bg-surface border-border text-text-secondary hover:text-text-primary'">
                INSTRUMENTO
              </button>
            </div>
          </div>

        </div>

        <div class="bg-bg-surface px-6 py-4 border-t border-border flex items-center justify-end gap-3">
          <button @click="showCargar = false" class="px-5 py-2.5 text-xs font-bold text-text-secondary hover:text-text-primary bg-transparent hover:bg-text-primary/5 border border-border rounded-lg transition-all">
            Cancelar
          </button>
          <button @click="guardarDatos" class="px-6 py-2.5 text-xs font-bold text-white bg-accent-blue hover:brightness-110 border border-accent-blue/50 rounded-lg shadow-lg flex items-center gap-2 transition-all">
            <span>💾</span> Guardar en PLC
          </button>
        </div>
      </div>
    </div>
  </div>
  `,

  setup(props, { emit }) {
    const showCargar = ref(false);

    // Opciones de combo boxes
    const metodosProduccion = ['BM', 'BES', 'GAS LIFT', 'SURGENTE', 'BCP', 'OTRO'];
    const inyeccionOpciones = ['NO', 'SI'];

    // Formulario de datos a cargar en el PLC
    const form = reactive({
      lugar:         '',
      pozo:          '',
      rpm:           '',
      comboMetodo:   0,
      comboInyeccion:0,
      tempYac:       0.0,
      apiFormacion:  0.0,
      apiMezcla:     0.0,
      apiDiluente:   0.0,
      caudalDiluente:0.0,
      duracionHoras: 0,
      fechaDD:       0,
      fechaMM:       0,
      fechaAAAA:     0,
      horaHH:        0,
      horaMM:        0,
    });

    // Al abrir el modal, pre-carga con los valores actuales del PLC
    watch(() => showCargar.value, (val) => {
      if (val && props.proc) {
        const p = props.proc;
        form.lugar          = p.as_Codigo_pozo_17 || '';
        form.pozo           = p.as_Codigo_pozo_03 || '';
        form.rpm            = p.as_Codigo_pozo_08 || '';
        form.comboMetodo    = p.i_posicion_combo_box_1 ?? 0;
        form.comboInyeccion = p.i_posicion_combo_box_2 ?? 0;
        form.tempYac        = p.r_T_Yac_C         ?? 0.0;
        form.apiFormacion   = p.r_API_formacion_BM ?? 0.0;
        form.apiMezcla      = p.r_API_2            ?? 0.0;
        form.apiDiluente    = p.r_API_1            ?? 0.0;
        form.caudalDiluente = form.comboInyeccion === 0 ? 0.0 : (p.r_caudal_dil_BM ?? 0.0);
        form.duracionHoras  = p.i_duracion_prueba_horas ?? 0;
        const ih = p.ad_IHM_HORA_inicio || [];
        form.fechaAAAA = ih[0] ?? 0;
        form.fechaMM   = ih[1] ?? 0;
        form.fechaDD   = ih[2] ?? 0;
        form.horaHH    = ih[3] ?? 0;
        form.horaMM    = ih[4] ?? 0;
      }
    });

    function onComboMetodoChange() {
      form.metodo = metodosProduccion[form.comboMetodo] || '';
    }
    function onComboInyeccionChange() {
      form.inyeccion = inyeccionOpciones[form.comboInyeccion] || '';
      if (form.comboInyeccion === 0) {
        form.caudalDiluente = 0.0;
      }
    }

    async function setDiluente(tipo) {
      const isAuto = (tipo !== 'MANUAL');
      try {
        await fetch('/api/instrument_selection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ b_SW_DIL_MEDIDO_CALC: isAuto })
        });
      } catch (e) {
        emit('toast', 'Error de conexión', 'error');
      }
    }

    async function guardarDatos() {
      try {
        const payload = {
          lugar:          form.lugar,
          pozo:           form.pozo,
          rpm:            form.rpm,
          metodo:         metodosProduccion[form.comboMetodo] || '',
          inyeccion:      inyeccionOpciones[form.comboInyeccion] || '',
          comboMetodo:    form.comboMetodo,
          comboInyeccion: form.comboInyeccion,
          tempYac:        form.tempYac,
          apiFormacion:   form.apiFormacion,
          apiMezcla:      form.apiMezcla,
          apiDiluente:    form.apiDiluente,
          caudalDiluente: form.caudalDiluente,
          duracionHoras:  form.duracionHoras,
          fechaDD:        form.fechaDD,
          fechaMM:        form.fechaMM,
          fechaAAAA:      form.fechaAAAA,
          horaHH:         form.horaHH,
          horaMM:         form.horaMM,
        };
        const r = await fetch('/api/plc/prueba/cargar_datos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (r.ok) {
          emit('toast', '✅ Datos cargados en PLC', 'success');
          showCargar.value = false;
        } else {
          emit('toast', '❌ Error al guardar datos', 'error');
        }
      } catch (e) {
        emit('toast', '❌ Error de conexión', 'error');
      }
    }

    async function iniciarPrueba() {
      try {
        const r = await fetch('/api/plc/prueba/iniciar', { method: 'POST',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
        if (r.ok) emit('toast', '▶ Prueba iniciada', 'success');
        else emit('toast', '❌ Error al iniciar', 'error');
      } catch (e) { emit('toast', '❌ Error de conexión', 'error'); }
    }

    async function pararPrueba() {
      try {
        const r = await fetch('/api/plc/prueba/parar', { method: 'POST' });
        if (r.ok) emit('toast', '⏹ Prueba detenida', 'success');
        else emit('toast', '❌ Error al detener', 'error');
      } catch (e) { emit('toast', '❌ Error de conexión', 'error'); }
    }

    async function abortarPrueba() {
      try {
        const r = await fetch('/api/plc/prueba/abortar', { method: 'POST' });
        if (r.ok) emit('toast', '✕ Prueba abortada', 'success');
        else emit('toast', '❌ Error al abortar', 'error');
      } catch (e) { emit('toast', '❌ Error de conexión', 'error'); }
    }

    async function vaciarDatos() {
      if(!confirm("¿Está seguro de vaciar todos los datos de la prueba? Esto limpiará la base de datos y la memoria.")) return;
      try {
        const r = await fetch('/api/plc/prueba/vaciar', { method: 'POST' });
        if(r.ok) emit('toast', 'Datos vaciados correctamente', 'success');
        else emit('toast', '❌ Error al vaciar', 'error');
      } catch (e) { emit('toast', '❌ Error de conexión', 'error'); }
    }

    return {
      showCargar, form,
      metodosProduccion, inyeccionOpciones,
      onComboMetodoChange, onComboInyeccionChange, setDiluente,
      guardarDatos, iniciarPrueba, pararPrueba, abortarPrueba, vaciarDatos,
    };
  }
};


// ═══════════════════════════════════════════════════════════════
// HISTÓRICO DE ALARMAS PAGE
// ═══════════════════════════════════════════════════════════════
const HistoricoAlarmasPage = {
  name: 'HistoricoAlarmasPage',
  template: `
  <div class="px-4 py-6 flex flex-col w-full max-w-7xl mx-auto gap-5">

    <!-- NUEVA ALARMA – banner flash -->
    <transition name="inst-fade">
      <div v-if="nuevosPendientes > 0"
           class="flex items-center gap-3 px-4 py-2.5 bg-red-600/30 border border-red-500 rounded-lg animate-pulse">
        <span class="text-red-400 text-lg">🚨</span>
        <span class="text-red-300 text-sm font-bold">
          {{ nuevosPendientes }} nueva{{ nuevosPendientes > 1 ? 's' : '' }} alarma{{ nuevosPendientes > 1 ? 's' : '' }} registrada{{ nuevosPendientes > 1 ? 's' : '' }}
        </span>
      </div>
    </transition>

    <!-- HEADER -->
    <div class="flex items-center justify-between flex-wrap gap-3">
      <div>
        <div class="flex items-center gap-3">
          <h1 class="text-xl font-bold text-text-primary tracking-wide">Histórico de Alarmas</h1>
          <!-- Badge EN VIVO -->
          
        </div>
        <p class="text-xs text-text-secondary mt-0.5">
          Registro automático de transiciones de alarma
          <span v-if="ultimaActualizacion" class="ml-2 text-green-400">
            · Última: {{ ultimaActualizacion }}
          </span>
        </p>
      </div>
      <div class="flex gap-2 flex-wrap">
        <button @click="cargar" :disabled="cargando"
                class="px-4 py-2 bg-accent-blue hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold rounded transition-all flex items-center gap-1.5">
          <span>🔄</span> {{ cargando ? 'Cargando...' : 'Actualizar' }}
        </button>
        <button @click="exportarExcel"
                class="px-4 py-2 bg-accent-green hover:brightness-110 text-white text-xs font-bold rounded transition-all flex items-center gap-1.5">
          <span>📥</span> Descargar Excel
        </button>
        <button @click="borrarHistorico"
                class="px-4 py-2 bg-red-600 hover:brightness-110 text-white text-xs font-bold rounded transition-all flex items-center gap-1.5">
          <span>🗑️</span> Limpiar Alarmas
        </button>
      </div>
    </div>

    <!-- FILTROS -->
    <div class="bg-bg-card border border-border rounded-xl p-5 flex flex-col gap-4">
      <div class="text-xs font-bold text-text-secondary uppercase tracking-wider mb-1">Filtros de Búsqueda</div>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
        <!-- Fecha inicio -->
        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Desde</label>
          <input type="datetime-local" v-model="filtro.inicio"
                 class="bg-bg-primary border border-border rounded-md px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow transition-all" />
        </div>
        <!-- Fecha fin -->
        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Hasta</label>
          <input type="datetime-local" v-model="filtro.fin"
                 class="bg-bg-primary border border-border rounded-md px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow transition-all" />
        </div>
        <!-- Instrumento -->
        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Instrumento</label>
          <select v-model="filtro.instrumento"
                  class="bg-bg-primary border border-border rounded-md px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow transition-all">
            <option value="">Todos</option>
            <option v-for="i in instrumentos" :key="i" :value="i">{{ i }}</option>
          </select>
        </div>
        <!-- Nivel -->
        <div class="flex flex-col gap-1">
          <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider">Nivel de Alarma</label>
          <select v-model="filtro.nivel"
                  class="bg-bg-primary border border-border rounded-md px-3 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow transition-all">
            <option value="">Todos</option>
            <option value="HH">🔴 HH (Alto-Alto)</option>
            <option value="H">🟠 H (Alto)</option>
            <option value="L">🟡 L (Bajo)</option>
            <option value="LL">🟣 LL (Bajo-Bajo)</option>
            <option value="OK">✅ OK (Retorno Normal)</option>
          </select>
        </div>
      </div>
      <!-- Atajos de fecha -->
      <div class="flex flex-wrap gap-2 items-center mt-1">
        <span class="text-[10px] text-text-secondary font-bold uppercase tracking-wider mr-1">Período rápido:</span>
        <button v-for="p in periodos" :key="p.label" @click="setPeriodo(p.horas)"
                class="px-3 py-1 bg-bg-primary border border-border hover:border-accent-yellow text-text-secondary hover:text-text-primary text-xs rounded transition-all">
          {{ p.label }}
        </button>
      </div>
    </div>

    <!-- RESUMEN DE CONTEOS -->
    <div class="grid grid-cols-2 md:grid-cols-5 gap-3" v-if="rows.length > 0">
      <div v-for="n in [{nivel:'HH',label:'Alto-Alto',color:'#ef4444'},{nivel:'H',label:'Alto',color:'#f97316'},
                        {nivel:'L',label:'Bajo',color:'#eab308'},{nivel:'LL',label:'Bajo-Bajo',color:'#a855f7'},
                        {nivel:'OK',label:'Retorno',color:'#22c55e'}]"
           :key="n.nivel"
           class="bg-bg-card border border-border rounded-lg p-3 text-center">
        <div class="text-2xl font-black" :style="{color: n.color}">{{ conteoNivel(n.nivel) }}</div>
        <div class="text-[10px] text-text-secondary uppercase tracking-wider mt-1">{{ n.label }}</div>
      </div>
    </div>

    <!-- TABLA -->
    <div class="bg-bg-card border border-border rounded-xl overflow-hidden">
      <div v-if="cargando" class="py-16 text-center text-text-secondary text-sm">
        ⏳ Cargando registros...
      </div>
      <div v-else-if="rows.length === 0" class="py-16 text-center text-text-secondary text-sm flex flex-col items-center gap-2">
        <span class="text-4xl">🔕</span>
        <div>No hay registros de alarmas en el período seleccionado.</div>
        <div class="text-xs text-text-secondary">Las alarmas se registran automáticamente cada 10 segundos al detectar transiciones en los set-points.</div>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-xs text-left border-collapse">
          <thead>
            <tr class="bg-bg-primary text-text-secondary border-b border-border uppercase tracking-wider text-[10px] font-bold">
              <th class="p-3 w-8">#</th>
              <th class="p-3">Fecha / Hora</th>
              <th class="p-3">Instrumento</th>
              <th class="p-3">Descripción</th>
              <th class="p-3 text-center">Unidad</th>
              <th class="p-3 text-right">Valor</th>
              <th class="p-3 text-center">Nivel</th>
              <th class="p-3 text-right">SP Activo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, idx) in rowsPaginados" :key="r.id"
                :class="['border-b border-border transition-all hover:brightness-110', rowBg(r.nivel)]">
              <td class="p-3 text-text-secondary font-mono">{{ (pagina - 1) * porPagina + idx + 1 }}</td>
              <td class="p-3 font-mono text-text-secondary whitespace-nowrap">{{ r.timestamp }}</td>
              <td class="p-3 font-bold text-text-primary">{{ r.instrumento }}</td>
              <td class="p-3 text-text-secondary" style="font-size:11px">{{ r.descripcion }}</td>
              <td class="p-3 text-center text-text-secondary">{{ r.unidad }}</td>
              <td class="p-3 text-right font-mono font-bold" :class="rowTxt(r.nivel)">{{ fmtVal(r.valor) }}</td>
              <td class="p-3 text-center">
                <span class="px-2 py-0.5 rounded text-[10px] font-black uppercase" :class="badgeClass(r.nivel)">
                  {{ r.nivel === 'OK' ? '✅ Normal' : r.nivel }}
                </span>
              </td>
              <td class="p-3 text-right text-text-secondary font-mono">{{ r.sp_activo !== null && r.sp_activo !== '' ? fmtVal(r.sp_activo) : '—' }}</td>
            </tr>
          </tbody>
        </table>

        <!-- Paginación -->
        <div class="flex items-center justify-between px-4 py-3 border-t border-border bg-bg-primary">
          <div class="text-xs text-text-secondary">
            Mostrando {{ (pagina-1)*porPagina+1 }}–{{ Math.min(pagina*porPagina, rows.length) }} de {{ rows.length }} registros
          </div>
          <div class="flex gap-1">
            <button @click="pagina = Math.max(1, pagina-1)" :disabled="pagina===1"
                    class="px-3 py-1 bg-bg-card border border-border disabled:opacity-40 text-text-primary text-xs rounded hover:bg-bg-primary transition-all">◀</button>
            <span class="px-3 py-1 text-xs text-text-secondary">{{ pagina }} / {{ totalPaginas }}</span>
            <button @click="pagina = Math.min(totalPaginas, pagina+1)" :disabled="pagina===totalPaginas"
                    class="px-3 py-1 bg-bg-card border border-border disabled:opacity-40 text-text-primary text-xs rounded hover:bg-bg-primary transition-all">▶</button>
          </div>
        </div>
      </div>
    </div>
  </div>`,

  setup() {
    const { ref, reactive, computed, onMounted } = Vue;

    const rows     = ref([]);
    const cargando = ref(false);
    const pagina   = ref(1);
    const porPagina = 8;   // Máximo 8 filas visibles por página

    // Calcular inicio predeterminado: últimas 24 h
    const ahora = new Date();
    const hace24 = new Date(ahora.getTime() - 24 * 3600 * 1000);
    const toLocal = d => {
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    const filtro = reactive({
      inicio:      toLocal(hace24),
      fin:         toLocal(ahora),
      instrumento: '',
      nivel:       '',
    });

    const periodos = [
      { label: 'Última hora', horas: 1 },
      { label: '6 horas',     horas: 6 },
      { label: '24 horas',    horas: 24 },
      { label: '7 días',      horas: 168 },
      { label: '30 días',     horas: 720 },
    ];

    function setPeriodo(horas) {
      const fin = new Date();
      filtro.fin   = toLocal(fin);
      filtro.inicio = toLocal(new Date(fin.getTime() - horas * 3600 * 1000));
      cargar();
    }

    const instrumentos = [
      'FI-03','GAS-01','LI-01','NIV-AUX',
      'PDI-01','PDI-02','PDI-03','PDI-04',
      'PI-01','PI-02','TI-01','TI-02','VI-01','WC'
    ];

    async function cargar() {
      cargando.value = true;
      pagina.value   = 1;
      try {
        const p = new URLSearchParams();
        if (filtro.inicio) p.append('inicio', filtro.inicio.replace('T', ' ') + ':00');
        if (filtro.fin)    p.append('fin',    filtro.fin.replace('T', ' ')    + ':59');
        if (filtro.instrumento) p.append('instrumento', filtro.instrumento);
        if (filtro.nivel)       p.append('nivel', filtro.nivel);
        const r = await fetch(`/api/historico_alarmas?${p}`);
        rows.value = await r.json();
      } catch(e) { rows.value = []; }
      finally     { cargando.value = false; }
    }

    function exportarExcel() {
      const p = new URLSearchParams();
      if (filtro.inicio) p.append('inicio', filtro.inicio.replace('T', ' ') + ':00');
      if (filtro.fin)    p.append('fin',    filtro.fin.replace('T', ' ')    + ':59');
      if (filtro.instrumento) p.append('instrumento', filtro.instrumento);
      if (filtro.nivel)       p.append('nivel', filtro.nivel);
      window.open(`/api/historico_alarmas/excel?${p}`, '_blank');
    }

    async function borrarHistorico() {
      if (!confirm('¿Está seguro de que desea borrar TODO el histórico de alarmas? Esta acción no se puede deshacer.')) return;
      try {
        const r = await fetch('/api/historico_alarmas', { method: 'DELETE' });
        if (r.ok) {
          cargar();
        } else {
          alert('Error al borrar el histórico.');
        }
      } catch (e) {
        alert('Error de conexión.');
      }
    }

    const totalPaginas = computed(() => Math.max(1, Math.ceil(rows.value.length / porPagina)));
    const rowsPaginados = computed(() => {
      const s = (pagina.value - 1) * porPagina;
      return rows.value.slice(s, s + porPagina);
    });

    function conteoNivel(niv) {
      return rows.value.filter(r => r.nivel === niv).length;
    }
    function fmtVal(v) {
      const n = parseFloat(v);
      return isNaN(n) ? '—' : n.toFixed(3);
    }
    function rowBg(nivel) {
      return {
        'bg-red-900/20':    nivel === 'HH',
        'bg-orange-900/15': nivel === 'H',
        'bg-yellow-900/10': nivel === 'L',
        'bg-purple-900/15': nivel === 'LL',
        'bg-green-900/10':  nivel === 'OK',
      };
    }
    function rowTxt(nivel) {
      return {
        'text-red-400':    nivel === 'HH',
        'text-orange-400': nivel === 'H',
        'text-yellow-400': nivel === 'L',
        'text-purple-400': nivel === 'LL',
        'text-green-400':  nivel === 'OK',
        'text-text-primary':      !nivel,
      };
    }
    function badgeClass(nivel) {
      return {
        'bg-red-600 text-white':    nivel === 'HH',
        'bg-orange-500 text-text-primary': nivel === 'H',
        'bg-yellow-400 text-gray-900': nivel === 'L',
        'bg-purple-600 text-text-primary': nivel === 'LL',
        'bg-green-700 text-white':  nivel === 'OK',
        'bg-gray-600 text-text-primary':   !nivel,
      };
    }

    const ultimaActualizacion = ref('');
    const nuevosPendientes    = ref(0);
    let _socketListener = null;
    let _pollInterval = null;

    function _conectarSocket() {
      // Reusar el socket global del App (window._appSocket) con reintentos
      const _intentar = (intentos) => {
        const sock = window._appSocket;
        if (sock) {
          _socketListener = (alarma) => {
            const filtroNivel = filtro.nivel;
            const filtroInst  = filtro.instrumento;
            if (filtroNivel && alarma.nivel !== filtroNivel) return;
            if (filtroInst  && alarma.instrumento !== filtroInst) return;

            // Avanzar filtro.fin para incluir este registro
            filtro.fin = toLocal(new Date());
            rows.value.unshift(alarma);
            ultimaActualizacion.value = alarma.timestamp;
            nuevosPendientes.value += 1;
            setTimeout(() => { nuevosPendientes.value = Math.max(0, nuevosPendientes.value - 1); }, 5000);
            pagina.value = 1;
          };
          sock.on('new_alarm', _socketListener);
        } else if (intentos < 20) {
          // Reintentar cada 500 ms hasta 10 s
          setTimeout(() => _intentar(intentos + 1), 500);
        }
      };
      _intentar(0);
    }

    // ── Polling de respaldo cada 10 s (sincronizado con ciclo de detección) ──
    function _iniciarPolling() {
      _pollInterval = setInterval(async () => {
        try {
          const ahora = new Date();
          const finFiltro = new Date(filtro.fin);
          // Auto-avanzar "Hasta" solo si el filtro actual está cerca del presente (modo en vivo)
          // Evita que registros nuevos queden fuera, y previene sobrescribir filtros históricos.
          if (ahora - finFiltro < 120000) {
            filtro.fin = toLocal(ahora);
          }

          const p = new URLSearchParams();
          if (filtro.inicio) p.append('inicio', filtro.inicio.replace('T', ' ') + ':00');
          p.append('fin', filtro.fin.replace('T', ' ') + ':59');
          if (filtro.instrumento) p.append('instrumento', filtro.instrumento);
          if (filtro.nivel)       p.append('nivel', filtro.nivel);
          const r = await fetch(`/api/historico_alarmas?${p}`);
          const nuevos = await r.json();
          rows.value = nuevos;
          if (nuevos.length > 0) {
            ultimaActualizacion.value = new Date().toLocaleTimeString('es-VE');
          }
        } catch(e) {}
      }, 10000);  // cada 10 segundos
    }


    onMounted(() => {
      cargar();
      _conectarSocket();
      _iniciarPolling();
    });

    // Limpieza al desmontar el componente
    const { onUnmounted } = Vue;
    onUnmounted(() => {
      // Quitar solo el listener, NO desconectar el socket compartido
      if (_socketListener && window._appSocket) {
        window._appSocket.off('new_alarm', _socketListener);
      }
      if (_pollInterval) clearInterval(_pollInterval);
    });

    return {
      rows, cargando, filtro, pagina, porPagina, periodos, instrumentos,
      totalPaginas, rowsPaginados, conteoNivel, fmtVal,
      rowBg, rowTxt, badgeClass, cargar, exportarExcel, setPeriodo,
      ultimaActualizacion, nuevosPendientes, borrarHistorico
    };
  }
};


// ═══════════════════════════════════════════════════════════════
// CONFIG DE REPORTE
// ═══════════════════════════════════════════════════════════════
const ConfigReportePage = {
  name: 'ConfigReportePage',
  emits: ['toast'],
  template: `
  <div class="px-4 py-5 w-full max-w-6xl mx-auto flex flex-col gap-4">
    <!-- Cabecera -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold text-text-primary">Config de Reporte</h2>
        <p class="text-xs text-text-secondary">Elija qué datos incluirá el Excel descargado en <b>Prueba → Reportes</b>.</p>
      </div>
      <div class="flex items-center gap-2">
        <button @click="cargar" class="px-4 py-2 rounded-lg border border-border bg-bg-card text-text-primary text-xs font-semibold hover:brightness-125">↺ Restablecer</button>
        <button @click="guardar" :disabled="guardando" class="px-5 py-2 rounded-lg bg-accent-steel text-white text-xs font-bold hover:brightness-110 disabled:opacity-50 shadow">💾 Guardar configuración</button>
      </div>
    </div>

    <div v-if="cargando" class="p-10 text-center text-text-secondary text-sm bg-bg-card border border-border rounded-xl">Cargando...</div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <!-- Panel principal -->
      <div class="lg:col-span-2 bg-bg-card border border-border rounded-xl overflow-hidden flex flex-col">
        <!-- Pestañas -->
        <div class="flex border-b border-border bg-bg-surface">
          <button v-for="t in tabs" :key="t.key" @click="tab = t.key; busca = ''"
                  :class="['flex-1 px-3 py-3 text-xs font-bold uppercase tracking-wider transition-all border-b-2',
                           tab === t.key ? 'text-accent-yellow border-accent-yellow bg-bg-card' : 'text-text-secondary border-transparent hover:text-text-primary']">
            {{ t.label }} <span class="ml-1 px-1.5 py-0.5 rounded-full bg-bg-primary text-[10px]">{{ conteo(t.key) }}</span>
          </button>
        </div>

        <!-- Barra de búsqueda y acciones -->
        <div class="flex flex-col gap-2 p-3 border-b border-border">
          <div class="flex flex-wrap items-center gap-2">
            <input v-model="busca" type="text" :placeholder="'🔍 Buscar en ' + tabLabel + '...'"
                   class="flex-1 min-w-[180px] bg-bg-primary border border-border rounded-md px-3 py-2 text-text-primary text-xs outline-none focus:border-accent-yellow" />
            <button v-if="tab !== 'internas'" @click="marcarVisibles(true)" class="px-3 py-2 text-xs rounded-md border border-border bg-bg-primary text-text-primary hover:brightness-125">Marcar visibles</button>
            <button @click="marcarVisibles(false)" class="px-3 py-2 text-xs rounded-md border border-border bg-bg-primary text-text-primary hover:brightness-125">Quitar visibles</button>
            <label v-if="tab === 'internas'" class="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
              <input type="checkbox" v-model="soloSel" class="accent-yellow-500" /> Solo seleccionadas
            </label>
          </div>
          <div v-if="tab === 'internas'" class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <button v-for="tf in tiposFiltro" :key="tf.key" @click="tipoFiltro = tf.key"
                      :class="['px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all',
                               tipoFiltro === tf.key ? 'bg-accent-yellow text-bg-primary border-accent-yellow' : 'bg-bg-primary text-text-secondary border-border hover:text-text-primary']">
                {{ tf.label }} ({{ conteoTipos[tf.key] }})
              </button>
            </div>
            <span class="text-[11px] text-text-secondary">Mostrando {{ visibles.length }} de {{ items.length }}</span>
          </div>
          <div v-else class="flex justify-end">
            <span class="text-[11px] text-text-secondary">Mostrando {{ visibles.length }} de {{ items.length }}</span>
          </div>
        </div>

        <!-- Lista -->
        <div class="overflow-y-auto" style="max-height: 55vh; min-height: 260px;">
          <div v-for="it in visibles" :key="it.id" @click="toggle(it.id)"
               :class="['flex items-center gap-3 px-4 py-2 border-b border-border cursor-pointer text-xs transition-colors',
                        esSel(it.id) ? 'bg-bg-primary' : 'hover:bg-bg-surface']">
            <input type="checkbox" :checked="esSel(it.id)" @click.stop="toggle(it.id)" class="accent-yellow-500 w-4 h-4 flex-shrink-0" />
            <span :class="['font-mono font-bold flex-shrink-0 truncate', esSel(it.id) ? 'text-accent-yellow' : 'text-text-primary']" style="width: 12rem;">{{ it.titulo }}</span>
            <span v-if="tab === 'internas'"
                  :class="['px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase flex-shrink-0',
                           it.tipo === 'real' ? 'bg-blue-900/50 text-blue-300 border border-blue-700/60' :
                           it.tipo === 'int'  ? 'bg-emerald-900/50 text-emerald-300 border border-emerald-700/60' :
                                                'bg-amber-900/50 text-amber-300 border border-amber-700/60']">
              {{ it.tipo }}
            </span>
            <span v-else class="flex-1 truncate text-text-secondary">{{ it.detalle }}</span>
            <span v-if="tab === 'internas'" class="flex-1"></span>
            <span v-if="it.extra" class="font-mono text-[11px] text-accent-blue flex-shrink-0 text-right truncate" style="width: 7rem;">{{ it.extra }}</span>
          </div>
          <div v-if="!visibles.length" class="p-8 text-center text-text-secondary text-xs">Sin resultados</div>
        </div>
      </div>

      <!-- Resumen -->
      <div class="bg-bg-card border border-border rounded-xl p-4 flex flex-col gap-4 self-start">
        <h3 class="text-xs font-bold text-text-primary uppercase tracking-wider">Resumen del reporte</h3>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="bg-bg-primary rounded-lg py-2"><div class="text-lg font-bold text-accent-yellow">{{ instr.size }}</div><div class="text-[10px] text-text-secondary">Procesos</div></div>
          <div class="bg-bg-primary rounded-lg py-2"><div class="text-lg font-bold text-accent-yellow">{{ vsel.size }}</div><div class="text-[10px] text-text-secondary">Internas</div></div>
          <div class="bg-bg-primary rounded-lg py-2"><div class="text-lg font-bold text-accent-yellow">{{ meta.size }}</div><div class="text-[10px] text-text-secondary">Datos prueba</div></div>
        </div>

        <div v-if="vsel.size">
          <div class="text-[10px] text-text-secondary uppercase font-bold mb-1">Variables internas elegidas</div>
          <div class="flex flex-wrap gap-1.5 overflow-y-auto" style="max-height: 14rem;">
            <span v-for="n in [...vsel]" :key="n" class="flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg-primary border border-accent-yellow text-[11px] font-mono text-accent-yellow">
              {{ n }}<button @click="quitarV(n)" class="text-text-secondary hover:text-white font-bold leading-none">×</button>
            </span>
          </div>
          <p class="text-[10px] text-text-secondary mt-2">Se registran como columnas <span class="font-mono">V.nombre</span> desde que guarda; las pruebas anteriores no tienen esos datos.</p>
        </div>

        <label class="flex items-start gap-2 text-xs text-text-primary cursor-pointer pt-3 border-t border-border">
          <input type="checkbox" v-model="hoja" class="accent-yellow-500 w-4 h-4 mt-0.5" />
          <span>Incluir hoja <b>"Condiciones y Valores"</b><br><span class="text-[10px] text-text-secondary">Valores actuales, condiciones de línea y estándar</span></span>
        </label>
      </div>
    </div>
  </div>
  `,
  setup(props, { emit }) {
    const cargando = ref(true);
    const guardando = ref(false);
    const tab = ref('proceso');
    const busca = ref('');
    const soloSel = ref(false);
    const tipoFiltro = ref('all');
    const hoja = ref(true);
    const catalogo = reactive({ instrumentos: [], meta: [], variables_v: [] });
    const instr = ref(new Set());
    const meta = ref(new Set());
    const vsel = ref(new Set());

    const tabs = [
      { key: 'proceso', label: 'Variables de Proceso' },
      { key: 'internas', label: 'Variables Internas' },
      { key: 'meta', label: 'Datos de la Prueba' },
    ];
    const tiposFiltro = [
      { key: 'all', label: 'Todas' },
      { key: 'real', label: 'Reales' },
      { key: 'int', label: 'Enteros' },
      { key: 'bool', label: 'Booleanas' },
    ];
    const tabLabel = computed(() => tabs.find(t => t.key === tab.value).label.toLowerCase());
    const setDe = (k) => (k === 'proceso' ? instr : k === 'meta' ? meta : vsel);
    const conteo = (k) => setDe(k).value.size;
    const esSel = (id) => setDe(tab.value).value.has(id);

    const conteoTipos = computed(() => {
      const c = { all: catalogo.variables_v.length, real: 0, int: 0, bool: 0 };
      for (const v of catalogo.variables_v) {
        if (v.tipo === 'real') c.real++;
        else if (v.tipo === 'int') c.int++;
        else if (v.tipo === 'bool') c.bool++;
      }
      return c;
    });

    const items = computed(() => {
      if (tab.value === 'proceso')
        return catalogo.instrumentos.map(i => ({ id: i.tag, titulo: i.tag, detalle: i.descripcion, extra: i.unidad }));
      if (tab.value === 'meta')
        return catalogo.meta.map(m => ({ id: m, titulo: m, detalle: '', extra: '' }));
      return catalogo.variables_v.map(v => ({ id: v.name, titulo: v.name, detalle: v.tipo, tipo: v.tipo, extra: String(v.valor) }));
    });
    const visibles = computed(() => {
      const q = busca.value.trim().toLowerCase();
      let l = items.value;
      if (tab.value === 'internas' && tipoFiltro.value !== 'all') {
        l = l.filter(i => i.tipo === tipoFiltro.value);
      }
      if (q) l = l.filter(i => (i.titulo + ' ' + i.detalle).toLowerCase().includes(q));
      if (tab.value === 'internas' && soloSel.value) l = l.filter(i => vsel.value.has(i.id));
      return l;
    });

    function toggle(id) {
      const r = setDe(tab.value);
      const s = new Set(r.value);
      if (s.has(id)) s.delete(id); else s.add(id);
      r.value = s;
    }
    function marcarVisibles(on) {
      const r = setDe(tab.value);
      const s = new Set(r.value);
      visibles.value.forEach(i => { if (on) s.add(i.id); else s.delete(i.id); });
      r.value = s;
    }
    function quitarV(n) {
      const s = new Set(vsel.value); s.delete(n); vsel.value = s;
    }

    async function cargar() {
      cargando.value = true;
      try {
        const j = await (await fetch('/api/reportes/config')).json();
        catalogo.instrumentos = j.catalogo.instrumentos;
        catalogo.meta = j.catalogo.meta;
        catalogo.variables_v = j.catalogo.variables_v || [];
        instr.value = new Set(j.config.instrumentos);
        meta.value = new Set(j.config.meta);
        vsel.value = new Set(j.config.variables_v || []);
        hoja.value = !!j.config.hoja_condiciones;
      } catch (e) {
        emit('toast', 'No se pudo cargar la configuración', 'error');
      } finally {
        cargando.value = false;
      }
    }
    async function guardar() {
      if (instr.value.size === 0 && vsel.value.size === 0) { emit('toast', 'Seleccione al menos una variable', 'error'); return; }
      guardando.value = true;
      try {
        const r = await fetch('/api/reportes/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instrumentos: [...instr.value], meta: [...meta.value], variables_v: [...vsel.value], hoja_condiciones: hoja.value })
        });
        const j = await r.json();
        emit('toast', r.ok ? 'Config de reporte guardada' : (j.error || 'Error al guardar'), r.ok ? 'success' : 'error');
      } catch (e) {
        emit('toast', 'Error de comunicación al guardar', 'error');
      } finally {
        guardando.value = false;
      }
    }
    onMounted(cargar);
    return { cargando, guardando, tab, tabs, tiposFiltro, tabLabel, busca, soloSel, tipoFiltro, hoja, instr, meta, vsel,
             items, visibles, conteo, conteoTipos, esSel, toggle, marcarVisibles, quitarV, cargar, guardar };
  }
};


// ═══════════════════════════════════════════════════════════════
// REPORTES PAGE
// ═══════════════════════════════════════════════════════════════
const ReportesPage = {
  name: 'ReportesPage',
  template: `
  <div class="px-6 py-8 flex flex-col items-center justify-center w-full max-w-5xl mx-auto animation-fade-in">
    <!-- TITULO Y CABECERA -->
    <div class="bg-bg-card border border-border rounded-xl shadow-lg w-full overflow-hidden mb-6">
      <div class="bg-accent-steel text-center text-white font-bold py-3 text-sm border-b border-border uppercase tracking-widest shadow-inner">
        Descarga de Reportes
      </div>

      <!-- SELECTOR DE METODO -->
      <div class="flex border-b border-border bg-bg-surface">
        <button 
          @click="setMetodo('dates')" 
          :class="['flex-1 py-3 text-sm font-semibold transition-all border-r border-border focus:outline-none', 
                   metodo === 'dates' ? 'bg-bg-card text-accent-yellow border-b-2 border-b-accent-yellow' : 'text-text-secondary hover:text-text-primary hover:bg-bg-primary']">
          📅 Por Rango de Fecha y Hora
        </button>
        <button 
          @click="setMetodo('pruebas')" 
          :class="['flex-1 py-3 text-sm font-semibold transition-all focus:outline-none', 
                   metodo === 'pruebas' ? 'bg-bg-card text-accent-yellow border-b-2 border-b-accent-yellow' : 'text-text-secondary hover:text-text-primary hover:bg-bg-primary']">
          🧪 Por Histórico de Pruebas de Pozo
        </button>
      </div>

      <!-- CONTENIDO METODO: FECHAS -->
      <div v-if="metodo === 'dates'" class="flex flex-col md:flex-row gap-6 p-8 justify-center bg-bg-surface">
        <!-- Fecha Inicio -->
        <div class="flex-1 bg-bg-card border border-border shadow-sm rounded-lg p-5 flex flex-col items-center max-w-[300px]">
          <div class="text-text-primary font-bold mb-4 uppercase text-xs tracking-wider border-b border-border w-full text-center pb-2">Fecha Inicio</div>
          <div class="w-full flex flex-col gap-4 mt-2">
            <div class="relative">
              <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider mb-1 block">Día</label>
              <input type="date" v-model="fechaInicio" class="w-full bg-bg-primary border border-border rounded-md px-4 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow focus:ring-1 focus:ring-accent-yellow transition-all" />
            </div>
            <div class="relative">
              <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider mb-1 block">Hora</label>
              <input type="time" v-model="horaInicio" class="w-full bg-bg-primary border border-border rounded-md px-4 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow focus:ring-1 focus:ring-accent-yellow transition-all" />
            </div>
          </div>
        </div>

        <!-- Fecha Final -->
        <div class="flex-1 bg-bg-card border border-border shadow-sm rounded-lg p-5 flex flex-col items-center max-w-[300px]">
          <div class="text-text-primary font-bold mb-4 uppercase text-xs tracking-wider border-b border-border w-full text-center pb-2">Fecha Final</div>
          <div class="w-full flex flex-col gap-4 mt-2">
            <div class="relative">
              <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider mb-1 block">Día</label>
              <input type="date" v-model="fechaFin" class="w-full bg-bg-primary border border-border rounded-md px-4 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow focus:ring-1 focus:ring-accent-yellow transition-all" />
            </div>
            <div class="relative">
              <label class="text-[10px] text-text-secondary font-bold uppercase tracking-wider mb-1 block">Hora</label>
              <input type="time" v-model="horaFin" class="w-full bg-bg-primary border border-border rounded-md px-4 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow focus:ring-1 focus:ring-accent-yellow transition-all" />
            </div>
          </div>
        </div>
      </div>
      
      <!-- BOTON DE DESCARGA METODO FECHAS -->
      <div v-if="metodo === 'dates'" class="p-5 bg-bg-card border-t border-border flex justify-center items-center">
        <button @click="descargar" class="px-10 py-3 bg-bg-tag hover:brightness-110 text-white font-bold rounded shadow-lg transition-transform transform hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 border border-accent-steel border-opacity-50">
          <span class="text-lg">📊</span>
          <span>Descargar Reporte (Excel / CSV)</span>
        </button>
      </div>

      <!-- CONTENIDO METODO: PRUEBAS -->
      <div v-if="metodo === 'pruebas'" class="p-6 bg-bg-surface flex flex-col">
        <!-- BUSCADOR -->
        <div class="flex flex-col md:flex-row justify-between items-center gap-4 mb-4">
          <div class="w-full md:w-auto flex-1 max-w-md relative">
            <input 
              type="text" 
              v-model="filtroBusqueda" 
              placeholder="Buscar por código, pozo, lugar, método o estado..." 
              class="w-full bg-bg-primary border border-border rounded-md pl-10 pr-4 py-2 text-text-primary text-sm outline-none focus:border-accent-yellow focus:ring-1 focus:ring-accent-yellow transition-all" 
            />
            <span class="absolute left-3 top-2.5 text-text-secondary text-sm">🔍</span>
          </div>
          
          <button @click="cargarPruebas" class="px-4 py-2 bg-bg-card border border-border hover:bg-bg-primary text-text-primary font-semibold rounded text-xs flex items-center gap-2 transition-all">
            <span>🔄</span> Actualizar Lista
          </button>
        </div>

        <!-- FILTROS DE DURACIÓN -->
        <div class="flex flex-wrap items-center gap-2 mb-4 bg-bg-card p-3 rounded-lg border border-border">
          <span class="text-[10px] text-text-secondary font-bold uppercase tracking-wider mr-2">Duración de Prueba:</span>
          <button 
            v-for="opt in [{val:'all', label:'Todas'}, {val:'1', label:'1 h'}, {val:'3', label:'3 h'}, {val:'12', label:'12 h'}, {val:'24', label:'24 h'}, {val:'other', label:'Otras'}]"
            :key="opt.val"
            @click="duracionFiltro = opt.val"
            :class="['px-3 py-1 rounded text-xs font-semibold border transition-all', 
                     duracionFiltro === opt.val ? 'bg-accent-yellow text-bg-primary border-accent-yellow shadow-md' : 'bg-bg-primary text-text-secondary border-border hover:text-text-primary hover:bg-bg-card']"
          >
            {{ opt.label }}
          </button>
        </div>

        <!-- TABLA DE PRUEBAS -->
        <div class="overflow-x-auto w-full border border-border rounded-lg bg-bg-card shadow-inner">
          <div v-if="cargandoPruebas" class="py-10 text-center text-text-secondary text-sm">
            Cargando historial de pruebas...
          </div>
          <div v-else-if="pruebasFiltradas.length === 0" class="py-10 text-center text-text-secondary text-sm">
            No se encontraron registros de pruebas.
          </div>
          <table v-else class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-bg-primary text-text-secondary border-b border-border uppercase tracking-wider text-[10px] font-bold">
                <th class="p-3">ID</th>
                <th class="p-3">Código Pozo</th>
                <th class="p-3">Lugar / Pozo</th>
                <th class="p-3">Método / RPM</th>
                <th class="p-3">Duración (H)</th>
                <th class="p-3">Inicio</th>
                <th class="p-3">Fin</th>
                <th class="p-3 text-center">Estado</th>
                <th class="p-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in pruebasPaginadas" :key="p.id" class="border-b border-border hover:bg-bg-primary hover:bg-opacity-50 text-text-primary transition-all">
                <td class="p-3 font-semibold text-accent-yellow">#{{ p.id }}</td>
                <td class="p-3 font-mono">{{ p.codigo_pozo || '-' }}</td>
                <td class="p-3">
                  <div class="font-medium text-text-primary">{{ p.lugar || '-' }}</div>
                  <div class="text-[10px] text-text-secondary">Pozo: {{ p.pozo || '-' }}</div>
                </td>
                <td class="p-3">
                  <div>{{ p.metodo || '-' }}</div>
                  <div class="text-[10px] text-text-secondary">RPM: {{ p.rpm || '-' }}</div>
                </td>
                <td class="p-3 font-semibold text-accent-blue">{{ p.duracion_horas }} h</td>
                <td class="p-3 text-text-secondary font-mono text-[10px]">{{ p.fecha_inicio }}</td>
                <td class="p-3 text-text-secondary font-mono text-[10px]">{{ p.fecha_fin || 'En progreso...' }}</td>
                <td class="p-3 text-center">
                  <span :style="p.estado === 'Completada' ? 'background:#064e3b; color:#34d399; border: 1px solid #059669;' : 
                                p.estado === 'Abortada' ? 'background:#7f1d1d; color:#f87171; border: 1px solid #dc2626;' : 
                                p.estado === 'En progreso' ? 'background:#78350f; color:#fbbf24; border: 1px solid #d97706;' :
                                'background:#1f2937; color:#9ca3af; border: 1px solid #374151;'"
                        class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
                    {{ p.estado }}
                  </span>
                </td>
                <td class="p-3 text-center">
                  <button 
                    @click="descargarPrueba(p.id)" 
                    class="px-3 py-1.5 bg-bg-tag hover:brightness-110 text-white rounded text-[11px] font-semibold flex items-center justify-center gap-1.5 border border-accent-steel border-opacity-50 mx-auto transition-all shadow-md active:scale-95">
                    <span>📥</span> Descargar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- CONTROLES DE PAGINACIÓN -->
        <div v-if="totalPaginas > 1" class="flex justify-center items-center gap-2 mt-4 p-2">
          <button @click="prevPag" :disabled="paginaActual === 1" class="px-3 py-1 bg-bg-primary text-text-secondary border border-border rounded hover:bg-white/10 disabled:opacity-50 transition-all text-xs font-semibold">Anterior</button>
          
          <div class="flex gap-1 overflow-x-auto max-w-[200px] sm:max-w-none" style="scrollbar-width: none;">
            <button v-for="p in totalPaginas" :key="p" @click="irPag(p)"
                    :class="['w-8 h-8 flex-shrink-0 flex items-center justify-center rounded text-xs font-bold transition-all',
                             paginaActual === p ? 'bg-accent-yellow text-bg-primary shadow-md' : 'bg-bg-primary text-text-secondary border border-border hover:text-text-primary']">
              {{ p }}
            </button>
          </div>
          
          <button @click="nextPag" :disabled="paginaActual === totalPaginas" class="px-3 py-1 bg-bg-primary text-text-secondary border border-border rounded hover:bg-white/10 disabled:opacity-50 transition-all text-xs font-semibold">Siguiente</button>
        </div>

      </div>
    </div>
  </div>
  `,
  setup() {
    const d = new Date();
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localISO = new Date(d.getTime() - tzOffset).toISOString();
    const todayStr = localISO.split('T')[0];

    // Iniciar el día a las 00:00 y fin a 23:59
    const fechaInicio = ref(todayStr);
    const horaInicio = ref('00:00');

    const fechaFin = ref(todayStr);
    const horaFin = ref('23:59');

    const metodo = ref('dates'); // 'dates' o 'pruebas'
    const pruebas = ref([]);
    const cargandoPruebas = ref(false);
    const filtroBusqueda = ref('');
    const duracionFiltro = ref('all');

    const paginaActual = ref(1);
    const itemsPorPagina = 5;

    async function cargarPruebas() {
      cargandoPruebas.value = true;
      try {
        const r = await fetch('/api/reportes/pruebas');
        if(r.ok) {
          pruebas.value = await r.json();
          paginaActual.value = 1;
        }
      } catch(e) {
        console.error("Error cargando pruebas:", e);
      } finally {
        cargandoPruebas.value = false;
      }
    }

    function setMetodo(m) {
      metodo.value = m;
      if (m === 'pruebas') {
        cargarPruebas();
      }
    }

    function descargar() {
      const dtInicio = fechaInicio.value + " " + horaInicio.value + ":00";
      const dtFin = fechaFin.value + " " + horaFin.value + ":59";

      const qs = new URLSearchParams({ inicio: dtInicio, fin: dtFin });
      window.location.href = "/api/reportes/descargar?" + qs.toString();
    }

    function descargarPrueba(id) {
      window.location.href = "/api/reportes/descargar?prueba_id=" + id;
    }

    watch([filtroBusqueda, duracionFiltro], () => {
      paginaActual.value = 1;
    });

    const pruebasFiltradas = computed(() => {
      let list = pruebas.value;

      // Filtro por duración
      if (duracionFiltro.value !== 'all') {
        if (duracionFiltro.value === 'other') {
          list = list.filter(p => ![1, 3, 12, 24].includes(Number(p.duracion_horas)));
        } else {
          const targetDur = Number(duracionFiltro.value);
          list = list.filter(p => Number(p.duracion_horas) === targetDur);
        }
      }

      // Filtro por búsqueda de texto
      if (!filtroBusqueda.value) return list;
      const q = filtroBusqueda.value.toLowerCase();
      return list.filter(p => {
        return (p.codigo_pozo && p.codigo_pozo.toLowerCase().includes(q)) ||
               (p.lugar && p.lugar.toLowerCase().includes(q)) ||
               (p.pozo && p.pozo.toLowerCase().includes(q)) ||
               (p.metodo && p.metodo.toLowerCase().includes(q)) ||
               (p.estado && p.estado.toLowerCase().includes(q)) ||
               (p.id && String(p.id).includes(q));
      });
    });

    const totalPaginas = computed(() => Math.ceil(pruebasFiltradas.value.length / itemsPorPagina));

    const pruebasPaginadas = computed(() => {
      const start = (paginaActual.value - 1) * itemsPorPagina;
      const end = start + itemsPorPagina;
      return pruebasFiltradas.value.slice(start, end);
    });

    function nextPag() { if (paginaActual.value < totalPaginas.value) paginaActual.value++; }
    function prevPag() { if (paginaActual.value > 1) paginaActual.value--; }
    function irPag(p) { paginaActual.value = p; }

    return { 
      fechaInicio, horaInicio, fechaFin, horaFin, descargar,
      metodo, pruebas, cargandoPruebas, filtroBusqueda, duracionFiltro,
      setMetodo, descargarPrueba, pruebasFiltradas, cargarPruebas,
      paginaActual, totalPaginas, pruebasPaginadas, nextPag, prevPag, irPag
    };
  }
};

// ═══════════════════════════════════════════════════════════════
// PRUEBA-PROGRESO
// ═══════════════════════════════════════════════════════════════
const PruebaProgresoPage = {
  name: 'PruebaProgresoPage',
  props: ['proc'],
  template: `
  <div class="p-6 flex flex-col gap-6 w-full mx-auto animation-fade-in overflow-y-auto h-full">

    <!-- HEADER -->
    <div class="bg-bg-card border border-border rounded-xl p-4 grid grid-cols-3 gap-6">
      <div class="flex flex-col gap-1">
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">Reporte</span><span class="text-accent-yellow font-mono">{{ data.reporte }}</span></div>
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">Fecha Inicio</span><span class="text-accent-yellow font-mono">{{ data.fechaInicio }}</span></div>
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">Hora Inicio</span><span class="text-accent-yellow font-mono">{{ data.horaInicio }}</span></div>
      </div>
      <div class="flex flex-col gap-1">
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">Método</span><span class="text-accent-yellow font-mono">{{ data.metodo }}</span></div>
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">Pozo</span><span class="text-accent-yellow font-mono">{{ data.pozo }}</span></div>
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">Tiempo Trans.</span><span class="text-accent-yellow font-mono">{{ data.tiempoTranscurrido }}</span></div>
      </div>
      <div class="flex flex-col gap-1">
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">RPM Bomba</span><span class="text-accent-yellow font-mono">{{ data.rpmBomba }}</span></div>
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">API</span><span class="text-accent-yellow font-mono">{{ data.api }}</span></div>
        <div class="flex justify-between text-xs py-0.5"><span class="text-text-primary font-bold uppercase">Iny. Diluente</span><span class="text-accent-yellow font-mono">{{ data.inyeccionDiluente }}</span></div>
      </div>
    </div>

    <!-- BARRA DE RANGO TEMPORAL -->
    <div class="bg-bg-card border border-border rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 flex-wrap">
        <span class="text-[10px] font-bold text-text-secondary uppercase tracking-widest mr-1">Ventana:</span>
        <button v-for="r in timeRanges" :key="r.key"
                @click="selectRange(r.key)"
                :class="[
                  'px-2.5 py-1 rounded-md text-xs font-bold border transition-all',
                  selectedRange === r.key
                    ? 'bg-accent-blue text-white border-accent-blue shadow-sm'
                    : 'bg-bg-primary text-text-secondary border-border hover:text-text-primary hover:border-accent-blue/50'
                ]">
          {{ r.label }}
        </button>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <button v-if="proc.b_Prueba_en_Progreso"
                @click="soloPrueba = !soloPrueba; if (selectedRange !== 'live') fetchHistory(true)"
                :class="[
                  'px-2.5 py-1 rounded-md text-[11px] font-bold border transition-all',
                  soloPrueba
                    ? 'bg-accent-green text-white border-accent-green'
                    : 'bg-bg-primary text-text-secondary border-border hover:text-text-primary'
                ]"
                title="Filtrar solo los registros de la prueba en progreso">
          {{ soloPrueba ? '✓ Solo Prueba Activa' : 'Solo Prueba Activa' }}
        </button>
        <button v-if="selectedRange !== 'live'"
                @click="fetchHistory(true)"
                :disabled="loadingHistory"
                class="px-2 py-1 rounded-md text-xs font-bold bg-bg-primary text-text-primary border border-border hover:border-accent-blue disabled:opacity-50 transition-all"
                title="Actualizar histórico">
          ↻
        </button>
        <span class="text-[11px] font-mono text-text-secondary min-w-[92px] text-right">
          {{ loadingHistory ? 'Cargando...' : rangeStatusText }}
        </span>
      </div>
    </div>

    <!-- TREND + VALORES -->
    <div class="grid grid-cols-5 gap-5">
      <div class="col-span-3 bg-bg-card border border-border rounded-xl overflow-hidden flex flex-col">
        <div class="flex items-center justify-between px-3 py-1.5 border-b border-border bg-accent-blue/10 gap-2 flex-wrap">
          <span class="text-accent-blue font-bold text-[10px] uppercase tracking-widest">Monitor de Tendencias</span>
          <div class="flex gap-1 flex-wrap items-center">
            <button v-for="v in trendVars" :key="v.key" @click="v.active=!v.active;rebuildChart(0)"
              :class="['px-1.5 py-0.5 rounded text-[9px] font-bold border transition-all',v.active?'text-white':'border-border text-text-secondary hover:text-text-primary']"
              :style="v.active?{background:v.color,borderColor:v.color}:{}">{{ v.label }}</button>
            <button @click="paused=!paused" class="px-1.5 py-0.5 text-[9px] bg-bg-primary text-text-primary border border-border rounded ml-1">{{ paused?'▶':'⏸' }}</button>
            <button @click="clearHistory" class="px-1.5 py-0.5 text-[9px] bg-accent-red/20 text-accent-red border border-accent-red/30 rounded" title="Limpiar vista">✕</button>
          </div>
        </div>
        <div class="p-3 flex-1" style="height:270px"><canvas ref="c0"></canvas></div>
      </div>
      <div class="col-span-2 bg-bg-card border border-border rounded-xl overflow-hidden">
        <div class="bg-accent-blue/10 text-center text-accent-blue font-bold py-2 text-xs border-b border-border uppercase tracking-widest">Valores Actuales</div>
        <div class="p-3 flex flex-col gap-1">
          <div v-for="p in params" :key="p.label" class="flex justify-between items-center border-b border-border/20 py-1.5">
            <span class="text-xs text-text-primary font-bold uppercase">{{ p.label }}</span>
            <span class="text-sm font-mono font-bold text-accent-yellow">{{ p.value }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- CONDICIONES LINEA + ESTANDAR -->
    <div class="grid grid-cols-2 gap-5">
      <div class="bg-bg-card border border-border rounded-xl overflow-hidden flex flex-col">
        <div class="flex items-center justify-between px-3 py-1.5 border-b border-border gap-2 flex-wrap" style="background:rgba(26,100,150,0.2)">
          <span class="text-accent-blue font-bold text-[10px] uppercase">Cond. de Línea</span>
          <div class="flex gap-1 flex-wrap items-center">
            <button v-for="v in lineaVars" :key="v.key" @click="v.active=!v.active;rebuildChart(1)"
              :class="['px-1.5 py-0.5 rounded text-[9px] font-bold border transition-all',v.active?'text-white':'border-border text-text-secondary hover:text-text-primary']"
              :style="v.active?{background:v.color,borderColor:v.color}:{}">{{ v.label }}</button>
            <button @click="pausedL=!pausedL" class="px-1.5 py-0.5 text-[9px] bg-bg-primary text-text-primary border border-border rounded ml-1">{{ pausedL?'▶':'⏸' }}</button>
          </div>
        </div>
        <div class="p-3" style="height:220px"><canvas ref="c1"></canvas></div>
        <div class="border-t border-border/30 overflow-y-auto" style="max-height:210px">
          <table class="w-full text-[11px]"><tbody>
            <tr v-for="r in condLinea" :key="r.label" class="border-b border-border/20 hover:bg-text-primary/5">
              <td class="px-3 py-1 text-text-primary font-bold uppercase">{{ r.label }}</td>
              <td class="px-3 py-1 text-right font-mono text-accent-yellow font-semibold">{{ r.value }}</td>
            </tr>
          </tbody></table>
        </div>
      </div>
      <div class="bg-bg-card border border-border rounded-xl overflow-hidden flex flex-col">
        <div class="flex items-center justify-between px-3 py-1.5 border-b border-border gap-2 flex-wrap" style="background:rgba(39,167,102,0.15)">
          <span class="text-accent-green font-bold text-[10px] uppercase">Cond. Estándar (14.7 PSIA / 15.56°C)</span>
          <div class="flex gap-1 flex-wrap items-center">
            <button v-for="v in estVars" :key="v.key" @click="v.active=!v.active;rebuildChart(2)"
              :class="['px-1.5 py-0.5 rounded text-[9px] font-bold border transition-all',v.active?'text-white':'border-border text-text-secondary hover:text-text-primary']"
              :style="v.active?{background:v.color,borderColor:v.color}:{}">{{ v.label }}</button>
            <button @click="pausedS=!pausedS" class="px-1.5 py-0.5 text-[9px] bg-bg-primary text-text-primary border border-border rounded ml-1">{{ pausedS?'▶':'⏸' }}</button>
          </div>
        </div>
        <div class="p-3" style="height:220px"><canvas ref="c2"></canvas></div>
        <div class="border-t border-border/30 overflow-y-auto" style="max-height:210px">
          <table class="w-full text-[11px]"><tbody>
            <tr v-for="r in condEstandar" :key="r.label" class="border-b border-border/20 hover:bg-text-primary/5">
              <td class="px-3 py-1 text-text-primary font-bold uppercase">{{ r.label }}</td>
              <td class="px-3 py-1 text-right font-mono text-accent-yellow font-semibold">{{ r.value }}</td>
            </tr>
          </tbody></table>
        </div>
      </div>
    </div>

   

  </div>
  `,
  setup(props) {
    const c0 = ref(null), c1 = ref(null), c2 = ref(null);
    const paused = ref(false), pausedL = ref(false), pausedS = ref(false);
    const selectedRange = ref('1h');
    const soloPrueba = ref(false);
    const loadingHistory = ref(false);
    const historyError = ref('');
    let charts = [null, null, null];
    let refreshTimer = null;
    let lastLivePush = 0;

    const timeRanges = [
      { key: 'live', label: 'En vivo', horas: 0,  refreshMs: 0 },
      { key: '1h',   label: '1h',      horas: 1,  refreshMs: 15000 },
      { key: '2h',   label: '2h',      horas: 2,  refreshMs: 15000 },
      { key: '4h',   label: '4h',      horas: 4,  refreshMs: 30000 },
      { key: '8h',   label: '8h',      horas: 8,  refreshMs: 30000 },
      { key: '24h',  label: '24h',     horas: 24, refreshMs: 30000 },
    ];

    const data = computed(() => {
      const p = props.proc || {};
      
      const ih = p.ad_IHM_HORA_inicio || [0,0,0,0,0];
      const yy = ih[0], mm = ih[1], dd = ih[2];
      const hh = ih[3], mn = ih[4];
      const fecha = (dd && mm && yy) ? `${dd.toString().padStart(2,'0')}/${mm.toString().padStart(2,'0')}/${yy}` : '--/--/----';
      const hora = (hh || mn) ? `${hh.toString().padStart(2,'0')}:${mn.toString().padStart(2,'0')}` : '--:--';

      const tt = p.ar_TIEMPO_prueba_TOTAL || [];
      const th = tt[3] || 0, tm = tt[5] || 0, ts = tt[6] || 0;
      const t_trans = `${th.toString().padStart(2,'0')}:${tm.toString().padStart(2,'0')}:${ts.toString().padStart(2,'0')}`;

      return {
        reporte: p.as_Codigo_pozo_16 || '—',
        fechaInicio: fecha,
        horaInicio: hora,
        metodo: p.as_Codigo_pozo_06 || '—',
        pozo: p.as_Codigo_pozo_03 || '—',
        tiempoTranscurrido: t_trans,
        rpmBomba: p.as_Codigo_pozo_08 || '—',
        api: (p.r_API_2 !== undefined && p.r_API_2 !== null) ? parseFloat(p.r_API_2).toFixed(1) : '—',
        inyeccionDiluente: p.as_Codigo_pozo_18 || '—'
      };
    });

    const trendVars = reactive([
      { key: 'r_WC', label: 'Corte Agua', color: '#27a766', active: true },
      { key: 'r_GVoidF', label: 'GVF', color: '#9b59b6', active: true },
      { key: 'r_T_Gas', label: 'T.Gas', color: '#0ea5e9', active: true },
      { key: 'r_P_Gas', label: 'Presión', color: '#e6a817', active: true },
      { key: 'r_T_Oil_C', label: 'T.Mezcla', color: '#f97316', active: false },
      { key: 'r_v_oil_medida', label: 'Viscosidad', color: '#2043f3', active: false },
    ]);

    const lineaVars = reactive([
      { key: 'Q_Liq', label: 'Q. Líquido', color: '#27a766', active: true },
      { key: 'Q_Crudo', label: 'Q. Crudo', color: '#e6a817', active: true },
      { key: 'Q_Agua', label: 'Q. Agua', color: '#0ea5e9', active: true },
    ]);
    const estVars = reactive([
      { key: 'Q_Neto', label: 'Q. Neto', color: '#27a766', active: true },
      { key: 'Q_Gas', label: 'Q. Gas STD', color: '#0ea5e9', active: true },
      { key: 'Q_Dil', label: 'Q. Diluente', color: '#e6a817', active: true },
    ]);

    const params = computed(() => [
      { label: 'Corte de Agua (%)', value: parseFloat(props.proc.r_WC || 0).toFixed(3) },
      { label: 'GVF (%)', value: parseFloat(props.proc.r_GVoidF || 0).toFixed(3) },
      { label: 'Temp. Gas (ºC)', value: parseFloat(props.proc.r_T_Gas || 0).toFixed(3) },
      { label: 'Temp. Mezcla (ºC)', value: parseFloat(props.proc.r_T_Oil_C || 0).toFixed(3) },
      { label: 'Presión en Línea (PSI)', value: parseFloat(props.proc.r_P_Gas || 0).toFixed(1) },
      { label: 'Viscosidad (cP)', value: parseFloat(props.proc.r_v_oil_medida || 0).toFixed(1) },
      { label: 'RGP', value: (parseFloat(props.proc.r_Q_gas_STD || 0) * 12.5).toFixed(3) },
      { label: 'RGP NETO', value: (parseFloat(props.proc.r_Q_gas_STD || 0) * 11.2).toFixed(3) },
    ]);

    const condLinea = computed(() => [
      { label: 'Vol. Líquido (BBLS)', value: parseFloat(props.proc.Vol_Liquido || 0).toFixed(3) },
      { label: 'Vol. Crudo (BBLS)', value: parseFloat(props.proc.Vol_Crudo || 0).toFixed(3) },
      { label: 'Vol. Crudo Neto (BBLS)', value: parseFloat(props.proc.Vol_Crudo_Neto || 0).toFixed(3) },
      { label: 'Vol. Diluente (BBLS)', value: parseFloat(props.proc.Vol_Diluente || 0).toFixed(3) },
      { label: 'Vol. Agua (BBLS)', value: parseFloat(props.proc.Vol_Agua || 0).toFixed(3) },
      { label: 'Vol. Gas Arrastrado (CF)', value: parseFloat(props.proc.Vol_Gas_Arr || 0).toFixed(3) },
      { label: 'Vol. Gas Total (MCF)', value: parseFloat(props.proc.Vol_Gas_Total || 0).toFixed(3) },
      { label: 'Tasa Est. Líquido (BPD)', value: parseFloat(props.proc.Est_Q_Liq || 0).toFixed(3) },
      { label: 'Tasa Est. Crudo (BPD)', value: parseFloat(props.proc.Est_Q_Crudo || 0).toFixed(3) },
      { label: 'Tasa Est. Crudo Neto (BPD)', value: parseFloat(props.proc.Est_Q_Neto || 0).toFixed(3) },
      { label: 'Tasa Est. Diluente (BPD)', value: parseFloat(props.proc.Est_Q_Dil || 0).toFixed(3) },
      { label: 'Tasa Est. Agua (BPD)', value: parseFloat(props.proc.Est_Q_Agua || 0).toFixed(3) },
      { label: 'Tasa Est. Gas Arrastrado (CFD)', value: parseFloat(props.proc.Est_Q_gat || 0).toFixed(3) },
      { label: 'Tasa Est. Gas Total (MCFD)', value: parseFloat(props.proc.Est_Q_gas_line || 0).toFixed(3) },
    ]);

    const condEstandar = computed(() => [
      { label: 'Vol. Líquido (BBLS)', value: parseFloat(props.proc.Vol_Liquido_sc || 0).toFixed(3) },
      { label: 'Vol. Crudo (BBLS)', value: parseFloat(props.proc.Vol_Crudo_sc || 0).toFixed(3) },
      { label: 'Vol. Crudo Neto (BBLS)', value: parseFloat(props.proc.Vol_Crudo_Neto_sc || 0).toFixed(3) },
      { label: 'Vol. Diluente (BBLS)', value: parseFloat(props.proc.Vol_Diluente_sc || 0).toFixed(3) },
      { label: 'Vol. Agua (BBLS)', value: parseFloat(props.proc.Vol_Agua_sc || 0).toFixed(3) },
      { label: 'Vol. Gas Arrastrado (CF)', value: parseFloat(props.proc.Vol_Gas_Arr_sc || 0).toFixed(3) },
      { label: 'Vol. Gas Total (MCF)', value: parseFloat(props.proc.Vol_Gas_Total_sc || 0).toFixed(3) },
      { label: 'Tasa Est. Líquido (BPD)', value: parseFloat(props.proc.Est_Q_Liq_sc || 0).toFixed(3) },
      { label: 'Tasa Est. Crudo (BPD)', value: parseFloat(props.proc.Est_Q_Crudo_sc || 0).toFixed(3) },
      { label: 'Tasa Est. Crudo Neto (BPD)', value: parseFloat(props.proc.Est_Q_Crudo_Neto_sc || 0).toFixed(3) },
      { label: 'Tasa Est. Diluente (BPD)', value: parseFloat(props.proc.Est_Q_Dil_sc || 0).toFixed(3) },
      { label: 'Tasa Est. Agua (BPD)', value: parseFloat(props.proc.Est_Q_Agua_sc || 0).toFixed(3) },
      { label: 'Tasa Est. Gas Arrastrado (CFD)', value: parseFloat(props.proc.Est_Q_gat_sc || 0).toFixed(3) },
      { label: 'Tasa Est. Gas Total (MCFD)', value: parseFloat(props.proc.Est_Q_Gas || 0).toFixed(3) },
    ]);

    const hist = reactive({ labels: [], data: {} });
    const histL = reactive({ labels: [], data: {} });
    const histS = reactive({ labels: [], data: {} });
    trendVars.forEach(v => hist.data[v.key] = []);
    lineaVars.forEach(v => histL.data[v.key] = []);
    estVars.forEach(v => histS.data[v.key] = []);

    const rangeStatusText = computed(() => {
      if (historyError.value) return historyError.value;
      const rObj = timeRanges.find(r => r.key === selectedRange.value);
      const lbl = rObj ? rObj.label : selectedRange.value;
      return `${lbl} · ${hist.labels.length} pts`;
    });

    const chartOpts = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 0 },
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { enabled: true } },
      scales: {
        x: { grid: { color: 'rgba(148,163,184,0.16)' }, ticks: { color: '#64748b', font: { size: 10 }, maxTicksLimit: 8 } },
        y: { grid: { color: 'rgba(148,163,184,0.16)' }, ticks: { color: '#64748b', font: { size: 10 } } }
      }
    };

    function mkDS(vars, histObj) {
      return vars.map(v => ({
        label: v.label,
        data: [...(histObj.data[v.key] || [])],
        borderColor: v.color,
        borderWidth: 1.8,
        pointRadius: 0,
        pointHoverRadius: 4,
        fill: false,
        spanGaps: true,
        tension: 0.25,
        hidden: v.active === false,
      }));
    }

    function initCharts() {
      if (c0.value) charts[0] = new Chart(c0.value, { type: 'line', data: { labels: [], datasets: mkDS(trendVars, hist) }, options: chartOpts });
      if (c1.value) charts[1] = new Chart(c1.value, { type: 'line', data: { labels: [], datasets: mkDS(lineaVars, histL) }, options: chartOpts });
      if (c2.value) charts[2] = new Chart(c2.value, { type: 'line', data: { labels: [], datasets: mkDS(estVars, histS) }, options: chartOpts });
    }

    function rebuildChart(idx) {
      if (!charts[idx]) return;
      const map = [
        [trendVars, hist],
        [lineaVars, histL],
        [estVars, histS],
      ];
      const [vars, hObj] = map[idx];
      charts[idx].data.labels = [...hObj.labels];
      charts[idx].data.datasets = mkDS(vars, hObj);
      charts[idx].update('none');
    }

    function applyHistoryToChart(idx, vars, hObj, labels, series) {
      hObj.labels = [...labels];
      vars.forEach(v => {
        hObj.data[v.key] = Array.isArray(series[v.key]) ? [...series[v.key]] : [];
      });
      rebuildChart(idx);
    }

    async function fetchHistory(forceAll = false) {
      const rObj = timeRanges.find(r => r.key === selectedRange.value);
      if (!rObj || rObj.key === 'live') return;
      loadingHistory.value = true;
      historyError.value = '';
      try {
        const allKeys = [...trendVars, ...lineaVars, ...estVars].map(v => v.key);
        const url = `/api/tendencias?horas=${rObj.horas}&solo_prueba=${soloPrueba.value ? 1 : 0}&vars=${encodeURIComponent(allKeys.join(','))}`;
        const res = await fetch(url);
        const d = await res.json();
        if (!res.ok || !d.ok) {
          historyError.value = 'Error al cargar';
          return;
        }
        const labels = d.labels || [];
        const series = d.series || {};
        if (forceAll || !paused.value)  applyHistoryToChart(0, trendVars, hist,  labels, series);
        if (forceAll || !pausedL.value) applyHistoryToChart(1, lineaVars, histL, labels, series);
        if (forceAll || !pausedS.value) applyHistoryToChart(2, estVars,   histS, labels, series);
      } catch (e) {
        historyError.value = 'Sin conexión';
      } finally {
        loadingHistory.value = false;
      }
    }

    function clearRefreshTimer() {
      if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
    }

    function selectRange(rangeKey) {
      selectedRange.value = rangeKey;
      historyError.value = '';
      clearRefreshTimer();
      const rObj = timeRanges.find(r => r.key === rangeKey);
      if (!rObj) return;
      if (rangeKey === 'live') {
        clearHistory();
        lastLivePush = 0;
        pushPt(new Date().toLocaleTimeString('es-VE'));
      } else {
        fetchHistory(true);
        if (rObj.refreshMs > 0) {
          refreshTimer = setInterval(() => fetchHistory(false), rObj.refreshMs);
        }
      }
    }

    function pushPt(now) {
      const ts = Date.now();
      if (ts - lastLivePush < 1000) return;
      lastLivePush = ts;
      const MAX = 120;
      if (!paused.value) {
        hist.labels.push(now);
        if (hist.labels.length > MAX) hist.labels.shift();
        trendVars.forEach(v => {
          hist.data[v.key].push(parseFloat(props.proc[v.key] || 0));
          if (hist.data[v.key].length > MAX) hist.data[v.key].shift();
        });
        rebuildChart(0);
      }
      if (!pausedL.value) {
        histL.labels.push(now);
        if (histL.labels.length > MAX) histL.labels.shift();
        lineaVars.forEach(v => {
          histL.data[v.key].push(parseFloat(props.proc[v.key] || 0));
          if (histL.data[v.key].length > MAX) histL.data[v.key].shift();
        });
        rebuildChart(1);
      }
      if (!pausedS.value) {
        histS.labels.push(now);
        if (histS.labels.length > MAX) histS.labels.shift();
        estVars.forEach(v => {
          histS.data[v.key].push(parseFloat(props.proc[v.key] || 0));
          if (histS.data[v.key].length > MAX) histS.data[v.key].shift();
        });
        rebuildChart(2);
      }
    }

    function clearHistory() {
      hist.labels = []; trendVars.forEach(v => hist.data[v.key] = []);
      histL.labels = []; lineaVars.forEach(v => histL.data[v.key] = []);
      histS.labels = []; estVars.forEach(v => histS.data[v.key] = []);
      charts.forEach(ch => { if (ch) { ch.data.labels = []; ch.data.datasets.forEach(d => d.data = []); ch.update('none'); } });
    }

    watch(() => props.proc.timestamp, () => {
      if (selectedRange.value === 'live') {
        pushPt(new Date().toLocaleTimeString('es-VE'));
      }
    });
    onMounted(() => {
      nextTick(() => {
        initCharts();
        selectRange('1h');
      });
    });
    onUnmounted(() => {
      clearRefreshTimer();
      charts.forEach(ch => { if (ch) ch.destroy(); });
    });

    return {
      data, params, condLinea, condEstandar, trendVars, lineaVars, estVars,
      c0, c1, c2, paused, pausedL, pausedS, clearHistory, rebuildChart,
      timeRanges, selectedRange, selectRange, soloPrueba, loadingHistory,
      rangeStatusText, fetchHistory
    };
  }
}
// ═══════════════════════════════════════════════════════════════
// PROPIEDADES 
// ═══════════════════════════════════════════════════════════════

const PropiedadesPage = {
  name: 'PropiedadesPage',
  template: `
  <div class="prop-page animation-fade-in">

    <!-- HEADER + ACCIONES -->
    <div class="prop-header">
      <div class="flex items-center gap-3.5 min-w-0">
        <div class="prop-header-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
            <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
            <line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>
          </svg>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2.5 flex-wrap">
            <h1 class="text-xl font-bold text-text-primary tracking-tight">Configuración de Propiedades Físicas</h1>
            <span class="prop-status-pill" :class="{ 'is-editing': isEditing }">
              {{ isEditing ? '● Modo Edición' : 'Solo Lectura' }}
            </span>
          </div>
          <p class="text-xs text-text-secondary mt-0.5">
            Parámetros termodinámicos, referencias estándar y coeficientes del gas
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2.5 flex-wrap">
        <button @click="openPvt" class="prop-btn prop-btn-pvt" title="Abrir configuración PVT">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 2v7.31L4.6 18.7A2 2 0 0 0 6.33 21h11.34a2 2 0 0 0 1.73-2.3L14 9.31V2"/>
            <path d="M8.5 2h7"/><path d="M7 16h10"/>
          </svg>
          PVT
        </button>

        <button v-if="!isEditing" @click="isEditing = true" class="prop-btn prop-btn-edit">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
          </svg>
          Editar Propiedades
        </button>

        <template v-else>
          <button @click="cancelarEdicion" class="prop-btn prop-btn-cancel">
            Cancelar
          </button>
          <button @click="guardarPropiedades" class="prop-btn prop-btn-save">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
              <polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
            </svg>
            Guardar Cambios
          </button>
        </template>
      </div>
    </div>

    <!-- SECTION 1: Referencias de Densidad Estándar -->
    <div class="prop-card">
      <div class="prop-card-hdr">
        <div class="prop-card-title">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
          </svg>
          Referencias de Densidad Estándar
        </div>
        <span class="prop-card-sub">@ 60°F · 14.7 PSIA</span>
      </div>
      <div class="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Densidad Ref. Diluente</div>
            <div class="prop-unit">g/cm³</div>
          </div>
          <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.densidadRefDiluente" class="prop-input" />
          <div v-else class="prop-val">{{ fmtP(propiedades.densidadRefDiluente) }}</div>
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Densidad Ref. Crudo</div>
            <div class="prop-unit">g/cm³</div>
          </div>
          <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.densidadRefCrudo" class="prop-input" />
          <div v-else class="prop-val">{{ fmtP(propiedades.densidadRefCrudo) }}</div>
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Gravedad Esp. Gas</div>
            <div class="prop-unit">SG (Aire = 1.0)</div>
          </div>
          <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.gravEspGas" class="prop-input" />
          <div v-else class="prop-val">{{ fmtP(propiedades.gravEspGas) }}</div>
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Presión Atmosférica</div>
            <div class="prop-unit">PSIA</div>
          </div>
          <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.presionAtm" class="prop-input" />
          <div v-else class="prop-val">{{ fmtP(propiedades.presionAtm) }}</div>
        </div>
      </div>
    </div>

    <!-- SECTION 2: Propiedades del Gas Estándar -->
    <div class="prop-card">
      <div class="prop-card-hdr">
        <div class="prop-card-title">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>
          </svg>
          Propiedades del Gas Estándar
        </div>
        <span class="prop-card-sub">Gas Natural / Proceso</span>
      </div>
      <div class="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Constante de Gas</div>
            <div class="prop-unit">kJ / (kg·K)</div>
          </div>
          <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.constanteGas" class="prop-input" />
          <div v-else class="prop-val">{{ fmtP(propiedades.constanteGas) }}</div>
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Presión Crítica de Gas</div>
            <div class="prop-unit">PSIA</div>
          </div>
          <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.presionCriticaGas" class="prop-input" />
          <div v-else class="prop-val">{{ fmtP(propiedades.presionCriticaGas) }}</div>
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Relación Calores Específicos (k)</div>
            <div class="prop-unit">Cp / Cv</div>
          </div>
          <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.r_k_mp" class="prop-input" />
          <div v-else class="prop-val">{{ fmtP(propiedades.r_k_mp) }}</div>
        </div>
      </div>
    </div>

    <!-- ROW 3: Factor Z (7 cols) + Número de Reynolds (5 cols) -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">

      <!-- Factor de Compresibilidad del Gas Z -->
      <div class="prop-card lg:col-span-7 flex flex-col">
        <div class="prop-card-hdr">
          <div class="prop-card-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
            </svg>
            Factor de Compresibilidad del Gas Z
          </div>
          <span class="prop-card-sub">Z = {{ fmtP(propiedades.Z) }}</span>
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3.5">
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div class="prop-tile">
              <div class="flex items-center gap-2">
                <span class="prop-coef-badge">A</span>
                <span class="prop-unit">Coef. A</span>
              </div>
              <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.A" class="prop-input" />
              <div v-else class="prop-val">{{ fmtP(propiedades.A) }}</div>
            </div>
            <div class="prop-tile">
              <div class="flex items-center gap-2">
                <span class="prop-coef-badge">B</span>
                <span class="prop-unit">Coef. B</span>
              </div>
              <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.B" class="prop-input" />
              <div v-else class="prop-val">{{ fmtP(propiedades.B) }}</div>
            </div>
            <div class="prop-tile">
              <div class="flex items-center gap-2">
                <span class="prop-coef-badge">C</span>
                <span class="prop-unit">Coef. C</span>
              </div>
              <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.C" class="prop-input" />
              <div v-else class="prop-val">{{ fmtP(propiedades.C) }}</div>
            </div>
            <div class="prop-tile">
              <div class="flex items-center gap-2">
                <span class="prop-coef-badge">D</span>
                <span class="prop-unit">Coef. D</span>
              </div>
              <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.D" class="prop-input" />
              <div v-else class="prop-val">{{ fmtP(propiedades.D) }}</div>
            </div>
            <div class="prop-tile">
              <div class="flex items-center gap-2">
                <span class="prop-coef-badge">E</span>
                <span class="prop-unit">Coef. E</span>
              </div>
              <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.E" class="prop-input" />
              <div v-else class="prop-val">{{ fmtP(propiedades.E) }}</div>
            </div>
            <div class="prop-tile prop-tile-calc">
              <div class="flex items-center gap-2">
                <span class="prop-coef-badge is-z">Z</span>
                <span class="prop-unit">Calculado</span>
              </div>
              <div class="prop-val prop-val-calc">{{ fmtP(propiedades.Z) }}</div>
            </div>
          </div>

          <div class="prop-tile prop-tile-row">
            <div>
              <div class="prop-lbl">Densidad del Gas</div>
              <div class="prop-unit">kg/m³ (condición de operación)</div>
            </div>
            <div class="w-40 flex justify-end">
              <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.densidadGas" class="prop-input text-right" />
              <div v-else class="prop-val">{{ fmtP(propiedades.densidadGas) }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Número de Reynolds -->
      <div class="prop-card lg:col-span-5 flex flex-col">
        <div class="prop-card-hdr">
          <div class="prop-card-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
            </svg>
            Número de Reynolds
          </div>
          <span class="prop-card-sub">Condición de Medida</span>
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3.5">
          <div class="flex flex-col gap-3.5">
            <div class="prop-tile prop-tile-row">
              <div class="flex items-center gap-3">
                <span class="prop-coef-badge">Re</span>
                <div>
                  <div class="prop-lbl">Medidor Laminar</div>
                  <div class="prop-unit">Referencia de régimen laminar</div>
                </div>
              </div>
              <div class="w-36 flex justify-end">
                <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.laminar" class="prop-input text-right" />
                <div v-else class="prop-val">{{ fmtP(propiedades.laminar) }}</div>
              </div>
            </div>

            <div class="prop-tile prop-tile-row">
              <div class="flex items-center gap-3">
                <span class="prop-coef-badge">Re</span>
                <div>
                  <div class="prop-lbl">Medidor Wedge</div>
                  <div class="prop-unit">Referencia de régimen cuña</div>
                </div>
              </div>
              <div class="w-36 flex justify-end">
                <input v-if="isEditing" type="number" step="any" v-model.number="propiedades.wedge" class="prop-input text-right" />
                <div v-else class="prop-val">{{ fmtP(propiedades.wedge) }}</div>
              </div>
            </div>
          </div>

          <div class="prop-info-strip">
            <span class="font-bold text-accent-blue flex-shrink-0">ⓘ</span>
            <span>Valores de referencia/medida de Reynolds empleados por el SoftPLC en el cálculo de caudal.</span>
          </div>
        </div>
      </div>

    </div>

  </div>
  `,
  setup(props, { emit }) {
    const propiedades = reactive({
      densidadRefDiluente:0.0, densidadRefCrudo:0.0, gravEspGas:0.0, presionAtm:0.0,
      constanteGas:0.0, presionCriticaGas:0.0,
      A:0.0, B:0.0, C:0.0, D:0.0, E:0.0, Z:0.0,
      densidadGas:0.0, laminar:0.0, wedge:0.0, r_k_mp:0.0
    });
    const isEditing = ref(false);

    const fmtP = (val, dec=3) =>
      (val!==undefined && val!==null) ? parseFloat(val).toFixed(dec) : '0.000';

    async function cargar() {
      try {
        const r = await fetch('/api/propiedades');
        Object.assign(propiedades, await r.json());
      } catch(e) {}
    }
    async function guardarPropiedades() {
      try {
        const r = await fetch('/api/propiedades', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({...propiedades})
        });
        if (r.ok) { emit('toast','✅ Propiedades guardadas'); isEditing.value=false; cargar(); }
        else emit('toast','❌ Error al guardar','error');
      } catch(e) { emit('toast','❌ Error de red','error'); }
    }
    function cancelarEdicion() { isEditing.value=false; cargar(); }
    function openPvt() { emit('open-pvt'); }

    let timer;
    onMounted(() => {
      cargar();
      timer = setInterval(() => { if(!isEditing.value) cargar(); }, 2000);
    });
    onUnmounted(() => clearInterval(timer));

    return { propiedades, isEditing, fmtP, openPvt,
              guardarPropiedades, cancelarEdicion };
  }
}

// ═══════════════════════════════════════════════════════════════
// PVT PAGE
// ═══════════════════════════════════════════════════════════════
const PvtPage = {
  name: 'PvtPage',
  props: ['proc'],
  emits: ['back', 'toast'],
  template: `
  <div class="prop-page animation-fade-in">

    <!-- HEADER + ACCIONES -->
    <div class="prop-header">
      <div class="flex items-center gap-3.5 min-w-0 flex-wrap">
        <button @click="$emit('back')" class="prop-btn prop-btn-pvt" title="Volver a Propiedades Físicas">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
          Propiedades
        </button>
        <div class="prop-header-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 2v7.31L4.6 18.7A2 2 0 0 0 6.33 21h11.34a2 2 0 0 0 1.73-2.3L14 9.31V2"/>
            <path d="M8.5 2h7"/><path d="M7 16h10"/>
          </svg>
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2.5 flex-wrap">
            <h1 class="text-xl font-bold text-text-primary tracking-tight">Cálculos PVT y Balance de Masa</h1>
            <span class="prop-status-pill" :class="pvtMode === 0 ? 'is-calc' : 'is-editing'">
              {{ pvtMode === 0 ? '● Modo Calculada' : '● Modo Ingresada' }}
            </span>
          </div>
          <p class="text-xs text-text-secondary mt-0.5">
            Parámetros de solubilidad, factor volumétrico y comparación real vs teórico
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2.5 flex-wrap">
        <button id="b_PB_PVT"
                @click="togglePvtMode"
                :class="['prop-btn', pvtMode === 0 ? 'prop-btn-mode-calc' : 'prop-btn-mode-man']"
                title="Alternar entre modo Calculada y modo Ingresada">
          {{ pvtMode === 0 ? '⚡ Modo: Calculada' : '✎ Modo: Ingresada' }}
        </button>

        <button v-if="pvtMode === 1" @click="cargarDatos" class="prop-btn prop-btn-pvt">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>
          </svg>
          Cargar Datos PVT
        </button>

        <button @click="guardarPvtBalance()" class="prop-btn prop-btn-edit">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
            <polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
          </svg>
          Guardar en BD
        </button>
      </div>
    </div>

    <!-- SECTION 1: Cálculos de PVT -->
    <div class="prop-card">
      <div class="prop-card-hdr">
        <div class="prop-card-title">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 2v7.31L4.6 18.7A2 2 0 0 0 6.33 21h11.34a2 2 0 0 0 1.73-2.3L14 9.31V2"/>
            <path d="M8.5 2h7"/><path d="M7 16h10"/>
          </svg>
          Cálculos de PVT
        </div>
        <span class="prop-card-sub">{{ pvtMode === 0 ? 'Cálculo SoftPLC' : 'Ingreso Manual' }}</span>
      </div>
      <div class="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">Temp. Yacimiento</div>
            <div class="prop-unit">°F</div>
          </div>
          <input v-if="pvtMode === 1" type="number" step="0.1" v-model.number="pvt.tempYac" class="prop-input" />
          <div v-else class="prop-val">{{ proc?.r_T_Yac_C || 0 }}</div>
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">RSO</div>
            <div class="prop-unit">PCN/BN</div>
          </div>
          <input v-if="pvtMode === 1" type="number" step="0.01" v-model.number="pvt.rso" class="prop-input" />
          <div v-else class="prop-val">{{ proc?.r_Rso_PT || 0 }}</div>
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">BO</div>
            <div class="prop-unit">BY/BN</div>
          </div>
          <input v-if="pvtMode === 1" type="number" step="0.001" v-model.number="pvt.bo" class="prop-input" />
          <div v-else class="prop-val">{{ proc?.r_Bo_PT || proc?.r_Bo || 0 }}</div>
        </div>
      </div>
    </div>

    <!-- SECTION 2: Balance de Masa -->
    <div class="prop-card">
      <div class="prop-card-hdr">
        <div class="prop-card-title">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="3" x2="12" y2="21"/><path d="M5 7h14"/>
            <path d="M5 7l-2.5 7a2.5 2.5 0 0 0 5 0L5 7z"/><path d="M19 7l-2.5 7a2.5 2.5 0 0 0 5 0L19 7z"/>
            <line x1="8" y1="21" x2="16" y2="21"/>
          </svg>
          Balance de Masa
        </div>
        <span class="prop-card-sub">Real vs Teórico</span>
      </div>
      <div class="overflow-x-auto">
        <table class="pvt-table">
          <thead>
            <tr>
              <th class="text-left">Parámetro</th>
              <th class="text-right">Reales</th>
              <th class="text-right">Teórico</th>
              <th class="text-center">Error %</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in balanceRows" :key="row.label">
              <td class="pvt-param">{{ row.label }}</td>
              <td class="text-right">
                <input v-if="pvtMode === 1" type="number" step="0.01" v-model.number="pvt[row.key+'_real']" class="pvt-input" />
                <span v-else class="pvt-num">{{ (proc && row.real_key ? proc[row.real_key] : 0) || 0 }}</span>
              </td>
              <td class="text-right">
                <input v-if="pvtMode === 1" type="number" step="0.01" v-model.number="pvt[row.key+'_teo']" class="pvt-input" />
                <span v-else class="pvt-num">{{ (proc && row.teo_key ? proc[row.teo_key] : 0) || 0 }}</span>
              </td>
              <td class="text-center">
                <span class="pvt-err-pill"
                      :class="(() => { const e = Math.abs(parseFloat(calcError(pvtMode===1 ? pvt[row.key+'_real'] : (proc && row.real_key ? proc[row.real_key] : 0), pvtMode===1 ? pvt[row.key+'_teo'] : (proc && row.teo_key ? proc[row.teo_key] : 0))) || 0); return e <= 5 ? 'pvt-err-ok' : (e <= 15 ? 'pvt-err-warn' : 'pvt-err-high'); })()">
                  {{ calcError(pvtMode===1 ? pvt[row.key+'_real'] : (proc && row.real_key ? proc[row.real_key] : 0), pvtMode===1 ? pvt[row.key+'_teo'] : (proc && row.teo_key ? proc[row.teo_key] : 0)) }}%
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- PVT DATA MODAL -->
    <pvt-data-modal v-if="showPvtModal" :initial-rso="pvt.rso" :initial-bo="pvt.bo" @close="showPvtModal=false" @save="onPvtModalSave" />

  </div>
  `,
  setup(props, { emit }) {
    const pvt = reactive({
      tempYac: 0, rso: 0, bo: 1.0,
      apiForm_real: 0, apiForm_teo: 0,
      apiMez_real: 0, apiMez_teo: 0,
      apiDil_real: 0, apiDil_teo: 0,
      qDil_real: 0, qDil_teo: 0,
      qNet_real: 0, qNet_teo: 0,
      qNetDil_real: 0, qNetDil_teo: 0,
      qAgua_real: 0, qAgua_teo: 0,
      qTotal_real: 0, qTotal_teo: 0
    });

    const balanceRows = [
      { label: 'API Formación @60ºF', key: 'apiForm', real_key: 'r_API_formacion_BM', teo_key: 'r_API_formacion_BM' },
      { label: 'API Mezcla @60ºF', key: 'apiMez', real_key: 'r_API_2', teo_key: 'r_API_MEZCLA_TEORICO' },
      { label: 'API Diluente @60ºF', key: 'apiDil', real_key: 'r_API_1', teo_key: 'r_API_1' },
      { label: 'Q Diluente BBDL', key: 'qDil', real_key: 'r_caudal_dil_BM', teo_key: 'r_caudal_dil_BM' },
      { label: 'Q Neto BBDL', key: 'qNet', real_key: 'Q_Neto', teo_key: 'r_CAUDAL_NETO_TEORICO' },
      { label: 'Q Neto + Diluente BBDL', key: 'qNetDil', real_key: 'Q_Crudo', teo_key: 'Q_Crudo' },
      { label: 'Q Agua BBDL', key: 'qAgua', real_key: 'Q_Agua', teo_key: 'Q_Agua' },
      { label: 'Q Total BBDL', key: 'qTotal', real_key: 'Q_Liq', teo_key: 'Q_Liq' }
    ];

    const showPvtModal = ref(false);
    const pvtMode = ref(0); // 0 = Calculada, 1 = Ingresada

    function calcError(real, teo) {
      const r = parseFloat(real) || 0;
      const t = parseFloat(teo) || 0;
      if (!t || t === 0) return '0.00';
      const err = ((r - t) / t) * 100;
      return err.toFixed(2);
    }

    function cargarDatos() { showPvtModal.value = true; }

    async function loadPvtBalance() {
      try {
        const r = await fetch('/api/pvt-balance');
        const d = await r.json();
        if (d && d.ok !== false) {
          pvtMode.value = d.pvtMode ?? 0;
          pvt.tempYac = d.tempYac ?? 0;
          pvt.rso = d.rso ?? 0;
          pvt.bo = d.bo ?? 1.0;
          pvt.apiForm_real = d.apiForm_real ?? 0;
          pvt.apiForm_teo = d.apiForm_teo ?? 0;
          pvt.apiMez_real = d.apiMez_real ?? 0;
          pvt.apiMez_teo = d.apiMez_teo ?? 0;
          pvt.apiDil_real = d.apiDil_real ?? 0;
          pvt.apiDil_teo = d.apiDil_teo ?? 0;
          pvt.qDil_real = d.qDil_real ?? 0;
          pvt.qDil_teo = d.qDil_teo ?? 0;
          pvt.qNet_real = d.qNet_real ?? 0;
          pvt.qNet_teo = d.qNet_teo ?? 0;
          pvt.qNetDil_real = d.qNetDil_real ?? 0;
          pvt.qNetDil_teo = d.qNetDil_teo ?? 0;
          pvt.qAgua_real = d.qAgua_real ?? 0;
          pvt.qAgua_teo = d.qAgua_teo ?? 0;
          pvt.qTotal_real = d.qTotal_real ?? 0;
          pvt.qTotal_teo = d.qTotal_teo ?? 0;
        }
      } catch(e) {
        console.error('Error cargando datos PVT y Balance:', e);
      }
    }

    async function guardarPvtBalance(silent = false) {
      try {
        const payload = {
          pvtMode: pvtMode.value,
          ...pvt
        };
        const r = await fetch('/api/pvt-balance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (r.ok) {
          if (!silent) emit('toast', '💾 Cálculos de PVT y Balance de Masa guardados en BD');
        } else {
          if (!silent) emit('toast', '❌ Error al guardar en BD', 'error');
        }
      } catch(e) {
        if (!silent) emit('toast', '❌ Error de red al guardar en BD', 'error');
      }
    }

    async function onPvtModalSave(data) {
      pvt.rso = data.rso;
      pvt.bo = data.bo;
      await guardarPvtBalance(true);
      emit('toast', '✅ Datos PVT guardados y actualizados en BD');
    }

    async function togglePvtMode() {
      const newVal = pvtMode.value === 0 ? 1 : 0;
      pvtMode.value = newVal;
      try {
        await fetch('/api/pvt-balance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pvtMode: newVal, ...pvt })
        });
        emit('toast', newVal === 1 ? 'PVT: Modo Ingresada (1) activado y guardado' : 'PVT: Modo Calculada (0) activado y guardado');
      } catch(e) {
        emit('toast', '❌ Error al actualizar modo PVT', 'error');
      }
    }

    onMounted(() => {
      loadPvtBalance();
    });

    return {
      pvt, balanceRows, calcError, cargarDatos,
      showPvtModal, onPvtModalSave, pvtMode, togglePvtMode,
      guardarPvtBalance
    };
  }
}

// PVT DATA MODAL (Popup)
// ═══════════════════════════════════════════════════════════════
const PvtDataModal = {
  name: 'PvtDataModal',
  props: ['initialRso', 'initialBo'],
  emits: ['close', 'save'],
  template: `
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="pvt-modal-card animation-scale-in">
      <div class="prop-card-hdr">
        <div class="prop-card-title">
          <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 2v7.31L4.6 18.7A2 2 0 0 0 6.33 21h11.34a2 2 0 0 0 1.73-2.3L14 9.31V2"/>
            <path d="M8.5 2h7"/><path d="M7 16h10"/>
          </svg>
          Datos PVT
        </div>
        <button @click="$emit('close')" class="text-text-secondary hover:text-text-primary text-lg leading-none cursor-pointer bg-transparent border-0" title="Cerrar">✕</button>
      </div>
      <div class="p-5 flex flex-col gap-3.5">
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">RSO</div>
            <div class="prop-unit">PCN/BN</div>
          </div>
          <input type="number" step="0.01" v-model.number="form.rso" class="prop-input" />
        </div>
        <div class="prop-tile">
          <div>
            <div class="prop-lbl">BO</div>
            <div class="prop-unit">BY/BN</div>
          </div>
          <input type="number" step="0.001" v-model.number="form.bo" class="prop-input" />
        </div>
        <div class="flex justify-end gap-2.5 pt-2">
          <button @click="$emit('close')" class="prop-btn prop-btn-cancel">
            Cancelar
          </button>
          <button @click="save" class="prop-btn prop-btn-edit">
            Guardar PVT
          </button>
        </div>
      </div>
    </div>
  </div>
  `,
  setup(props, { emit }) {
    const form = reactive({
      rso: props.initialRso ?? 0.0,
      bo: props.initialBo ?? 1.0
    });

    watch(() => [props.initialRso, props.initialBo], ([newRso, newBo]) => {
      if (newRso !== undefined) form.rso = newRso;
      if (newBo !== undefined) form.bo = newBo;
    });

    function save() {
      emit('save', { ...form });
      emit('close');
    }
    return { form, save };
  }
}

// ═══════════════════════════════════════════════════════════════
// DAQ CONFIG PAGE — Monitor y configuración Modbus RTU en vivo
// ═══════════════════════════════════════════════════════════════
const DaqConfigPage = {
  name: 'DaqConfigPage',
  template: `
  <div class="p-4 flex flex-col gap-4">

    <!-- Header -->
    <div class="flex items-center justify-between flex-wrap gap-3">
      <div>
        <h1 class="text-xl font-bold text-text-primary tracking-wide">📡 Configuración Modbus / DAQ</h1>
        <p class="text-xs text-text-secondary mt-0.5">Lectura en tiempo real de canales AI y configuración de mapeo</p>
      </div>
      <div class="flex gap-2 flex-wrap">
        <button @click="forceReconnect"
                :disabled="reconnecting"
                :class="['px-3 py-1.5 text-text-primary text-xs font-bold rounded transition-all',
                          reconnecting ? 'bg-gray-600 cursor-wait' : 'bg-accent-blue hover:brightness-110']">
          {{ reconnecting ? '⏳ Reconectando...' : '🔄 Forzar Reconexión' }}
        </button>
        <button @click="testConnection"
                :disabled="testingPort"
                class="px-3 py-1.5 bg-purple-700 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold rounded transition-all">
          {{ testingPort ? '⏳ Probando COM...' : '🔌 Probar Puerto COM' }}
        </button>
        <button @click="loadLive"
                class="px-3 py-1.5 bg-gray-700 hover:brightness-110 text-white text-xs font-bold rounded transition-all">
          ↻ Leer Estado
        </button>
        <button @click="saveConnection"
                class="px-3 py-1.5 bg-accent-green hover:brightness-110 text-white text-xs font-bold rounded transition-all">
          💾 Guardar Conexión
        </button>
        <button @click="rebootDaq"
                :disabled="rebooting"
                class="px-3 py-1.5 bg-accent-red hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold rounded transition-all">
          ⚡ Reiniciar DAQ (M-7026)
        </button>
      </div>
    </div>

    <!-- Estado de conexión + parámetros RTU -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

      <!-- Card estado -->
      <div class="bg-bg-card border rounded-xl p-4 flex flex-col gap-3"
           :style="{borderColor: live.connected ? '#27a766' : '#e55353'}">
        <div class="flex items-center gap-3">
          <!-- Indicador pulsante -->
          <span class="relative flex h-6 w-6 items-center justify-center flex-shrink-0">
            <span v-if="live.connected"
                  class="animate-ping absolute inline-flex h-4 w-4 rounded-full opacity-50"
                  style="background:#27a766"></span>
            <span class="relative inline-flex rounded-full h-4 w-4"
                  :style="{background: live.connected ? '#27a766' : '#e55353'}"></span>
          </span>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-bold text-text-primary">
              {{ live.port_open ? ('✅ Puerto ' + (live.port || '') + ' Conectado (Abierto OK)') : '🔴 Puerto ' + (live.port || 'COM') + ' Desconectado' }}
            </div>
            <div class="text-xs mt-0.5 font-semibold"
                 :class="live.slave_responding ? 'text-green-400' : (live.port_open ? 'text-yellow-400' : 'text-red-400')">
              {{ live.slave_responding
                  ? ('🟢 Slave ID ' + live.slave_id + ' respondiendo datos en canales configurados')
                  : (live.port_open
                      ? ('🟡 Puerto COM abierto — Sin respuesta de registros en Slave ID ' + live.slave_id)
                      : '⚪ Sin comunicación serial') }}
            </div>
            <div class="text-xs text-text-secondary">
              Última lectura: {{ live.ts || '--' }}
              <span v-if="live.data_age_s > 1" class="ml-2" :class="live.stale ? 'text-yellow-400' : 'text-text-secondary'">
                (hace {{ live.data_age_s }} s)
              </span>
            </div>
            <!-- Mensaje de error -->
            <div v-if="(!live.connected || !live.slave_responding) && live.last_error"
                 class="text-xs text-red-400 mt-0.5 truncate" :title="live.last_error">
              ⚠ {{ live.last_error }}
            </div>
            <!-- Contador de reintento -->
            <div v-if="!live.connected && live.retry_in_s > 0"
                 class="text-xs text-yellow-400 mt-0.5">
              🔁 Reintentando en {{ live.retry_in_s }} s
            </div>
            <div v-if="!live.connected && live.retry_in_s === 0"
                 class="text-xs text-blue-400 mt-0.5 animate-pulse">
              ⏳ Intentando conectar...
            </div>
          </div>
          <span v-if="live.simulating"
                class="ml-auto px-2 py-0.5 text-xs font-bold rounded bg-yellow-700 text-yellow-200 flex-shrink-0">
            ⚡ SIM
          </span>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="bg-bg-primary rounded-lg p-2">
            <div class="text-xs text-text-secondary">Puerto</div>
            <div class="text-sm font-mono font-bold text-accent-yellow">{{ live.port || '--' }}</div>
          </div>
          <div class="bg-bg-primary rounded-lg p-2">
            <div class="text-xs text-text-secondary">Baudrate</div>
            <div class="text-sm font-mono font-bold text-accent-yellow">{{ live.baudrate || '--' }}</div>
          </div>
          <div class="bg-bg-primary rounded-lg p-2">
            <div class="text-xs text-text-secondary">Slave ID</div>
            <div class="text-sm font-mono font-bold text-accent-yellow">{{ live.slave_id ?? '--' }}</div>
          </div>
        </div>
      </div>

      <!-- Card edición de conexión -->
      <div class="bg-bg-card border border-border rounded-xl p-4 flex flex-col gap-3">
        <div class="text-sm font-bold text-text-primary mb-1">⚙️ Parámetros de Conexión RTU</div>
        <div class="grid grid-cols-3 gap-3">
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-secondary">Puerto</label>
            <input v-model="connForm.port" placeholder="COM3"
                   class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-secondary">Baudrate</label>
            <select v-model.number="connForm.baudrate"
                    class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
              <option>1200</option><option>2400</option><option>4800</option>
              <option>9600</option><option>19200</option><option>38400</option>
              <option>57600</option><option>115200</option>
            </select>
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-secondary">Slave ID</label>
            <input v-model.number="connForm.slave_id" type="number" min="1" max="247"
                   class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2 text-xs text-text-secondary mt-1">
          <span>Paridad: N, 8, 1</span>
          <span>Protocolo: Modbus RTU</span>
          <span>Formato: Engineering ×1000</span>
        </div>
      </div>
    </div>

    <!-- Canales AI en tiempo real -->
    <div class="bg-bg-card border border-border rounded-xl overflow-hidden">
      <div class="px-4 py-3 border-b border-border flex items-center justify-between">
        <span class="text-sm font-bold text-text-primary">📥 Canales de Entrada Analógica (AI) — Lectura en Vivo</span>
        <span class="text-xs text-text-secondary font-mono">Actualización: cada 500 ms</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-border bg-bg-primary">
              <th class="px-3 py-2 text-left text-text-secondary font-semibold w-40">Variable V (fija)</th>
              <th class="px-3 py-2 text-left text-text-secondary font-semibold">Descripción / Instrumento</th>
              <th class="px-3 py-2 text-center text-text-secondary font-semibold w-32">Address Canal Modbus</th>
              <th class="px-3 py-2 text-right text-text-secondary font-semibold w-24">Raw (xescala)</th>
              <th class="px-3 py-2 text-right text-text-secondary font-semibold w-28">Valor [mA]</th>
              <th class="px-3 py-2 text-center text-text-secondary font-semibold w-20">Estado</th>
              <th class="px-3 py-2 text-center text-text-secondary font-semibold w-20">Escala</th>
              <!-- Columnas nuevas de escalamiento -->
              <th class="px-2 py-2 text-center text-text-secondary font-semibold w-20">mA min</th>
              <th class="px-2 py-2 text-center text-text-secondary font-semibold w-20">mA max</th>
              <th class="px-2 py-2 text-center text-text-secondary font-semibold w-20">EU min</th>
              <th class="px-2 py-2 text-center text-text-secondary font-semibold w-20">EU max</th>
              <th class="px-3 py-2 text-left text-text-secondary font-semibold">Variable vinculada</th>
              <th class="px-3 py-2 text-center text-text-secondary font-semibold w-16">Editar</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ch in mergedChannels" :key="ch.var"
                class="border-b border-border hover:bg-text-primary/5 transition-colors"
                :class="[!ch.enabled ? 'opacity-40' : ch.open_wire ? 'opacity-50' : '']">
              <!-- Variable V (fija) -->
              <td class="px-3 py-2">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0e271a] border border-[#1b5e20] text-xs font-mono font-bold text-accent-green">
                  🔒 {{ ch.var }}
                </span>
              </td>
              <!-- Descripción / Instrumento -->
              <td class="px-3 py-2">
                <span v-if="editingCh === ch.var">
                  <input v-model="editForms[ch.var].description"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1 w-full outline-none focus:border-accent-blue" />
                </span>
                <span v-else class="text-text-primary font-medium">{{ ch.desc || '—' }}</span>
              </td>
              <!-- Address Canal Modbus (editable 0-5) -->
              <td class="px-3 py-2 text-center">
                <span v-if="editingCh === ch.var">
                  <select v-model.number="editForms[ch.var].modbus_addr"
                          class="bg-bg-primary border border-border text-text-primary text-xs rounded px-1.5 py-1 outline-none focus:border-accent-blue font-mono">
                    <option v-for="num in [0,1,2,3,4,5]" :key="num" :value="num">
                      CH:{{ String(num).padStart(2,'0') }} (addr {{ num }})
                    </option>
                  </select>
                </span>
                <span v-else class="flex flex-col items-center justify-center font-mono leading-tight">
                  <span class="text-accent-yellow font-bold">CH:{{ String(ch.modbus_addr).padStart(2,'0') }}</span>
                  <span class="text-[10px] text-text-secondary">addr {{ ch.modbus_addr }}</span>
                </span>
              </td>
              <!-- Raw (xescala) -->
              <td class="px-3 py-2 text-right font-mono">
                <span :class="ch.open_wire ? 'text-red-400' : 'text-text-secondary'">{{ ch.raw ?? '—' }}</span>
              </td>
              <!-- Valor [mA] -->
              <td class="px-3 py-2 text-right">
                <!-- barra mA 4-20 -->
                <div v-if="!ch.open_wire" class="flex items-center gap-2 justify-end">
                  <div class="w-16 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <div class="h-full rounded-full transition-all duration-300"
                         :style="{
                           width: maPercent(ch.ma)+'%',
                           background: maColor(ch.ma)
                         }"></div>
                  </div>
                  <span class="font-mono font-bold w-14 text-right"
                        :style="{color: maColor(ch.ma)}">{{ fmt(ch.ma) }} mA</span>
                </div>
                <span v-else class="text-red-400 font-mono">OPEN WIRE</span>
              </td>
              <!-- Estado -->
              <td class="px-3 py-2 text-center">
                <div class="flex flex-col items-center gap-1">
                  <span v-if="!ch.enabled"
                        class="px-2 py-0.5 text-[10px] font-bold rounded bg-gray-800 text-text-secondary w-full max-w-[80px]">DESHABILITADO</span>
                  <span v-else-if="ch.open_wire"
                        class="px-2 py-0.5 text-[10px] font-bold rounded bg-red-900/60 text-red-300 w-full max-w-[80px]">SIN SEÑAL</span>
                  <span v-else
                        class="px-2 py-0.5 text-[10px] font-bold rounded bg-green-900/60 text-green-300 w-full max-w-[80px]">OK</span>
                  
                  <button @click="toggleCh(ch)"
                          :class="ch.enabled ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-accent-green hover:bg-green-500 text-white'"
                          class="px-2 py-0.5 text-[10px] font-bold rounded transition-all w-full max-w-[80px]">
                    {{ ch.enabled ? 'Deshabilitar' : 'Habilitar' }}
                  </button>
                </div>
              </td>
              <!-- Escala -->
              <td class="px-3 py-2 text-center font-mono">
                <span v-if="editingCh === ch.var">
                  <input v-model.number="editForms[ch.var].scale" type="number" step="1"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1 w-20 outline-none focus:border-accent-blue font-mono text-center" />
                </span>
                <span v-else class="text-text-secondary font-mono">{{ ch.scale ?? 1000 }}</span>
              </td>
              <!-- mA min -->
              <td class="px-2 py-2 text-center">
                <span v-if="editingCh === ch.var">
                  <input v-model.number="editForms[ch.var].ma_min" type="number" step="0.1"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-1.5 py-1 w-16 outline-none focus:border-accent-blue font-mono text-center" />
                </span>
                <span v-else class="font-mono text-text-secondary text-xs">{{ ch.ma_min ?? 4 }} mA</span>
              </td>
              <!-- mA max -->
              <td class="px-2 py-2 text-center">
                <span v-if="editingCh === ch.var">
                  <input v-model.number="editForms[ch.var].ma_max" type="number" step="0.1"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-1.5 py-1 w-16 outline-none focus:border-accent-blue font-mono text-center" />
                </span>
                <span v-else class="font-mono text-text-secondary text-xs">{{ ch.ma_max ?? 20 }} mA</span>
              </td>
              <!-- EU min -->
              <td class="px-2 py-2 text-center">
                <span v-if="editingCh === ch.var">
                  <input v-model.number="editForms[ch.var].eu_inst_min" type="number" step="any"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-1.5 py-1 w-16 outline-none focus:border-accent-blue font-mono text-center" />
                </span>
                <span v-else class="font-mono text-accent-yellow text-xs">{{ ch.eu_inst_min ?? 0 }}</span>
              </td>
              <!-- EU max -->
              <td class="px-2 py-2 text-center">
                <span v-if="editingCh === ch.var">
                  <input v-model.number="editForms[ch.var].eu_inst_max" type="number" step="any"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-1.5 py-1 w-16 outline-none focus:border-accent-blue font-mono text-center" />
                </span>
                <span v-else class="font-mono text-accent-yellow text-xs">{{ ch.eu_inst_max ?? 100 }}</span>
              </td>
              <!-- Variable vinculada -->
              <td class="px-3 py-2">
                <span v-if="editingCh === ch.var">
                  <div class="flex flex-col gap-1">
                    <input v-model="aiPvFilter" placeholder="🔍 Filtrar..."
                           class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-0.5 w-full outline-none focus:border-accent-blue" />
                    <select v-model="editForms[ch.var].mapped_var"
                            class="bg-bg-card border border-blue-500 text-text-primary text-xs rounded px-2 py-1 w-full outline-none focus:border-accent-blue font-mono">
                      <option value="">— Sin vincular —</option>
                      <option v-for="pv in aiPvFiltered" :key="pv.var_name" :value="pv.var_name">
                        {{ pv.var_name }} — {{ pv.label || '' }}{{ pv.tag ? ' [' + pv.tag + ']' : '' }}
                      </option>
                    </select>
                  </div>
                </span>
                <span v-else-if="ch.mapped_var"
                      class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-950/40 border border-blue-700 text-blue-300 text-xs font-mono">
                  🔗 {{ ch.mapped_var }}
                </span>
                <span v-else class="text-text-secondary text-xs italic">Sin vincular</span>
              </td>
              <!-- Editar -->
              <td class="px-3 py-2 text-center">
                <button v-if="editingCh !== ch.var"
                        @click="startEdit(ch)"
                        class="px-2 py-0.5 text-xs bg-accent-blue hover:brightness-110 text-white rounded transition-all">✏️</button>
                <div v-else class="flex gap-1 justify-center">
                  <button @click="saveCh(ch)"
                          class="px-2 py-0.5 text-xs bg-accent-green hover:brightness-110 text-white rounded">✓</button>
                  <button @click="editingCh = null"
                          class="px-2 py-0.5 text-xs bg-gray-600 hover:brightness-110 text-text-primary rounded">✕</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Salidas analógicas (AO) - Monitoreo en tiempo real -->
    <div class="bg-bg-card border border-border rounded-xl overflow-hidden">
      <div class="px-4 py-3 border-b border-border">
        <span class="text-sm font-bold text-text-primary">📤 Canales de Salida Analógica (AO) — Control de Válvulas</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-bg-primary text-text-secondary border-b border-border text-[11px] uppercase tracking-wider">
              <th class="px-3 py-2 font-semibold">Variable / Descripción</th>
              <th class="px-3 py-2 font-semibold text-center">Físico / Modbus</th>
              <th class="px-3 py-2 font-semibold text-center">Scale Min/Max</th>
              <th class="px-3 py-2 font-semibold text-right">Raw (mA)</th>
              <th class="px-3 py-2 font-semibold text-right">Apertura %</th>
              <th class="px-3 py-2 font-semibold text-center">Acción</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-700/50">
            <tr v-for="ao in mergedAoChannels" :key="ao.var"
                class="hover:bg-gray-800/30 transition-colors"
                :class="{'opacity-50': !ao.enabled}">
              <!-- Nombre y descripción -->
              <td class="px-3 py-2">
                <div class="font-mono font-bold text-accent-yellow">{{ ao.var }}</div>
                <div v-if="editingCh === ao.var" class="mt-1">
                  <input v-model="editForms[ao.var].description"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1 w-full outline-none focus:border-accent-blue"
                         placeholder="Descripción corta" />
                </div>
                <div v-else class="text-xs text-text-secondary truncate w-48">{{ ao.desc }}</div>
              </td>
              <!-- Hardware / Modbus Addr -->
              <td class="px-3 py-2 text-center">
                <span v-if="editingCh === ao.var">
                  <input v-model.number="editForms[ao.var].modbus_addr" type="number" min="0" max="255"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1 w-16 outline-none focus:border-accent-blue font-mono text-center" title="Modbus Addr" />
                </span>
                <span v-else class="flex flex-col items-center justify-center font-mono leading-tight">
                  <span class="text-accent-yellow font-bold">CH:{{ String(ao.channel_addr).padStart(2,'0') }}</span>
                  <span class="text-[10px] text-text-secondary">addr {{ ao.modbus_addr }}</span>
                </span>
              </td>
              <!-- Escala Min/Max -->
              <td class="px-3 py-2 text-center font-mono">
                <span v-if="editingCh === ao.var" class="flex flex-col gap-1 items-center">
                  <input v-model.number="editForms[ao.var].scale_min" type="number" step="1"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-1 py-1 w-16 outline-none focus:border-accent-blue font-mono text-center" title="Scale Min" />
                  <input v-model.number="editForms[ao.var].scale_max" type="number" step="1"
                         class="bg-bg-primary border border-border text-text-primary text-xs rounded px-1 py-1 w-16 outline-none focus:border-accent-blue font-mono text-center" title="Scale Max" />
                </span>
                <span v-else class="text-text-secondary font-mono text-xs">{{ ao.scale_min }} - {{ ao.scale_max }}</span>
              </td>
              <!-- Raw (mA) -->
              <td class="px-3 py-2 text-right font-mono">
                <span class="text-accent-green font-bold">{{ ao.val_raw !== undefined && ao.val_raw !== null ? ao.val_raw.toFixed(0) : '4000' }}</span>
                <div class="text-[10px] text-text-secondary mt-0.5">{{ ao.val_ma !== undefined && ao.val_ma !== null ? ao.val_ma.toFixed(2) + ' mA' : 'Raw' }}</div>
                <div v-if="ao.tx_ok === true" class="text-[10px] text-green-400 font-sans mt-0.5">✅ Enviado ({{ ao.tx_ts }})</div>
                <div v-else-if="ao.tx_ok === false" class="text-[10px] text-red-400 font-sans mt-0.5" :title="ao.tx_error">⚠️ Sin resp. Modbus</div>
              </td>
              <!-- Apertura % -->
              <td class="px-3 py-2 text-right">
                <div class="flex flex-col items-end gap-1">
                  <span class="font-mono text-accent-blue font-bold">{{ ao.val_eu !== undefined && ao.val_eu !== null ? ao.val_eu.toFixed(1) : '0.0' }}%</span>
                  <div class="w-16 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <div class="h-full bg-accent-blue rounded-full transition-all duration-300"
                         :style="{width: Math.min(100, Math.max(0, ao.val_eu || 0)) + '%'}"></div>
                  </div>
                </div>
              </td>
              <!-- Editar -->
              <td class="px-3 py-2 text-center">
                <button v-if="editingCh !== ao.var"
                        @click="startEditAo(ao)"
                        class="px-2 py-0.5 text-xs bg-accent-blue hover:brightness-110 text-white rounded transition-all">✏️</button>
                <div v-else class="flex flex-col gap-1 items-center">
                  <button @click="saveAoCh(ao)"
                          class="px-2 py-0.5 w-full text-xs bg-accent-green hover:brightness-110 text-white rounded">✓</button>
                  <button @click="editingCh = null"
                          class="px-2 py-0.5 w-full text-xs bg-gray-600 hover:brightness-110 text-text-primary rounded">✕</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Salidas digitales (DO) -->
    <div class="bg-bg-card border border-border rounded-xl overflow-hidden">
      <div class="px-4 py-3 border-b border-border">
        <span class="text-sm font-bold text-text-primary">🔌 Salidas Digitales (DO) — No en uso actualmente</span>
      </div>
      <div class="grid grid-cols-3 gap-3 p-4">
        <div v-for="i in 3" :key="i"
             class="bg-bg-primary rounded-lg p-3 border border-border opacity-50 flex items-center gap-2">
          <span class="w-3 h-3 rounded-full bg-gray-600"></span>
          <span class="text-xs text-text-secondary">DO:0{{ i-1 }} — Sin asignar</span>
        </div>
      </div>
    </div>

    <!-- Toast interno -->
    <transition name="fade">
      <div v-if="toast.show"
           class="fixed bottom-6 right-6 px-4 py-2 rounded-lg text-sm font-bold shadow-xl z-50"
           :class="toast.ok ? 'bg-accent-green text-white' : 'bg-accent-red text-white'">
        {{ toast.msg }}
      </div>
    </transition>
  </div>`,

  setup() {
    const live = reactive({
      connected: false, port_open: false, slave_responding: false, port: 'COM3', baudrate: 9600, slave_id: 1,
      simulating: false, channels: [], ts: '--',
      last_error: '', retry_in_s: 0, stale: false, data_age_s: 0,
      ao_channels: [
        { ch: 0, desc: 'LCV-01 Válvula Nivel', addr: 20, var: 'fb_LEVEL_PID_r_CVEU', val_eu: 0, val_raw: 4000 },
        { ch: 1, desc: 'PCV-01 Válvula Presión', addr: 21, var: 'fb_PRESS_PID_r_CVEU', val_eu: 0, val_raw: 4000 }
      ]
    });
    const connForm = reactive({ port: 'COM3', baudrate: 9600, slave_id: 1 });
    const dbConfig = ref([]);
    const dbAoConfig = ref([]);
    const editingCh = ref(null);
    const editForms = reactive({});
    const toast = reactive({ show: false, ok: true, msg: '' });
    const reconnecting = ref(false);

    // Variables de proceso para el selector "Variable vinculada" en canales AI
    const aiPvList   = ref([]);   // lista completa de process vars
    const aiPvFilter = ref('');   // filtro de texto
    const sclMap     = ref({});   // { v_name → scl_tag }

    const aiPvFiltered = computed(() => {
      const q = aiPvFilter.value.toLowerCase();
      return aiPvList.value.filter(p =>
        !q ||
        p.var_name.toLowerCase().includes(q) ||
        (p.label || '').toLowerCase().includes(q) ||
        (p.tag   || '').toLowerCase().includes(q)
      );
    });

    // Flag: el usuario editó connForm y no ha guardado aun
    // (variable JS simple, no necesita ser reactiva)
    let _connFormDirty = false;
    // Marcar como dirty cuando el usuario toca cualquier campo del form
    watch(connForm, () => { _connFormDirty = true; }, { deep: true, flush: 'sync' });

    // Mezcla datos en vivo + config BD en una sola lista de 6 canales ordenada por channel_addr (0-5)
    const mergedChannels = computed(() => {
      const dbByVar = {};
      dbConfig.value.forEach(c => { dbByVar[c.v_name] = c; });

      const sortedDbConfig = [...dbConfig.value].sort((a, b) => a.channel_addr - b.channel_addr);
      
      const fixedVars = sortedDbConfig.length > 0 
        ? sortedDbConfig.map(c => c.v_name)
        : [
            'r_Local_2_I_Ch0Data',
            'r_Local_2_I_Ch1Data',
            'r_Local_2_I_Ch2Data',
            'r_Local_2_I_Ch3Data',
            'r_Local_4_I_Ch0Data',
            'r_Local_4_I_Ch1Data'
          ];

      return fixedVars.map((varName, index) => {
        const dbCh = dbByVar[varName] || {};
        const liveCh = (live.channels || []).find(ch => ch.var === varName) || {};

        return {
          var: varName,
          channel_addr: dbCh.channel_addr !== undefined ? dbCh.channel_addr : index,
          desc: dbCh.description || liveCh.desc || '',
          modbus_addr: dbCh.modbus_addr !== undefined ? dbCh.modbus_addr : (liveCh.ch !== undefined ? liveCh.ch : index),
          scale: dbCh.scale || liveCh.scale || 1000,
          raw: liveCh.raw !== undefined ? liveCh.raw : null,
          ma: liveCh.ma !== undefined ? liveCh.ma : null,
          open_wire: liveCh.open_wire !== undefined ? liveCh.open_wire : true,
          enabled: dbCh.enabled !== undefined ? dbCh.enabled : 1,
          // ─ Campos de escalamiento nuevos ─
          ma_min:      dbCh.ma_min      !== undefined ? dbCh.ma_min      : 4.0,
          ma_max:      dbCh.ma_max      !== undefined ? dbCh.ma_max      : 20.0,
          eu_inst_min: dbCh.eu_inst_min !== undefined ? dbCh.eu_inst_min : 0.0,
          eu_inst_max: dbCh.eu_inst_max !== undefined ? dbCh.eu_inst_max : 100.0,
          mapped_var:  dbCh.mapped_var  || '',
          scl_tag:     dbCh.scl_tag     || '',
        };
      });
    });

    // Mezcla datos en vivo + config AO BD
    const mergedAoChannels = computed(() => {
      const dbByVar = {};
      dbAoConfig.value.forEach(c => { dbByVar[c.v_name] = c; });

      const sortedDbConfig = [...dbAoConfig.value].sort((a, b) => a.channel_addr - b.channel_addr);
      
      const fixedVars = sortedDbConfig.length > 0 
        ? sortedDbConfig.map(c => c.v_name)
        : [
            'r_Local_2_O_Ch0Data',
            'r_Local_2_O_Ch1Data'
          ];

      return fixedVars.map((varName, index) => {
        const dbCh = dbByVar[varName] || {};
        const liveCh = (live.ao_channels || []).find(ch => ch.var === varName) || {};

        return {
          var: varName,
          channel_addr: dbCh.channel_addr !== undefined ? dbCh.channel_addr : index,
          desc: dbCh.description || liveCh.desc || '',
          modbus_addr: dbCh.modbus_addr !== undefined ? dbCh.modbus_addr : (liveCh.ch !== undefined ? liveCh.ch : index),
          scale_min: dbCh.scale_min !== undefined ? dbCh.scale_min : 4000,
          scale_max: dbCh.scale_max !== undefined ? dbCh.scale_max : 20000,
          enabled: dbCh.enabled !== undefined ? dbCh.enabled : 1,
          val_eu: liveCh.val_eu,
          val_raw: liveCh.val_raw,
          val_ma: liveCh.val_ma,
          tx_ok: liveCh.tx_ok,
          tx_error: liveCh.tx_error,
          tx_ts: liveCh.tx_ts
        };
      });
    });

    function showToast(msg, ok = true) {
      toast.msg = msg; toast.ok = ok; toast.show = true;
      setTimeout(() => { toast.show = false; }, 2500);
    }

    async function loadLive() {
      try {
        const d = await (await fetch('/api/daq/live')).json();
        live.connected = d.connected;
        live.port_open = d.port_open ?? d.connected;
        live.slave_responding = d.slave_responding ?? false;
        live.simulating = d.simulating;
        live.channels = d.channels;
        live.ao_channels = d.ao_channels || live.ao_channels;
        live.ts = d.ts;
        live.last_error = d.last_error || '';
        live.retry_in_s = d.retry_in_s ?? 0;
        live.stale = d.stale ?? false;
        live.data_age_s = d.data_age_s ?? 0;
        if (!_connFormDirty) {
          live.port = d.port;
          live.baudrate = d.baudrate;
          live.slave_id = d.slave_id;
          connForm.port = d.port;
          connForm.baudrate = d.baudrate;
          connForm.slave_id = d.slave_id;
        }
      } catch (e) { console.error('DAQ live error:', e); }
    }

    async function loadDbConfig() {
      try {
        const d = await (await fetch('/api/daq/config')).json();
        dbConfig.value = d;
      } catch (e) { }
    }

    async function loadDbAoConfig() {
      try {
        const d = await (await fetch('/api/daq/ao_config')).json();
        dbAoConfig.value = d;
      } catch (e) { }
    }

    async function loadConnConfig() {
      try {
        const d = await (await fetch('/api/daq/connection')).json();
        connForm.port = d.port || 'COM3';
        connForm.baudrate = d.baudrate || 9600;
        connForm.slave_id = d.slave_id || 1;
        _connFormDirty = false;
      } catch (e) { }
    }

    async function saveConnection() {
      try {
        const r = await fetch('/api/daq/connection', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(connForm),
        });
        if (r.ok) {
          _connFormDirty = false;
          showToast('✅ Parámetros guardados en BD — reconectando...');
          await loadLive();
        } else showToast('❌ Error al guardar', false);
      } catch (e) { showToast('❌ Error de red', false); }
    }

    async function forceReconnect() {
      reconnecting.value = true;
      try {
        await fetch('/api/daq/connection', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(connForm),
        });
        showToast('🔄 Forzando reconexión...');
        await new Promise(res => setTimeout(res, 1500));
        await loadLive();
      } catch (e) {
        showToast('❌ Error al reconectar', false);
      } finally {
        reconnecting.value = false;
      }
    }

    const rebooting = ref(false);

    const testingPort = ref(false);

    async function testConnection() {
      testingPort.value = true;
      try {
        const r = await fetch('/api/daq/test', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(connForm),
        });
        const d = await r.json();
        showToast(d.message || (d.port_open ? '✅ Puerto COM abierto' : '❌ Error en puerto COM'), !!d.port_open);
        await loadLive();
      } catch (e) {
        showToast('❌ Error de red al probar puerto COM', false);
      } finally {
        testingPort.value = false;
      }
    }

    async function rebootDaq() {
      if (!confirm("¿Está seguro de que desea reiniciar la conexión con la DAQ M-7026?\nEsto liberará el puerto COM y reconectará inmediatamente.")) {
        return;
      }
      rebooting.value = true;
      showToast("⏳ Enviando comando de reinicio...");
      try {
        const r = await fetch('/api/daq/reboot', { method: 'POST' });
        const d = await r.json();
        if (r.ok && d.ok) {
          showToast("⚡ " + d.message);
          await loadLive();
        } else {
          showToast("❌ Error: " + (d.error || "No se pudo reiniciar"), false);
        }
      } catch (e) {
        showToast("❌ Error de red al conectar con el servidor", false);
      } finally {
        rebooting.value = false;
      }
    }

    function startEdit(ch) {
      editingCh.value = ch.var;
      // Auto-obtener scl_tag desde el mapa cargado, o usar el que ya tiene el canal
      const autoSclTag = sclMap.value[ch.var] || ch.scl_tag || '';
      editForms[ch.var] = {
        description: ch.desc || '',
        modbus_addr: ch.modbus_addr,
        scale:       ch.scale || 1000,
        // Campos de escalamiento completo
        ma_min:      ch.ma_min      !== undefined ? ch.ma_min      : 4.0,
        ma_max:      ch.ma_max      !== undefined ? ch.ma_max      : 20.0,
        eu_inst_min: ch.eu_inst_min !== undefined ? ch.eu_inst_min : 0.0,
        eu_inst_max: ch.eu_inst_max !== undefined ? ch.eu_inst_max : 100.0,
        mapped_var:  ch.mapped_var  || '',
        scl_tag:     autoSclTag,
      };
    }

    async function saveCh(ch) {
      const f = editForms[ch.var];
      try {
        const r = await fetch('/api/daq/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channel_addr: ch.channel_addr,
            v_name:       ch.var,
            description:  f.description,
            scale:        f.scale,
            modbus_addr:  f.modbus_addr,
            enabled:      ch.enabled,
            // Escalamiento completo
            ma_min:       parseFloat(f.ma_min)      || 4.0,
            ma_max:       parseFloat(f.ma_max)      || 20.0,
            eu_inst_min:  parseFloat(f.eu_inst_min) || 0.0,
            eu_inst_max:  parseFloat(f.eu_inst_max) || 100.0,
            mapped_var:   f.mapped_var || null,
            scl_tag:      f.scl_tag    || null,
          }),
        });
        if (r.ok) {
          const resJson = await r.json();
          if (resJson.message) showToast(`ℹ️ ${resJson.message}`);
          else showToast(`✅ ${ch.var} guardado`);
          editingCh.value = null;
          await loadDbConfig();
        } else showToast('❌ Error al guardar', false);
      } catch (e) { showToast('❌ Error de red', false); }
    }

    async function toggleCh(ch) {
      try {
        const newEnabled = !ch.enabled;
        const r = await fetch('/api/daq/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channel_addr: ch.channel_addr,
            v_name: ch.var,
            description: ch.desc,
            scale: ch.scale,
            modbus_addr: ch.modbus_addr,
            enabled: newEnabled
          }),
        });
        if (r.ok) {
          const resJson = await r.json();
          if (resJson.message) showToast(`ℹ️ ${resJson.message}`);
          else showToast(newEnabled ? `✅ ${ch.var} habilitado` : `⏸️ ${ch.var} deshabilitado`);
          await loadDbConfig();
        } else showToast('❌ Error al cambiar estado', false);
      } catch (e) { showToast('❌ Error de red', false); }
    }

    function startEditAo(ch) {
      editingCh.value = ch.var;
      editForms[ch.var] = {
        description: ch.desc || '',
        modbus_addr: ch.modbus_addr,
        scale_min: ch.scale_min || 4000,
        scale_max: ch.scale_max || 20000,
      };
    }

    async function saveAoCh(ch) {
      const f = editForms[ch.var];
      try {
        const r = await fetch('/api/daq/ao_config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channel_addr: ch.channel_addr,
            v_name: ch.var,
            description: f.description,
            scale_min: f.scale_min,
            scale_max: f.scale_max,
            modbus_addr: f.modbus_addr,
          }),
        });
        if (r.ok) {
          showToast(`✅ ${ch.var} guardado`);
          editingCh.value = null;
          await loadDbAoConfig();
        } else showToast('❌ Error al guardar', false);
      } catch (e) { showToast('❌ Error de red', false); }
    }

    const fmt = v => v !== null && v !== undefined ? parseFloat(v).toFixed(3) : '—';

    function maPercent(ma) {
      if (ma === null || ma === undefined) return 0;
      return Math.min(100, Math.max(0, ((ma - 4) / 16) * 100));
    }

    function maColor(ma) {
      if (ma === null || ma === undefined) return '#6b7280';
      const pct = maPercent(ma);
      if (pct < 5) return '#e55353';
      if (pct > 95) return '#e55353';
      return '#27a766';
    }

    async function loadAiProcessVars() {
      try {
        const r = await fetch('/api/modbus_rtu/process_vars?scope=map');
        aiPvList.value = await r.json();
      } catch (e) { aiPvList.value = []; }
    }

    async function loadSclMap() {
      try {
        const r = await fetch('/api/daq/scl_map');
        sclMap.value = await r.json();
      } catch (e) { sclMap.value = {}; }
    }

    let liveTimer;
    onMounted(() => {
      loadLive();
      loadDbConfig();
      loadDbAoConfig();
      loadConnConfig();
      loadAiProcessVars();
      loadSclMap();
      liveTimer = setInterval(loadLive, 1000);
    });
    onUnmounted(() => { clearInterval(liveTimer); });

    return {
      live, connForm, mergedChannels, mergedAoChannels, editingCh, editForms, toast,
      reconnecting, testingPort, testConnection, loadLive, forceReconnect, saveConnection,
      startEdit, saveCh, toggleCh, startEditAo, saveAoCh, fmt, maPercent, maColor, rebooting, rebootDaq,
      // AI scaling & process-var selector
      aiPvList, aiPvFilter, aiPvFiltered, sclMap,
    };
  }
};

const ModbusRtuConfigPage = {
  name: 'ModbusRtuConfigPage',
  template: `
  <div class="p-4 flex flex-col gap-4">
    <div class="flex items-center justify-between flex-wrap gap-3">
      <div>
        <h1 class="text-xl font-bold text-text-primary tracking-wide">📡 Configuración Modbus</h1>
        <p class="text-xs text-text-secondary mt-0.5">Administra dispositivos Modbus RTU — comandos, registros y variables con interpretación configurable</p>
      </div>
      <div class="flex gap-2 flex-wrap">
        <button @click="addDevice" class="px-3 py-1.5 bg-accent-blue hover:brightness-110 text-white text-xs font-bold rounded transition-all">➕ Nuevo Dispositivo</button>
        <button @click="loadAll"  class="px-3 py-1.5 bg-gray-700 hover:brightness-110 text-white text-xs font-bold rounded transition-all">↻ Actualizar</button>
      </div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div class="bg-bg-card border rounded-xl p-3 flex flex-col gap-1" :style="{borderColor: statusSummary.any_connected ? '#27a766' : '#e55353'}">
        <div class="flex items-center gap-2">
          <span class="relative flex h-5 w-5 items-center justify-center flex-shrink-0">
            <span v-if="statusSummary.any_connected" class="animate-ping absolute inline-flex h-3 w-3 rounded-full opacity-50" style="background:#27a766"></span>
            <span class="relative inline-flex rounded-full h-3 w-3" :style="{background: statusSummary.any_connected ? '#27a766' : '#e55353'}"></span>
          </span>
          <span class="text-sm font-bold text-text-primary">{{ statusSummary.any_connected ? '✅ Al menos 1 conectado' : '🔴 Sin conexiones activas' }}</span>
        </div>
        <div class="text-xs text-text-secondary pl-7">{{ statusSummary.connected }}/{{ statusSummary.total }} dispositivos activos</div>
      </div>
      <div class="bg-bg-card border border-border rounded-xl p-3 flex flex-col gap-1">
        <div class="text-xs text-text-secondary">Dispositivos configurados</div>
        <div class="text-xl font-mono font-bold text-accent-yellow">{{ devices.length }}</div>
      </div>
      <div class="bg-bg-card border border-border rounded-xl p-3 flex flex-col gap-1">
        <div class="text-xs text-text-secondary">Última actualización</div>
        <div class="text-sm font-mono font-bold text-text-primary">{{ lastUpdate || '--:--:--' }}</div>
      </div>
    </div>
    <div v-if="devices.length === 0" class="bg-bg-card border border-border rounded-xl p-8 text-center">
      <div class="text-4xl mb-3">📡</div>
      <div class="text-text-primary font-bold mb-1">No hay dispositivos configurados</div>
      <div class="text-text-secondary text-xs mb-4">Haz clic en "Nuevo Dispositivo" para agregar tu primer dispositivo Modbus RTU</div>
      <button @click="addDevice" class="px-4 py-2 bg-accent-blue hover:brightness-110 text-white text-xs font-bold rounded">➕ Agregar dispositivo</button>
    </div>
    <div v-for="(dev, idx) in devices" :key="dev.id || idx" class="bg-bg-card border rounded-xl overflow-hidden" :style="{borderColor: devStatus(dev).connected ? '#27a766' : '#374151'}">
      <div class="flex items-center gap-3 px-4 py-3 border-b border-border cursor-pointer" @click="dev._open = !dev._open">
        <span class="relative flex h-5 w-5 items-center justify-center flex-shrink-0">
          <span v-if="devStatus(dev).connected" class="animate-ping absolute inline-flex h-3 w-3 rounded-full opacity-50" style="background:#27a766"></span>
          <span class="relative inline-flex rounded-full h-3 w-3" :style="{background: devStatus(dev).connected ? '#27a766' : (devStatus(dev).error ? '#e55353' : '#6b7280')}"></span>
        </span>
        <div class="flex-1 min-w-0">
          <span class="text-sm font-bold text-text-primary">{{ dev.name || 'Dispositivo ' + (idx+1) }}</span>
          <span class="ml-2 text-xs text-text-secondary font-mono">{{ dev.port }} @ {{ dev.baudrate }} baud</span>
          <span v-if="devStatus(dev).connected" class="ml-2 text-xs text-green-400">✅ Conectado</span>
          <span v-else-if="devStatus(dev).error" class="ml-2 text-xs text-red-400 truncate">⚠ {{ devStatus(dev).error }}</span>
          <span v-else class="ml-2 text-xs text-gray-400">⏸ Inactivo</span>
          <span class="ml-3 text-xs text-text-secondary bg-bg-primary px-1.5 py-0.5 rounded font-mono">{{ (commands[dev.id] || []).length }} cmd{{ (commands[dev.id] || []).length !== 1 ? 's' : '' }}</span>
        </div>
        <div class="flex gap-1 flex-shrink-0" @click.stop>
          
          <button @click="testDevice(dev)" :disabled="dev._testing" class="px-2 py-0.5 text-xs bg-accent-blue hover:brightness-110 disabled:opacity-50 text-white rounded">{{ dev._testing ? '⏳' : '🔌 Probar' }}</button>
          <button @click="saveDevice(dev)" class="px-2 py-0.5 text-xs bg-accent-green hover:brightness-110 text-white rounded">💾</button>
          <button @click="removeDevice(dev, idx)" class="px-2 py-0.5 text-xs bg-accent-red hover:brightness-110 text-white rounded">🗑</button>
        </div>
        <span class="text-text-secondary text-sm ml-1">{{ dev._open ? '▲' : '▼' }}</span>
      </div>
      <div v-if="dev._open" class="flex flex-col gap-4 p-4">
        <div class="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div class="flex flex-col gap-1 sm:col-span-2">
            <label class="text-xs text-text-secondary font-semibold">Nombre</label>
            <input v-model="dev.name" placeholder="Ej: Caudalimetro A" class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue" />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-secondary font-semibold">Puerto COM</label>
            <input v-model="dev.port" placeholder="COM3" class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-secondary font-semibold">Baudrate</label>
            <select v-model.number="dev.baudrate" class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
              <option>1200</option><option>2400</option><option>4800</option>
              <option>9600</option><option>19200</option><option>38400</option>
              <option>57600</option><option>115200</option>
            </select>
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-secondary font-semibold">Paridad</label>
            <select v-model="dev.parity" class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
              <option value="N">Ninguna (N)</option>
              <option value="E">Par (Even - E)</option>
              <option value="O">Impar (Odd - O)</option>
            </select>
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-xs text-text-secondary font-semibold">Stop Bits</label>
            <select v-model.number="dev.stopbits" class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
              <option :value="1">1</option>
              <option :value="2">2</option>
            </select>
          </div>
        </div>
        <div class="flex gap-4 text-xs text-text-secondary">
          <span>⚙ Paridad: {{ dev.parity || 'N' }}</span><span>⚙ Bits: 8</span><span>⚙ Stop: {{ dev.stopbits || 1 }}</span><span>⚙ Protocolo: Modbus RTU</span>
        </div>
        <div class="bg-bg-primary rounded-lg p-3 text-xs flex flex-wrap gap-4">
          <div><span class="text-text-secondary">Estado: </span><span :class="devStatus(dev).connected ? 'text-green-400' : 'text-red-400'" class="font-bold">{{ devStatus(dev).connected ? 'Conectado' : 'Desconectado' }}</span></div>
          <div><span class="text-text-secondary">Último check: </span><span class="font-mono text-text-primary">{{ devStatus(dev).last_check || '--' }}</span></div>
          <div v-if="devStatus(dev).latency_ms"><span class="text-text-secondary">Latencia: </span><span class="font-mono text-accent-green">{{ devStatus(dev).latency_ms }} ms</span></div>
          <div v-if="devStatus(dev).error" class="text-red-400">⚠ {{ devStatus(dev).error }}</div>
        </div>
        <div class="flex justify-between items-center">
          
          <button @click="saveDevice(dev)" class="px-4 py-1.5 bg-accent-green hover:brightness-110 text-white text-xs font-bold rounded">💾 Guardar Dispositivo</button>
        </div>
        <div class="border border-border rounded-xl overflow-hidden">
          <div class="flex items-center justify-between px-4 py-2.5 bg-bg-primary border-b border-border">
            <span class="text-sm font-bold text-text-primary">📋 Comandos Modbus</span>
            <button @click="addCmd(dev)" :disabled="!dev.id" :title="dev.id ? '' : 'Guarda el dispositivo primero'" class="px-3 py-1 bg-accent-blue hover:brightness-110 disabled:opacity-40 text-white text-xs font-bold rounded transition-all">➕ Agregar Comando</button>
          </div>
          <div v-if="!(commands[dev.id] || []).length" class="p-6 text-center text-xs text-text-secondary">No hay comandos. Haz clic en "Agregar Comando" para comenzar.</div>
          <div v-else class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="bg-bg-primary border-b border-border text-text-secondary">
                  <th class="px-2 py-2 text-center w-6">#</th>
                  <th class="px-2 py-2 text-center w-12">Estado</th>
                  <th class="px-2 py-2 text-center w-12">Habilitado</th>
                  <th class="px-2 py-2 text-left">Nombre / Int. Addr.</th>
                  <th class="px-2 py-2 text-center w-20">Node Addr</th>
                  <th class="px-2 py-2 text-center w-28">FC</th>
                  <th class="px-2 py-2 text-center w-20">MB Addr</th>
                  <th class="px-2 py-2 text-center w-20">Reg Count</th>
                  <th class="px-2 py-2 text-center w-16"># Vars</th>
                  <th class="px-2 py-2 text-center w-28">Swap Code</th>
                  <th class="px-2 py-2 text-left">Valores actuales</th>
                  <th class="px-2 py-2 text-center w-24">Acciones</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="(cmd, ci) in (commands[dev.id] || [])" :key="cmd.id || ci">
                  <tr class="border-b border-border hover:bg-text-primary/5 transition-colors" :class="{'opacity-50': !cmd.enabled, 'bg-accent-blue/5': isEditingCmd(dev.id, ci)}">
                    <td class="px-2 py-1.5 text-center text-text-secondary font-mono">{{ ci + 1 }}</td>
                    <td class="px-2 py-1.5 text-center">
                      <span class="relative flex h-4 w-4 items-center justify-center mx-auto">
                        <span v-if="cmdLive(cmd.id).connected" class="animate-ping absolute inline-flex h-3 w-3 rounded-full opacity-40" style="background:#27a766"></span>
                        <span class="relative inline-flex rounded-full h-3 w-3" :style="{background: cmdLive(cmd.id).connected ? '#27a766' : (cmdLive(cmd.id).error ? '#e55353' : '#6b7280')}"></span>
                      </span>
                      <div class="text-center text-[9px] mt-0.5" :class="cmdLive(cmd.id).connected ? 'text-green-400' : 'text-gray-500'">{{ cmdLive(cmd.id).connected ? 'OK' : (cmdLive(cmd.id).error ? 'ERR' : '---') }}</div>
                    </td>
                    <td class="px-2 py-1.5 text-center"><span :class="cmd.enabled ? 'bg-green-900/60 text-green-300' : 'bg-gray-800 text-gray-500'" class="px-1.5 py-0.5 rounded text-[10px] font-bold">{{ cmd.enabled ? 'ON' : 'OFF' }}</span></td>
                    <td class="px-2 py-1.5">
                      <div class="font-medium text-text-primary">{{ cmd.cmd_name || '—' }}</div>
                      <div class="text-[10px] text-text-secondary font-mono">{{ cmd.internal_address || '' }}</div>
                    </td>
                    <td class="px-2 py-1.5 text-center font-mono text-accent-yellow">{{ cmd.node_address }}</td>
                    <td class="px-2 py-1.5 text-center"><span class="bg-bg-primary px-1.5 py-0.5 rounded text-[10px] font-mono text-accent-blue">{{ fcShort(cmd.modbus_function) }}</span></td>
                    <td class="px-2 py-1.5 text-center font-mono">{{ cmd.mb_address }}</td>
                    <td class="px-2 py-1.5 text-center font-mono">{{ cmd.reg_count }}</td>
                    <td class="px-2 py-1.5 text-center font-mono text-accent-yellow">{{ cmd.num_variables }}</td>
                    <td class="px-2 py-1.5 text-center"><span class="bg-bg-primary px-1.5 py-0.5 rounded text-[10px] font-mono">{{ swapShort(cmd.swap_code) }}</span></td>
                    <td class="px-2 py-1.5">
                      <div v-if="cmd.enabled && !cmdLive(cmd.id).connected && cmdLive(cmd.id).error" class="flex flex-col gap-1">
                        <div class="flex flex-wrap gap-1">
                          <span v-for="(_, vi) in (cmd.num_variables || 1)" :key="vi" class="bg-bg-primary border border-red-700/60 px-1.5 py-0.5 rounded text-[10px] font-mono text-red-400 font-bold">
                            {{ varLabel(cmd, vi) }}: 0.0000
                          </span>
                        </div>
                        <span class="text-red-400 text-[10px]" :title="cmdLive(cmd.id).error">⚠ {{ cmdLive(cmd.id).error }}</span>
                      </div>
                      <div v-else-if="getCmdVarVal(cmd, 0) !== null" class="flex flex-wrap gap-1">
                        <span v-for="(_, vi) in (cmd.num_variables || 1)" :key="vi" class="bg-bg-primary border border-border px-1.5 py-0.5 rounded text-[10px] font-mono text-accent-green">
                          {{ varLabel(cmd, vi) }}: {{ getCmdVarVal(cmd, vi) !== null ? Number(getCmdVarVal(cmd, vi)).toFixed(4) : '—' }}
                        </span>
                      </div>
                      <span v-else-if="cmdLive(cmd.id).error" class="text-red-400 text-[10px]" :title="cmdLive(cmd.id).error">⚠ {{ cmdLive(cmd.id).error }}</span>
                      <span v-else class="text-text-secondary text-[10px]">Sin datos — esperando lectura</span>
                    </td>
                    <td class="px-2 py-1.5 text-center">
                      <div class="flex gap-1 justify-center">
                        <button @click="startEditCmd(dev, ci)" class="px-1.5 py-0.5 text-[10px] bg-accent-blue hover:brightness-110 text-white rounded">✏️</button>
                        <button @click="pollCmd(dev, cmd)" :disabled="cmd._polling" class="px-1.5 py-0.5 text-[10px] bg-gray-600 hover:brightness-110 disabled:opacity-50 text-white rounded">{{ cmd._polling ? '⏳' : '🔌' }}</button>
                        <button @click="deleteCmd(dev, cmd, ci)" class="px-1.5 py-0.5 text-[10px] bg-accent-red hover:brightness-110 text-white rounded">🗑</button>
                      </div>
                    </td>
                  </tr>
                  <tr v-if="isEditingCmd(dev.id, ci)" :key="'edit-' + (cmd.id || ci)">
                    <td colspan="12" class="p-0 border-b border-border">
                      <div class="bg-bg-primary p-4 flex flex-col gap-4">
                        <div class="text-xs font-bold text-text-primary mb-1">⚙️ Editar Comando {{ ci+1 }}</div>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Nombre del Comando</label>
                            <input v-model="editForm.cmd_name" placeholder="Ej: Caudal Liquido" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue" />
                          </div>
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Internal Address (var BD)</label>
                            <input v-model="editForm.internal_address" placeholder="Ej: r_caudal_liq" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
                          </div>
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Enable</label>
                            <select v-model="editForm.enabled" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
                              <option :value="true">Habilitado (Continuous)</option>
                              <option :value="false">Deshabilitado</option>
                            </select>
                          </div>
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Poll Interval</label>
                            <input v-model.number="editForm.poll_interval" type="number" min="1" max="999" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
                          </div>
                        </div>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Node Address (Slave ID)</label>
                            <input v-model.number="editForm.node_address" type="number" min="1" max="247" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
                            <span class="text-[9px] text-text-secondary">Dirección Modbus del instrumento</span>
                          </div>
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Modbus Function</label>
                            <select v-model="editForm.modbus_function" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
                              <option v-for="fc in MB_FUNCTIONS" :key="fc" :value="fc">{{ fc }}</option>
                            </select>
                          </div>
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">MB Address in Device</label>
                            <input v-model.number="editForm.mb_address" type="number" min="0" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
                            <span class="text-[9px] text-text-secondary">Registro inicial a consultar</span>
                          </div>
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Reg Count</label>
                            <input v-model.number="editForm.reg_count" type="number" min="1" max="125" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
                            <span class="text-[9px] text-text-secondary">Total de registros a leer</span>
                          </div>
                        </div>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div class="flex flex-col gap-1 sm:col-span-2">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide">Swap Code — Formato de bytes del instrumento</label>
                            <select v-model="editForm.swap_code" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
                              <option v-for="sc in SWAP_CODES" :key="sc.val" :value="sc.val">{{ sc.label }}</option>
                            </select>
                            <div class="bg-bg-card border border-border rounded p-2 text-[10px] text-text-secondary leading-relaxed">
                              <span v-if="editForm.swap_code === 'No Change'"><b class="text-accent-yellow">ABCD</b> — Big-endian estándar.</span>
                              <span v-else-if="editForm.swap_code === 'Word Swap'"><b class="text-accent-yellow">CDAB</b> — LSW primero.</span>
                              <span v-else-if="editForm.swap_code === 'Word and Byte Swap'"><b class="text-accent-yellow">DCBA</b> — Little-endian completo.</span>
                              <span v-else-if="editForm.swap_code === 'Byte Swap'"><b class="text-accent-yellow">BADC</b> — Swap de bytes internos.</span>
                            </div>
                          </div>
                          <div class="flex flex-col gap-1">
                            <label class="text-[10px] text-text-secondary uppercase tracking-wide"># Variables a obtener</label>
                            <input v-model.number="editForm.num_variables" type="number" min="1" max="64" @change="syncVarForms" class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
                            <span class="text-[9px] text-text-secondary">{{ editForm.reg_count }} regs / {{ editForm.num_variables }} vars = <b class="text-accent-yellow">{{ Math.floor(editForm.reg_count / editForm.num_variables) }} regs/var</b></span>
                          </div>
                          <div class="flex flex-col gap-1 justify-end">
                            <div class="bg-bg-card border border-border rounded p-2 text-[10px] text-text-secondary"><b>Poll Interval:</b> {{ editForm.poll_interval }}<br><b>Paridad:</b> N, 8 bits, 1 stop</div>
                          </div>
                        </div>
                        <div class="border border-border rounded-lg overflow-hidden">
                          <!-- Header + controles de scope/filtro -->
                          <div class="bg-bg-card px-3 py-2 flex items-center justify-between gap-3 border-b border-border flex-wrap">
                            <span class="text-xs font-bold text-text-primary">📊 Variables producidas por este comando</span>
                            <div class="flex items-center gap-2">
                              <span class="text-xs text-text-secondary">Alcance selector:</span>
                              <select v-model="pvScope" @change="loadProcessVars()"
                                class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1 outline-none focus:border-accent-blue">
                                <option value="map">🗺 Solo instrumentos del mapa</option>
                                <option value="all">🌐 Todas las variables de V</option>
                              </select>
                              <input v-model="pvFilter" placeholder="🔍 Filtrar…"
                                class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1 w-32 outline-none focus:border-accent-blue" />
                            </div>
                          </div>
                          <table class="w-full text-xs">
                            <thead>
                              <tr class="bg-bg-primary border-b border-border text-text-secondary">
                                <th class="px-3 py-1.5 text-center w-8">Var #</th>
                                <th class="px-3 py-1.5 text-center w-32">Tipo</th>
                                <th class="px-3 py-1.5 text-left">Nombre / Variable de proceso</th>
                                <th class="px-3 py-1.5 text-left">Etiqueta (descripción)</th>
                                <th class="px-3 py-1.5 text-center w-24">Valor actual</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr v-for="(vf, vi) in editForm.variables" :key="vi"
                                  :class="vf.is_process_var ? 'border-b border-blue-800 bg-blue-950/20' : 'border-b border-border'">
                                <!-- Var # -->
                                <td class="px-3 py-2 text-center font-mono text-accent-yellow">{{ vi + 1 }}</td>
                                <!-- Toggle tipo -->
                                <td class="px-2 py-2 text-center">
                                  <div class="flex flex-col gap-1 items-center">
                                    <button @click="vf.is_process_var = false; vf.var_name = ''"
                                      :class="!vf.is_process_var ? 'bg-accent-green text-white' : 'bg-bg-primary text-text-secondary border border-border'"
                                      class="px-2 py-0.5 rounded text-xs font-bold transition-all w-full">🆕 Nueva</button>
                                    <button @click="vf.is_process_var = true; vf.var_name = ''"
                                      :class="vf.is_process_var ? 'bg-blue-600 text-white' : 'bg-bg-primary text-text-secondary border border-border'"
                                      class="px-2 py-0.5 rounded text-xs font-bold transition-all w-full">🔗 Proceso</button>
                                  </div>
                                </td>
                                <!-- Nombre / selector -->
                                <td class="px-3 py-2">
                                  <template v-if="!vf.is_process_var">
                                    <input v-model="vf.var_name" placeholder="r_mi_variable"
                                      class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1 w-full outline-none focus:border-accent-blue font-mono" />
                                  </template>
                                  <template v-else>
                                    <select v-model="vf.var_name" @change="
                                        const sel = pvFiltered.find(p => p.var_name === vf.var_name);
                                        if (sel) { vf.var_label = sel.label || sel.var_name; }
                                      "
                                      class="bg-bg-card border border-blue-500 text-text-primary text-xs rounded px-2 py-1 w-full outline-none focus:border-accent-blue font-mono">
                                      <option value="">— Seleccionar variable de proceso —</option>
                                      <option v-for="pv in pvFiltered" :key="pv.var_name" :value="pv.var_name">
                                        {{ pv.var_name }} — {{ pv.label || '' }}{{ pv.tag ? ' [' + pv.tag + ']' : '' }}
                                      </option>
                                    </select>
                                    <!-- Badge de fuente actual -->
                                    <div v-if="vf.var_name" class="mt-1 flex items-center gap-2">
                                      <span class="text-text-secondary">Fuente actual:</span>
                                      <span :class="pvSourceBadge(pvFiltered.find(p=>p.var_name===vf.var_name)?.source)?.cls"
                                            class="px-2 py-0.5 rounded text-xs font-bold text-white">
                                        {{ pvSourceBadge(pvFiltered.find(p=>p.var_name===vf.var_name)?.source)?.txt }}
                                      </span>
                                      <span v-if="pvFiltered.find(p=>p.var_name===vf.var_name)?.source !== 'modbus'"
                                            class="text-yellow-400 text-xs">⚠️ Al guardar se cambiará a Modbus RTU</span>
                                    </div>
                                  </template>
                                </td>
                                <!-- Etiqueta -->
                                <td class="px-3 py-2">
                                  <input v-model="vf.var_label" placeholder="Descripción de la variable"
                                    class="bg-bg-card border border-border text-text-primary text-xs rounded px-2 py-1 w-full outline-none focus:border-accent-blue" />
                                </td>
                                <!-- Valor actual -->
                                <td class="px-3 py-2 text-center font-mono">
                                  <span :class="getCmdVarVal(cmd, vi) !== null ? 'text-accent-green font-bold' : 'text-text-secondary'">
                                    {{ getCmdVarVal(cmd, vi) !== null ? Number(getCmdVarVal(cmd, vi)).toFixed(4) : '—' }}
                                  </span>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        <div class="flex gap-2 justify-end">
                          <button @click="cancelEditCmd" class="px-3 py-1.5 bg-gray-700 hover:brightness-110 text-white text-xs font-bold rounded">✕ Cancelar</button>
                          <button @click="saveCmd(dev)" class="px-4 py-1.5 bg-accent-green hover:brightness-110 text-white text-xs font-bold rounded">💾 Guardar Comando</button>
                        </div>

                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
    <transition name="fade">
      <div v-if="toast.show" class="fixed bottom-6 right-6 px-4 py-2 rounded-lg text-sm font-bold shadow-xl z-50" :class="toast.ok ? 'bg-accent-green text-white' : 'bg-accent-red text-white'">{{ toast.msg }}</div>
    </transition>
  </div>`,
  setup() {
    const { ref, reactive, computed, onMounted, onUnmounted } = Vue;
    const devices   = ref([]);
    const commands  = reactive({});
    const statuses  = ref({});
    const liveVals  = ref({});
    const lastUpdate = ref('');
    const toast = reactive({ show: false, ok: true, msg: '' });
    const editingCmd = ref(null);
    const editForm   = reactive({
      cmd_name: '', enabled: true, internal_address: '', poll_interval: 1,
      reg_count: 2, swap_code: 'No Change', node_address: 1,
      modbus_function: 'FC 3 - Read Holding Registers (4X)',
      mb_address: 0, num_variables: 1, variables: []
    });
    const processVarsList = ref([]);
    const pvScope         = ref('map');   // 'map' | 'all'
    const pvFilter        = ref('');
    const pvConfirmDialog = reactive({ show: false, varIndex: -1, newVar: null, oldSource: '', resolve: null });

    const SWAP_CODES = [
      { val: 'No Change',          label: 'No Change — ABCD (Big-Endian, MSW first)' },
      { val: 'Word Swap',          label: 'Word Swap — CDAB (LSW first)' },
      { val: 'Word and Byte Swap', label: 'Word and Byte Swap — DCBA (Little-Endian)' },
      { val: 'Byte Swap',          label: 'Byte Swap — BADC (Byte swap in-word)' },
    ];
    const MB_FUNCTIONS = [
      'FC 1 - Read Coil (0X)', 'FC 2 - Read Input (1x)', 'FC 3 - Read Holding Registers (4X)',
      'FC 4 - Read Input Registers (3X)', 'FC 5 - Force (Write) Single Coil (0X)',
      'FC 6 - Preset (Write) Single Register', 'FC 15 - Force (Write) Multiple Coil (0X)',
      'FC 16 - Preset (Write) Multiple Registers',
    ];

    function showToast(msg, ok = true) {
      toast.msg = msg; toast.ok = ok; toast.show = true;
      setTimeout(() => { toast.show = false; }, 2800);
    }

    const statusSummary = computed(() => {
      const vals = Object.values(statuses.value);
      const connected = vals.filter(s => s.connected).length;
      return { total: devices.value.length, connected, any_connected: connected > 0 };
    });

    function devStatus(dev) { return statuses.value[dev.id] || { connected: false, error: '', last_check: '--', latency_ms: null }; }
    function cmdLive(cmdId) { return liveVals.value[cmdId] || { connected: false, error: '', values: [], ts: '--' }; }
    function fcShort(fc) { if (!fc) return '—'; const m = fc.match(/FC\s*(\d+)/i); return m ? 'FC' + m[1] : fc.substring(0, 6); }
    function swapShort(sc) { if (!sc || sc === 'No Change') return 'ABCD'; if (sc === 'Word Swap') return 'CDAB'; if (sc === 'Word and Byte Swap') return 'DCBA'; if (sc === 'Byte Swap') return 'BADC'; return sc.substring(0, 8); }
    function varLabel(cmd, vi) { return (cmd.variables && cmd.variables[vi]) ? (cmd.variables[vi].var_label || cmd.variables[vi].var_name || `V${vi+1}`) : `V${vi+1}`; }
    function isEditingCmd(devId, ci) { return editingCmd.value && editingCmd.value.devId === devId && editingCmd.value.cmdIdx === ci; }

    function getCmdVarVal(cmd, vi) {
      if (!cmd) return null;
      const live = cmdLive(cmd.id);
      if (cmd.enabled && live && !live.connected && live.error) {
        return 0.0;
      }
      if (live && live.values && live.values[vi] !== undefined && live.values[vi] !== null) {
        return live.values[vi];
      }
      if (cmd.variables && cmd.variables[vi] && cmd.variables[vi].current_val !== undefined && cmd.variables[vi].current_val !== null) {
        return cmd.variables[vi].current_val;
      }
      return null;
    }

    function syncVarForms() {
      const n = Math.max(1, editForm.num_variables);
      while (editForm.variables.length < n) {
        const i = editForm.variables.length;
        editForm.variables.push({ var_index: i, var_name: '', var_label: `Variable ${i+1}`, is_process_var: false });
      }
      while (editForm.variables.length > n) editForm.variables.pop();
    }

    const pvSourceBadge = (src) => {
      const map = { modbus: { txt: 'MODBUS', cls: 'bg-blue-600' }, hart: { txt: 'HART', cls: 'bg-yellow-600' },
                    daq: { txt: 'DAQ', cls: 'bg-green-700' }, manual: { txt: 'MANUAL', cls: 'bg-gray-600' } };
      return map[src] || { txt: src || '?', cls: 'bg-gray-700' };
    };

    const pvFiltered = computed(() => {
      const q = pvFilter.value.toLowerCase();
      return processVarsList.value.filter(p =>
        !q || p.var_name.toLowerCase().includes(q) || (p.label || '').toLowerCase().includes(q) || (p.tag || '').toLowerCase().includes(q)
      );
    });

    async function loadProcessVars() {
      try {
        const r = await fetch(`/api/modbus_rtu/process_vars?scope=${pvScope.value}`);
        processVarsList.value = await r.json();
      } catch (e) { processVarsList.value = []; }
    }

    async function loadAll() {
      try {
        const res  = await fetch('/api/modbus_rtu/devices');
        const data = await res.json();
        const prevState = {};
        devices.value.forEach(d => { prevState[d.id] = { _open: d._open }; });
        devices.value = (data || []).map(d => ({ ...d, _open: prevState[d.id]?._open ?? false, _testing: false }));
        lastUpdate.value = new Date().toLocaleTimeString();
        await loadStatuses();
        for (const dev of devices.value) { if (dev.id) await loadCommands(dev.id); }
        await loadLiveVals();
      } catch (e) { console.error('Error cargando dispositivos Modbus:', e); }
    }

    async function loadStatuses() { try { const d = await (await fetch('/api/modbus_rtu/status')).json(); statuses.value = d || {}; } catch (e) {} }
    async function loadCommands(devId) { if (!devId) return; try { const res = await fetch(`/api/modbus_rtu/devices/${devId}/commands`); const data = await res.json(); commands[devId] = (data || []).map(c => ({ ...c, _polling: false })); } catch (e) {} }
    async function loadLiveVals() { try { const d = await (await fetch('/api/modbus_rtu/live_values')).json(); liveVals.value = d || {}; } catch (e) {} }

    function addDevice() { devices.value.push({ id: null, name: 'Nuevo Dispositivo', port: 'COM4', baudrate: 9600, slave_id: 1, parity: 'N', stopbits: 1, enabled: true, _open: true, _testing: false }); }

    async function saveDevice(dev) {
      try {
        const res = await fetch('/api/modbus_rtu/devices', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: dev.id, name: dev.name, port: dev.port, baudrate: dev.baudrate,
            slave_id: dev.slave_id, parity: dev.parity || 'N', stopbits: dev.stopbits || 1,
            enabled: dev.enabled !== false
          })
        });
        const data = await res.json();
        if (res.ok && data.ok) { dev.id = data.id; showToast(`✅ "${dev.name}" guardado`); await loadAll(); } else showToast('❌ Error al guardar', false);
      } catch (e) { showToast('❌ Error de red', false); }
    }

    async function removeDevice(dev, idx) {
      if (!confirm(`¿Eliminar "${dev.name || 'Dispositivo ' + (idx+1)}"?`)) return;
      if (dev.id) { try { await fetch(`/api/modbus_rtu/devices/${dev.id}`, { method: 'DELETE' }); } catch (e) {} }
      devices.value.splice(idx, 1);
      if (dev.id) delete commands[dev.id];
      showToast('🗑 Dispositivo eliminado');
    }

    async function testDevice(dev) {
      dev._testing = true;
      try {
        const res = await fetch('/api/modbus_rtu/test', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            port: dev.port, baudrate: dev.baudrate, parity: dev.parity || 'N',
            stopbits: dev.stopbits || 1, slave_id: dev.slave_id, id: dev.id
          })
        });
        const data = await res.json();
        if (data.connected) { showToast(`✅ Conexión exitosa`); if (dev.id) statuses.value[dev.id] = { ...data, last_check: new Date().toLocaleTimeString() }; } else showToast('❌ ' + (data.error || 'Sin respuesta'), false);
      } catch (e) { showToast('❌ Error de red', false); } finally { dev._testing = false; }
    }

    async function addCmd(dev) {
      if (!dev.id) { showToast('⚠ Guarda el dispositivo primero', false); return; }
      if (!commands[dev.id]) commands[dev.id] = [];
      const newCmd = { id: null, device_id: dev.id, cmd_name: 'Nuevo Comando', enabled: true, internal_address: '', poll_interval: 1, reg_count: 2, swap_code: 'No Change', node_address: dev.slave_id || 1, modbus_function: 'FC 3 - Read Holding Registers (4X)', mb_address: 0, num_variables: 1, variables: [], _polling: false };
      commands[dev.id].push(newCmd);
      startEditCmd(dev, commands[dev.id].length - 1);
    }

    function startEditCmd(dev, ci) {
      const cmd = (commands[dev.id] || [])[ci];
      if (!cmd) return;
      editingCmd.value = { devId: dev.id, cmdIdx: ci, cmdId: cmd.id };
      editForm.cmd_name = cmd.cmd_name || ''; editForm.enabled = cmd.enabled !== false; editForm.internal_address = cmd.internal_address || ''; editForm.poll_interval = cmd.poll_interval ?? 1; editForm.reg_count = cmd.reg_count ?? 2; editForm.swap_code = cmd.swap_code || 'No Change'; editForm.node_address = cmd.node_address ?? 1; editForm.modbus_function = cmd.modbus_function || 'FC 3 - Read Holding Registers (4X)'; editForm.mb_address = cmd.mb_address ?? 0; editForm.num_variables = cmd.num_variables ?? 1;
      const existing = (cmd.variables || []).slice();
      editForm.variables = [];
      for (let i = 0; i < editForm.num_variables; i++) {
        editForm.variables.push({
          var_index: i,
          var_name: existing[i]?.var_name || '',
          var_label: existing[i]?.var_label || `Variable ${i+1}`,
          is_process_var: !!(existing[i]?.is_process_var)
        });
      }
      pvScope.value  = 'map';
      pvFilter.value = '';
      loadProcessVars();
    }

    function cancelEditCmd() { if (editingCmd.value) { const { devId, cmdIdx } = editingCmd.value; const cmd = (commands[devId] || [])[cmdIdx]; if (cmd && !cmd.id) commands[devId].splice(cmdIdx, 1); } editingCmd.value = null; }

    async function saveCmd(dev) {
      if (!editingCmd.value) return;
      const { devId, cmdIdx } = editingCmd.value;
      const cmd = (commands[devId] || [])[cmdIdx];
      Object.assign(cmd, { cmd_name: editForm.cmd_name, enabled: editForm.enabled, internal_address: editForm.internal_address, poll_interval: editForm.poll_interval, reg_count: editForm.reg_count, swap_code: editForm.swap_code, node_address: editForm.node_address, modbus_function: editForm.modbus_function, mb_address: editForm.mb_address, num_variables: editForm.num_variables });
      try {
        const res = await fetch('/api/modbus_rtu/commands', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...cmd, device_id: devId }) });
        const data = await res.json();
        if (res.ok && data.ok) {
          cmd.id = data.id;
          if (editingCmd.value) editingCmd.value.cmdId = data.id;
          const varsPayload = editForm.variables.map((v, i) => ({
            var_index: i, var_name: v.var_name, var_label: v.var_label,
            is_process_var: v.is_process_var ? 1 : 0
          }));
          const vRes  = await fetch(`/api/modbus_rtu/commands/${data.id}/variables`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(varsPayload)
          });
          const vData = await vRes.json();
          if (vData.messages && vData.messages.length > 0) {
            showToast(`ℹ️ ${vData.messages.join(' | ')}`);
          } else {
            showToast(`✅ Comando "${cmd.cmd_name}" guardado`);
          }
          editingCmd.value = null;
          await loadCommands(devId);
        } else {
          showToast('❌ Error al guardar comando: ' + (data.error || ''), false);
        }
      } catch (e) {
        showToast('❌ Error de red', false);
      }
    }

    async function deleteCmd(dev, cmd, ci) {
      if (!confirm(`¿Eliminar comando "${cmd.cmd_name || (ci+1)}"?`)) return;
      if (cmd.id) {
        try { await fetch(`/api/modbus_rtu/commands/${cmd.id}`, { method: 'DELETE' }); } catch (e) {}
      }
      (commands[dev.id] || []).splice(ci, 1);
      if (editingCmd.value && editingCmd.value.devId === dev.id && editingCmd.value.cmdIdx === ci) {
        editingCmd.value = null;
      }
      showToast('🗑 Comando eliminado');
    }

    async function pollCmd(dev, cmd) {
      if (!cmd.id) { showToast('⚠ Guarda el comando primero', false); return; }
      cmd._polling = true;
      try {
        const res = await fetch(`/api/modbus_rtu/commands/${cmd.id}/poll`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            device: {
              port: dev.port, baudrate: dev.baudrate,
              parity: dev.parity || 'N', stopbits: dev.stopbits || 1
            },
            cmd
          })
        });
        const data = await res.json();
        liveVals.value[cmd.id] = { connected: data.connected, error: data.error, values: data.values, ts: data.ts };
        if (data.connected) {
          showToast(`✅ Lectura OK — ${data.values?.length ?? 0} valores (${data.latency_ms} ms)`);
        } else {
          showToast('❌ ' + (data.error || 'Sin respuesta del instrumento'), false);
        }
      } catch (e) {
        showToast('❌ Error de red', false);
      } finally {
        cmd._polling = false;
      }
    }

    async function scanDevice(dev) {
      dev._scanning = true;
      try {
        const res = await fetch('/api/modbus_rtu/scan', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ port: dev.port, slave_start: 1, slave_end: 16 })
        });
        const data = await res.json();
        if (data.ok && data.found && data.found.length > 0) {
          const f = data.found[0];
          dev.baudrate = f.baudrate;
          dev.parity   = f.parity;
          dev.stopbits = f.stopbits;
          dev.slave_id = f.slave_id;
          showToast(`🎯 ¡Detectado! Slave ${f.slave_id} @ ${f.baudrate} ${f.parity}-8-${f.stopbits}`);
          await saveDevice(dev);
        } else {
          showToast('❌ No se detectó ningún instrumento respondiendo en ' + dev.port, false);
        }
      } catch (e) {
        showToast('❌ Error durante el escaneo: ' + e.message, false);
      } finally {
        dev._scanning = false;
      }
    }

    let pollTimer;
    onMounted(() => {
      loadAll();
      loadProcessVars();
      pollTimer = setInterval(async () => {
        await loadStatuses();
        await loadLiveVals();
      }, 3000);
    });
    onUnmounted(() => clearInterval(pollTimer));

    return {
      devices, commands, statuses, liveVals, statusSummary, lastUpdate, toast,
      editingCmd, editForm, SWAP_CODES, MB_FUNCTIONS,
      processVarsList, pvScope, pvFilter, pvFiltered, pvConfirmDialog,
      devStatus, cmdLive, fcShort, swapShort, varLabel, isEditingCmd, syncVarForms, getCmdVarVal,
      pvSourceBadge, loadProcessVars,
      loadAll, addDevice, saveDevice, removeDevice, testDevice, scanDevice,
      addCmd, startEditCmd, cancelEditCmd, saveCmd, deleteCmd, pollCmd
    };
  }
};

// ═══════════════════════════════════════════════════════════════
// HART CONFIG PAGE
// ═══════════════════════════════════════════════════════════════
const HartConfigPage = {
  name: 'HartConfigPage',
  template: `
  <div class="p-4 flex flex-col gap-4">
    <!-- Header -->
    <div class="flex items-center justify-between flex-wrap gap-3">
      <div>
        <h1 class="text-xl font-bold text-text-primary tracking-wide">⚡ Configuración Modbus HART</h1>
        <p class="text-xs text-text-secondary mt-0.5">Tags fijos por slot. Edita la descripción, el HART Device y la variable destino de cada PV (instrumento de proceso o variable interna).</p>
      </div>
      <div class="flex gap-2 flex-wrap">
        <button @click="loadLive"
                class="px-3 py-1.5 bg-gray-700 hover:brightness-110 text-white text-xs font-bold rounded transition-all">
          ↻ Leer Estado
        </button>
        <button @click="saveConnection"
                class="px-3 py-1.5 bg-accent-green hover:brightness-110 text-white text-xs font-bold rounded transition-all">
          💾 Guardar Conexión Gateway
        </button>
        <button v-if="connForm.mode === 'tcp'"
                @click="rebootGateway"
                :disabled="rebooting"
                class="px-3 py-1.5 bg-accent-red hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold rounded transition-all">
          ⚡ Reiniciar Gateway (Reboot)
        </button>
      </div>
    </div>

    <!-- Estado de conexión + parámetros RTU/TCP -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

      <!-- Card estado -->
      <div class="bg-bg-card border rounded-xl p-4 flex flex-col gap-3"
           :style="{borderColor: liveState.connected ? '#27a766' : '#e55353'}">
        <div class="flex items-center gap-3">
          <!-- Indicador pulsante -->
          <span class="relative flex h-6 w-6 items-center justify-center flex-shrink-0">
            <span v-if="liveState.connected"
                  class="animate-ping absolute inline-flex h-4 w-4 rounded-full opacity-50"
                  style="background:#27a766"></span>
            <span class="relative inline-flex rounded-full h-4 w-4"
                  :style="{background: liveState.connected ? '#27a766' : '#e55353'}"></span>
          </span>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-bold text-text-primary">
              {{ liveState.connected ? '✅ Gateway HART Conectado' : liveState.stale ? '🟡 Sin Datos (Stale)' : '🔴 Gateway HART Desconectado' }}
            </div>
            <div class="text-xs text-text-secondary">
              Última lectura: {{ liveState.ts || '--' }}
              <span v-if="liveState.connected" class="ml-2 text-accent-green font-mono">
                · {{ liveState.read_ms }} ms · {{ liveState.block_mode ? 'Bloque' : 'Ind.' }} · FC{{ liveState.fc_used }}
              </span>
              <span v-if="liveState.data_age_s > 1" class="ml-2" :class="liveState.stale ? 'text-yellow-400' : 'text-text-secondary'">
                (hace {{ liveState.data_age_s }} s)
              </span>
            </div>
            <!-- Mensaje de error -->
            <div v-if="!liveState.connected && liveState.last_error"
                 class="text-xs text-red-400 mt-0.5 truncate" :title="liveState.last_error">
              ⚠ {{ liveState.last_error }}
            </div>
            <!-- Contador de reintento -->
            <div v-if="!liveState.connected && liveState.retry_in_s > 0"
                 class="text-xs text-yellow-400 mt-0.5">
              🔁 Reintentando en {{ liveState.retry_in_s }} s
            </div>
            <div v-if="!liveState.connected && liveState.retry_in_s === 0"
                 class="text-xs text-blue-400 mt-0.5 animate-pulse">
              ⏳ Intentando conectar...
            </div>
          </div>
        </div>
        <div class="grid gap-2 text-center grid-cols-2">
          <template v-if="liveState.mode === 'tcp'">
            <div class="bg-bg-primary rounded-lg p-2">
              <div class="text-xs text-text-secondary">IP</div>
              <div class="text-sm font-mono font-bold text-accent-yellow">{{ liveState.ip || '--' }}</div>
            </div>
            <div class="bg-bg-primary rounded-lg p-2">
              <div class="text-xs text-text-secondary">Puerto</div>
              <div class="text-sm font-mono font-bold text-accent-yellow">{{ liveState.port || '--' }}</div>
            </div>
          </template>
          <template v-else>
            <div class="bg-bg-primary rounded-lg p-2">
              <div class="text-xs text-text-secondary">COM</div>
              <div class="text-sm font-mono font-bold text-accent-yellow">{{ liveState.com_port || '--' }}</div>
            </div>
            <div class="bg-bg-primary rounded-lg p-2">
              <div class="text-xs text-text-secondary">Baudrate</div>
              <div class="text-sm font-mono font-bold text-accent-yellow">{{ liveState.baudrate || '--' }}</div>
            </div>
          </template>
        </div>
      </div>

      <!-- Card edición de conexión -->
      <div class="bg-bg-card border border-border rounded-xl p-4 flex flex-col gap-3">
        <div class="text-sm font-bold text-text-primary mb-1">⚙️ Parámetros de Conexión Gateway</div>
        <div class="flex flex-col gap-1">
          <label class="text-xs text-text-secondary">Modo de Comunicación</label>
          <select v-model="connForm.mode"
                  class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
            <option value="tcp">Modbus TCP/IP (Ethernet) - Por defecto</option>
            
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <template v-if="connForm.mode === 'tcp'">
            <div class="flex flex-col gap-1">
              <label class="text-xs text-text-secondary">Dirección IP</label>
              <input v-model="connForm.ip" placeholder="192.168.255.1"
                     class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs text-text-secondary">Puerto TCP</label>
              <input v-model.number="connForm.port" type="number"
                     class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
            </div>
          </template>
          <template v-if="connForm.mode === 'rtu'">
            <div class="flex flex-col gap-1">
              <label class="text-xs text-text-secondary">Puerto COM</label>
              <input v-model="connForm.com_port" placeholder="COM3"
                     class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue font-mono" />
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs text-text-secondary">Baudrate</label>
              <select v-model.number="connForm.baudrate"
                      class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1.5 outline-none focus:border-accent-blue">
                <option>1200</option><option>2400</option><option>4800</option>
                <option>9600</option><option>19200</option><option>38400</option>
                <option>57600</option><option>115200</option>
              </select>
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Tabla de Instrumentos HART -->
    <div class="bg-bg-card border border-border rounded-xl overflow-hidden">
      <div class="px-4 py-3 border-b border-border flex items-center justify-between">
        <span class="text-sm font-bold text-text-primary">📥 Instrumentos HART (Mapeo por Slot)</span>
        <span class="text-xs text-text-secondary font-mono">Edita ✏️ para asignar cada PV a una variable del sistema</span>
        <datalist id="hart-var-list"><option v-for="v in allVars" :key="v.var_name" :value="v.var_name">{{ v.label }}</option></datalist>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-border bg-bg-primary">
              <th class="px-3 py-2 text-left text-text-secondary font-semibold w-8">N°</th>
              <th class="px-3 py-2 text-left text-text-secondary font-semibold w-36">Tag / Rol</th>
              <th class="px-3 py-2 text-left text-text-secondary font-semibold">Descripción</th>
              <th class="px-3 py-2 text-center text-text-secondary font-semibold w-32">HART Device</th>
              <th class="px-3 py-2 text-center text-text-secondary font-semibold w-20">Estado</th>
              <th class="px-3 py-2 text-right text-text-secondary font-semibold min-w-[11rem]">
                PV1 <span class="text-text-secondary font-normal"></span>
              </th>
              <th class="px-3 py-2 text-right text-text-secondary font-semibold min-w-[11rem]">
                PV2 <span class="text-text-secondary font-normal"></span>
              </th>
              <th class="px-3 py-2 text-right text-text-secondary font-semibold min-w-[11rem]">
                PV3 <span class="text-text-secondary font-normal"></span>
              </th>
              <th class="px-3 py-2 text-right text-text-secondary font-semibold min-w-[11rem]">
                PV4 <span class="text-text-secondary font-normal"></span>
              </th>
              <th class="px-3 py-2 text-center text-text-secondary font-semibold w-16">Editar</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ch in mergedHartChannels" :key="ch.channel_idx"
                class="border-b border-border hover:bg-text-primary/5 transition-colors"
                :class="!ch.enabled ? 'opacity-40' : ''">

              <!-- N° -->
              <td class="px-3 py-2 text-text-secondary font-mono text-center">{{ ch.channel_idx + 1 }}</td>

              <!-- Tag/Rol FIJO -->
              <td class="px-3 py-2">
                <span class="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide"
                      :class="ROLES[ch.instrument_type]?.badgeCls || 'bg-gray-700 text-text-secondary'">
                  {{ ROLES[ch.instrument_type]?.label || 'Sin asignar' }}
                </span>
              </td>

              <!-- Descripción: editable o sólo lectura -->
              <td class="px-3 py-2">
                <input v-if="editingCh === ch.channel_idx"
                       v-model="editForms[ch.channel_idx].description"
                       class="bg-bg-primary border border-border text-text-primary text-xs rounded px-2 py-1 w-full outline-none focus:border-accent-blue" />
                <span v-else class="text-text-primary font-medium">{{ ch.desc || '—' }}</span>
              </td>

              <!-- HART Device: editable o sólo lectura -->
              <td class="px-3 py-2 text-center">
                <div v-if="editingCh === ch.channel_idx" class="flex flex-col gap-1.5 items-center">
                  <select v-model.number="editForms[ch.channel_idx].hart_device_index"
                          class="bg-bg-primary border border-accent-yellow/60 text-text-primary text-xs rounded px-1.5 py-1 outline-none focus:border-accent-yellow font-mono">
                    <option v-for="n in Array.from({length: 15}, (_, i) => i)" :key="n" :value="n">
                      HART Device {{ n }}
                    </option>
                  </select>
                  <label class="inline-flex items-center gap-1 text-[10px] text-text-secondary cursor-pointer">
                    <input type="checkbox" v-model="editForms[ch.channel_idx].enabled" />
                    Habilitado
                  </label>
                </div>
                <div v-else class="flex flex-col items-center gap-0.5 leading-tight">
                  <span class="font-mono font-bold text-accent-yellow text-xs">HART Device {{ ch.hart_device_index }}</span>
                  <span class="text-[9px] text-text-secondary font-mono">reg {{ 1300 + ch.hart_device_index * 10 }}</span>
                </div>
              </td>

              <!-- Estado -->
              <td class="px-3 py-2 text-center">
                <span v-if="!ch.enabled"
                      class="px-2 py-0.5 text-xs font-bold rounded bg-gray-800 text-text-secondary">DESC.</span>
                <span v-else-if="ch.connected"
                      class="px-2 py-0.5 text-xs font-bold rounded bg-green-900/60 text-green-300">CONECTADO</span>
                <span v-else
                      class="px-2 py-0.5 text-xs font-bold rounded bg-red-900/60 text-red-300">ERROR</span>
              </td>

              <!-- PV1 -->
              <td class="px-3 py-2 text-right font-mono">
                <div class="whitespace-nowrap" :class="(ch.enabled && !ch.connected) ? 'text-red-400 font-bold' : 'text-text-primary'">{{ (ch.enabled && !ch.connected) ? '0.0000000000' : fmtValue(ch.pv1) }}</div>
                <input v-if="editingCh === ch.channel_idx" v-model="editForms[ch.channel_idx].pv1_var" list="hart-var-list" placeholder="→ variable…" class="mt-1 w-28 bg-bg-primary border border-accent-yellow/60 text-text-primary text-[10px] rounded px-1 py-0.5 outline-none focus:border-accent-yellow font-mono text-right" />
                <div v-else class="text-[9px] text-text-secondary" :class="ch.pv1_var ? 'text-accent-yellow font-bold' : ''">{{ ch.pv1_var ? '→ ' + ch.pv1_var : (ROLES[ch.instrument_type]?.pv1lbl || 'EU') }}</div>
              </td>
              <!-- PV2 -->
              <td class="px-3 py-2 text-right font-mono">
                <div class="whitespace-nowrap" :class="(ch.enabled && !ch.connected) ? 'text-red-400 font-bold' : 'text-text-primary'">{{ (ch.enabled && !ch.connected) ? '0.0000000000' : fmtValue(ch.pv2) }}</div>
                <input v-if="editingCh === ch.channel_idx" v-model="editForms[ch.channel_idx].pv2_var" list="hart-var-list" placeholder="→ variable…" class="mt-1 w-28 bg-bg-primary border border-accent-yellow/60 text-text-primary text-[10px] rounded px-1 py-0.5 outline-none focus:border-accent-yellow font-mono text-right" />
                <div v-else class="text-[9px] text-text-secondary" :class="ch.pv2_var ? 'text-accent-yellow font-bold' : ''">{{ ch.pv2_var ? '→ ' + ch.pv2_var : (ROLES[ch.instrument_type]?.pv2lbl || 'EU') }}</div>
              </td>
              <!-- PV3 -->
              <td class="px-3 py-2 text-right font-mono">
                <div class="whitespace-nowrap" :class="(ch.enabled && !ch.connected) ? 'text-red-400 font-bold' : 'text-text-primary'">{{ (ch.enabled && !ch.connected) ? '0.0000000000' : fmtValue(ch.pv3) }}</div>
                <input v-if="editingCh === ch.channel_idx" v-model="editForms[ch.channel_idx].pv3_var" list="hart-var-list" placeholder="→ variable…" class="mt-1 w-28 bg-bg-primary border border-accent-yellow/60 text-text-primary text-[10px] rounded px-1 py-0.5 outline-none focus:border-accent-yellow font-mono text-right" />
                <div v-else class="text-[9px] text-text-secondary" :class="ch.pv3_var ? 'text-accent-yellow font-bold' : ''">{{ ch.pv3_var ? '→ ' + ch.pv3_var : (ROLES[ch.instrument_type]?.pv3lbl || 'EU') }}</div>
              </td>
              <!-- PV4 -->
              <td class="px-3 py-2 text-right font-mono">
                <div class="whitespace-nowrap" :class="(ch.enabled && !ch.connected) ? 'text-red-400 font-bold' : 'text-text-primary'">{{ (ch.enabled && !ch.connected) ? '0.0000000000' : fmtValue(ch.pv4) }}</div>
                <input v-if="editingCh === ch.channel_idx" v-model="editForms[ch.channel_idx].pv4_var" list="hart-var-list" placeholder="→ variable…" class="mt-1 w-28 bg-bg-primary border border-accent-yellow/60 text-text-primary text-[10px] rounded px-1 py-0.5 outline-none focus:border-accent-yellow font-mono text-right" />
                <div v-else class="text-[9px] text-text-secondary" :class="ch.pv4_var ? 'text-accent-yellow font-bold' : ''">{{ ch.pv4_var ? '→ ' + ch.pv4_var : (ROLES[ch.instrument_type]?.pv4lbl || 'EU') }}</div>
              </td>

              <!-- Editar -->
              <td class="px-3 py-2 text-center">
                <button v-if="editingCh !== ch.channel_idx"
                        @click="startEdit(ch)"
                        class="px-2 py-0.5 text-xs bg-accent-blue hover:brightness-110 text-white rounded transition-all">✏️</button>
                <div v-else class="flex gap-1 justify-center">
                  <button @click="saveCh(ch)"
                          class="px-2 py-0.5 text-xs bg-accent-green hover:brightness-110 text-white rounded">✓</button>
                  <button @click="editingCh = null"
                          class="px-2 py-0.5 text-xs bg-gray-600 hover:brightness-110 text-text-primary rounded">✕</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Leyenda de roles -->
    <div class="bg-bg-card border border-border rounded-xl p-4">
      <div class="text-xs font-bold text-text-secondary mb-2 uppercase tracking-wide">Leyenda de Roles — Variables inyectadas</div>
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
        <div v-for="(r, key) in ROLES" :key="key" class="flex flex-col gap-0.5 bg-bg-primary rounded-lg p-2 border border-border">
          <span class="px-1.5 py-0.5 rounded text-[10px] font-bold mb-1 w-fit" :class="r.badgeCls">{{ r.label }}</span>
          <div class="text-[10px] text-text-secondary">PV1: <span class="text-text-secondary">{{ r.pv1lbl }}</span></div>
          <div class="text-[10px] text-text-secondary">PV2: <span class="text-text-secondary">{{ r.pv2lbl }}</span></div>
          <div class="text-[10px] text-text-secondary">PV3: <span class="text-text-secondary">{{ r.pv3lbl }}</span></div>
          <div class="text-[10px] text-text-secondary">PV4: <span class="text-text-secondary">{{ r.pv4lbl }}</span></div>
          <div v-if="r.injects" class="mt-1 text-[9px] text-accent-yellow font-mono">→ {{ r.injects }}</div>
        </div>
      </div>
    </div>

    <!-- Toast -->
    <transition name="fade">
      <div v-if="toast.show"
           class="fixed bottom-6 right-6 px-4 py-2 rounded-lg text-sm font-bold shadow-xl z-50"
           :class="toast.ok ? 'bg-accent-green text-white' : 'bg-accent-red text-white'">
        {{ toast.msg }}
      </div>
    </transition>
  </div>`,
  setup() {
    const liveChannels = ref([]);
    const liveState = ref({ connected: false, stale: false, last_error: '', ts: '', retry_in_s: 0, read_ms: 0, block_mode: true, fc_used: 4, ip: '', port: '', mode: 'tcp', com_port: '', baudrate: 9600, data_age_s: 0 });
    const connForm = reactive({
      mode: 'tcp', ip: '192.168.255.1', port: 502,
      com_port: 'COM3', baudrate: 9600, slave_id: 1, start_address: 618
    });
    const dbConfig = ref([]);
    const editingCh = ref(null);
    const editForms = reactive({});
    const toast = reactive({ show: false, ok: true, msg: '' });

    // ── Definición de roles fijos (coincide con instrument_type en BD) ──────
    const ROLES = {
      LAMINAR_A: {
        label: 'Laminar A',
        badgeCls: 'bg-yellow-900/70 text-yellow-300 border border-yellow-700',
        pv1lbl: 'SCFH',
        pv2lbl: 'DP → r_PDT_01',
        pv3lbl: 'P [psia]',
        pv4lbl: 'T [°C]',
        injects: 'r_PDT_01 ← PV2'
      },
      WEDGE_LIQ: {
        label: 'Wedge Líquido',
        badgeCls: 'bg-blue-900/70 text-blue-300 border border-blue-700',
        pv1lbl: 'SCFH',
        pv2lbl: 'DP → r_PDT_02',
        pv3lbl: 'P → r_P_Oil',
        pv4lbl: 'T → r_T_Oil',
        injects: 'r_PDT_02 | r_P_Oil | r_T_Oil_C/F'
      },
      WEDGE_GAS: {
        label: 'Wedge Gas',
        badgeCls: 'bg-green-900/70 text-green-300 border border-green-700',
        pv1lbl: 'SCFH',
        pv2lbl: 'DP → r_DP_gas',
        pv3lbl: 'P → r_P_Gas',
        pv4lbl: 'T → r_T_Gas',
        injects: 'r_DP_gas | r_P_Gas | r_T_Gas'
      },
      LAMINAR_B: {
        label: 'Laminar B',
        badgeCls: 'bg-orange-900/70 text-orange-300 border border-orange-700',
        pv1lbl: 'SCFH',
        pv2lbl: 'DP → r_PDT_03',
        pv3lbl: 'P [psia]',
        pv4lbl: 'T [°C]',
        injects: 'r_PDT_03 ← PV2'
      },
      NIVEL: {
        label: 'Nivel (LIT)',
        badgeCls: 'bg-purple-900/70 text-purple-300 border border-purple-700',
        pv1lbl: '% → r_LIT_001',
        pv2lbl: 'DP [inH2O]',
        pv3lbl: 'P [psia]',
        pv4lbl: 'T [°C]',
        injects: 'r_LIT_001 ← PV1'
      },
      CORTE_AGUA: {
        label: 'Corte de Agua (WC)',
        badgeCls: 'bg-teal-900/70 text-teal-300 border border-teal-700',
        pv1lbl: '% → r_WC',
        pv2lbl: 'r_temp_wc',
        pv3lbl: 'digits_wc',
        pv4lbl: 'Desconocido',
        injects: 'r_WC ← PV1'
      },
      NIVEL_AUXILIAR: {
        label: 'Nivel Auxiliar',
        badgeCls: 'bg-indigo-900/70 text-indigo-300 border border-indigo-700',
        pv1lbl: 'inH2O → dp_nivel_aux',
        pv2lbl: 'EU',
        pv3lbl: 'EU',
        pv4lbl: 'EU',
        injects: 'dp_nivel_aux ← PV1 → r_nivel_aux (%)'
      },
      NONE: {
        label: 'Sin asignar',
        badgeCls: 'bg-gray-700 text-text-secondary',
        pv1lbl: 'EU', pv2lbl: 'EU', pv3lbl: 'EU', pv4lbl: 'EU',
        injects: null
      }
    };

    function showToast(msg, ok = true) {
      toast.msg = msg; toast.ok = ok; toast.show = true;
      setTimeout(() => { toast.show = false; }, 2500);
    }

    async function loadConfig() {
      try {
        const d = await (await fetch('/api/hart/config')).json();
        Object.assign(connForm, d);
      } catch (e) { }
    }

    async function saveConnection() {
      try {
        const r = await fetch('/api/hart/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(connForm),
        });
        showToast(r.ok ? '✅ Configuración de conexión HART guardada' : '❌ Error al guardar', r.ok);
      } catch (e) { showToast('❌ Error de red', false); }
    }

    const rebooting = ref(false);

    async function rebootGateway() {
      if (!confirm("¿Está seguro de que desea reiniciar el Gateway ICP DAS HRT-711?\nSe perderá la conexión durante aproximadamente 15 segundos.")) return;
      rebooting.value = true;
      showToast("⏳ Enviando comando de reinicio...");
      try {
        const r = await fetch('/api/hart/reboot', { method: 'POST' });
        const d = await r.json();
        if (r.ok && d.ok) {
          showToast("⚡ " + d.message);
          setTimeout(() => { loadLive(); }, 15000);
        } else {
          showToast("❌ Error: " + (d.error || "No se pudo reiniciar"), false);
        }
      } catch (e) { showToast("❌ Error de red", false); }
      finally { rebooting.value = false; }
    }

    async function loadDbConfig() {
      try {
        const d = await (await fetch('/api/hart/config/channels')).json();
        dbConfig.value = d;
      } catch (e) { }
    }

    function applyLivePayload(d) {
      if (!d) return;
      liveChannels.value = d.channels || [];
      liveState.value = {
        connected: d.connected, stale: d.stale, last_error: d.last_error,
        ts: d.ts, retry_in_s: d.retry_in_s,
        read_ms: d.read_ms ?? 0, block_mode: d.block_mode ?? true, fc_used: d.fc_used ?? 4,
        ip: d.ip, port: d.port, mode: d.mode, com_port: d.com_port, baudrate: d.baudrate, data_age_s: d.data_age_s
      };
    }

    let _loadingLive = false;
    async function loadLive() {
      if (_loadingLive) return;
      _loadingLive = true;
      try {
        const d = await (await fetch('/api/hart/live')).json();
        applyLivePayload(d);
      } catch (e) { } finally {
        _loadingLive = false;
      }
    }

    function startEdit(ch) {
      editingCh.value = ch.channel_idx;
      editForms[ch.channel_idx] = {
        description:         ch.desc || '',
        hart_device_index:   ch.hart_device_index,
        enabled:             ch.enabled,
        pv1_var: ch.pv1_var || '', pv2_var: ch.pv2_var || '', pv3_var: ch.pv3_var || '', pv4_var: ch.pv4_var || '',
      };
    }

    async function saveCh(ch) {
      const f = editForms[ch.channel_idx];
      // Avisar si alguna variable ya está en uso en otro lado
      const wanted = [f.pv1_var, f.pv2_var, f.pv3_var, f.pv4_var].map(x => (x || '').trim()).filter(Boolean);
      if (wanted.length && f.enabled) {
        try {
          const cr = await fetch('/api/hart/check_vars', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channel_idx: ch.channel_idx, vars: wanted }),
          });
          const conflicts = (await cr.json()).conflicts || [];
          if (conflicts.length) {
            const lines = conflicts.map(c => `• ${c.var}  →  ya en uso en: ${c.where}` + (c.releasable ? '' : '  (NO se puede liberar: esa fuente seguirá escribiendo)'));
            if (!confirm('⚠️ Estas variables ya están en uso en otro lado y se MODIFICARán (HART tomará el control):\n\n' + lines.join('\n') + '\n\n¿Continuar?')) return;
          }
        } catch (e) { }
      }
      try {
        const r = await fetch('/api/hart/config/channels', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channel_idx:         ch.channel_idx,
            v_name:              ch.v_name,
            description:         f.description,
            hart_device_index:   f.hart_device_index,
            hart_device_address: f.hart_device_index,   // alias
            enabled:             f.enabled,
            instrument_type:     ch.instrument_type,     // rol fijo: siempre el del slot
            pv1_var: (f.pv1_var || '').trim(), pv2_var: (f.pv2_var || '').trim(),
            pv3_var: (f.pv3_var || '').trim(), pv4_var: (f.pv4_var || '').trim(),
          }),
        });
        if (r.ok) {
          const resJson = await r.json();
          if (resJson.message) showToast(`ℹ️ ${resJson.message}`);
          else showToast(`✅ ${ch.instrument_type} → HART Device ${f.hart_device_index} (reg ${1300 + f.hart_device_index * 10})`);
          editingCh.value = null;
          await loadDbConfig();
          await loadLive();
        } else {
          showToast('❌ Error al guardar', false);
        }
      } catch (e) { showToast('❌ Error de red', false); }
    }

    const mergedHartChannels = computed(() => {
      const dbByIdx = {};
      dbConfig.value.forEach(c => { dbByIdx[c.channel_idx] = c; });

      return Array.from({ length: 15 }, (_, i) => {
        const dbCh = dbByIdx[i] || {};
        const liveCh = liveChannels.value.find(ch => ch.channel_idx === i) || {};

        const devIndex = dbCh.hart_device_index !== undefined ? Number(dbCh.hart_device_index) : i;

        return {
          channel_idx:       i,
          v_name:            dbCh.v_name || `HART_CH${i}`,
          desc:              dbCh.description || `Instrumento HART ${i + 1}`,
          instrument_type:   dbCh.instrument_type || 'NONE',
          hart_device_index: devIndex,
          enabled:           dbCh.enabled !== undefined ? !!dbCh.enabled : (i === 0),
          pv1_var: dbCh.pv1_var || '', pv2_var: dbCh.pv2_var || '', pv3_var: dbCh.pv3_var || '', pv4_var: dbCh.pv4_var || '',
          connected:         liveCh.connected || false,
          error:             liveCh.error || null,
          pv1:               liveCh.pv1 || { value: 0.0, unit: '-' },
          pv2:               liveCh.pv2 || { value: 0.0, unit: '-' },
          pv3:               liveCh.pv3 || { value: 0.0, unit: '-' },
          pv4:               liveCh.pv4 || { value: 0.0, unit: '-' },
        };
      });
    });

    const isGatewayConnected = computed(() => liveChannels.value.some(ch => ch.connected || ch.error === 'Desc.'));
    const fmtValue = pv => pv && pv.value !== undefined && pv.value !== null
      ? parseFloat(pv.value).toFixed(10) + ' ' + (pv.unit || '')
      : '—';

    let liveTimer;
    const allVars = ref([]);
    async function loadAllVars() {
      try { allVars.value = await (await fetch('/api/modbus_rtu/process_vars?scope=all')).json(); } catch (e) { }
    }
    onMounted(() => {
      loadConfig(); loadDbConfig(); loadLive(); loadAllVars();
      if (window._appSocket) {
        window._appSocket.on('hart_live', applyLivePayload);
      }
      liveTimer = setInterval(() => {
        if (!window._appSocket || !window._appSocket.connected) {
          loadLive();
        }
      }, 2000);
    });
    onUnmounted(() => {
      clearInterval(liveTimer);
      if (window._appSocket) {
        window._appSocket.off('hart_live', applyLivePayload);
      }
    });

    return {
      liveChannels, liveState, connForm, dbConfig, editingCh, editForms, toast,
      loadLive, saveConnection, startEdit, saveCh, mergedHartChannels,
      fmtValue, rebooting, rebootGateway, ROLES, allVars
    };
  }
};


// ═══════════════════════════════════════════════════════════════
// CALIBRACION PAGE
// ═══════════════════════════════════════════════════════════════
const CalibracionPage = {
  name: 'CalibracionPage',
  emits: ['toast'],
  template: `
  <div class="p-4 flex flex-col gap-4 h-full overflow-y-auto w-full">

    <!-- Header -->
    <div class="flex items-center justify-between flex-shrink-0">
      <div>
        <h1 class="text-xl font-bold text-text-primary tracking-wide"> Datos de Calibración</h1>
        <p class="text-xs text-text-secondary mt-0.5">Parámetros físicos de los medidores — Los campos con fondo oscuro son solo lectura (calculados por el PLC)</p>
      </div>
      <button @click="guardarTodo"
        class="px-4 py-2 bg-accent-green hover:brightness-110 text-white text-sm font-bold rounded-lg transition-all shadow-lg flex items-center gap-2">
        💾 Guardar Todo
      </button>
    </div>

    <!-- Grid de 3 paneles -->
    <div class="grid grid-cols-3 gap-4 flex-shrink-0">

      <!-- ══ PANEL 1: WEDGE GAS ══ -->
      <div class="calib-panel">
        <div class="calib-panel-header"> Wedge Gas</div>
        <div class="calib-body">

          <div class="calib-row">
            <span class="calib-label">D (mm)</span>
            <input class="calib-input" type="number" step="0.01" v-model.number="form.r_D_wedge_gas" />
          </div>
          <div class="calib-row">
            <span class="calib-label">h (mm)</span>
            <input class="calib-input" type="number" step="0.01" v-model.number="form.r_h_wedge_gas" />
          </div>
          <div class="calib-row">
            <span class="calib-label">Factor de Calibración</span>
            <input class="calib-input" type="number" step="any" v-model.number="form.r_K_wedge_gas" />
          </div>

          <div class="calib-divider"></div>

          <div class="calib-row">
            <span class="calib-label">DP (inH₂O)</span>
            <span class="calib-readonly">{{ fmtC(data.r_DP_gas, 2) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">β (Beta)</span>
            <span class="calib-readonly">{{ fmtC(data.r_Beta_mp, 4) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">Ao (mm²)</span>
            <span class="calib-readonly">{{ fmtC(data.r_Ao_mp, 6) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">Y1</span>
            <span class="calib-readonly">{{ fmtC(data.r_Y1, 4) }}</span>
          </div>
        </div>
      </div>

      <!-- ══ PANEL 2: WEDGE CRUDO ══ -->
      <div class="calib-panel">
        <div class="calib-panel-header"> Calibración Wedge Crudo</div>
        <div class="calib-body">

          <div class="calib-row">
            <span class="calib-label">Diámetro Tubo (mm)</span>
            <input class="calib-input" type="number" step="0.01" v-model.number="form.r_D_Wedge" />
          </div>
          <div class="calib-row">
            <span class="calib-label">Relación H/D</span>
            <input class="calib-input" type="number" step="0.001" v-model.number="form.r_m" />
          </div>

          <div class="calib-divider"></div>

          <div class="flex flex-col gap-1.5">
            <span class="calib-label">Método de Cálculo</span>
            <div class="grid grid-cols-2 gap-1.5">
              <button type="button"
                      @click="form.b_Wedge_Modo_K_Manual = false"
                      class="px-2 py-1.5 rounded text-[11px] font-bold border transition-all"
                      :class="!form.b_Wedge_Modo_K_Manual ? 'bg-accent-blue text-white border-accent-blue' : 'bg-bg-primary text-text-secondary border-border hover:text-text-primary'">
                Polinomio Qliq (A..D)
              </button>
              <button type="button"
                      @click="form.b_Wedge_Modo_K_Manual = true"
                      class="px-2 py-1.5 rounded text-[11px] font-bold border transition-all"
                      :class="form.b_Wedge_Modo_K_Manual ? 'bg-accent-blue text-white border-accent-blue' : 'bg-bg-primary text-text-secondary border-border hover:text-text-primary'">
                Factor K Manual
              </button>
            </div>
          </div>

          <template v-if="!form.b_Wedge_Modo_K_Manual">
            <div class="calib-row">
              <span class="calib-label">Factor A</span>
              <input class="calib-input" type="number" step="any" v-model.number="form.r_K_wedge_A" />
            </div>
            <div class="calib-row">
              <span class="calib-label">Factor B</span>
              <input class="calib-input" type="number" step="any" v-model.number="form.r_K_wedge_B" />
            </div>
            <div class="calib-row">
              <span class="calib-label">Factor C</span>
              <input class="calib-input" type="number" step="any" v-model.number="form.r_K_wedge_C" />
            </div>
            <div class="calib-row">
              <span class="calib-label">Factor D</span>
              <input class="calib-input" type="number" step="any" v-model.number="form.r_K_wedge_D" />
            </div>
          </template>
          <template v-else>
            <div class="calib-row" title="Factor K directo ingresado por el usuario para la ecuación física de la cuña">
              <span class="calib-label">Factor de Calibración K</span>
              <input class="calib-input" type="number" step="any" v-model.number="form.r_K_wedge_manual" />
            </div>
          </template>

          <div class="calib-divider"></div>

          <div v-if="!form.b_Wedge_Modo_K_Manual" class="calib-row" title="Q = max(0, A·ΔP³ + B·ΔP² + C·ΔP + D) [BPD, ΔP en inH₂O]. Luego se aplica (1 - GVF/100)">
            <span class="calib-label">Q Polinomio (BPD)</span>
            <span class="calib-readonly">{{ fmtC(qPoliCalc, 2) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">Delta P (inH₂O)</span>
            <span class="calib-readonly">{{ fmtC(data.r_PDT_02, 3) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">Reynolds</span>
            <span class="calib-readonly">{{ fmtC(data.r_RE_W, 1) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">Tasa Líquido (BPD)</span>
            <span class="calib-readonly">{{ fmtC(data.r_Qb_Liquido_W, 1) }}</span>
          </div>
        </div>
      </div>

      <!-- ══ PANEL 3: LAMINAR ══ -->
      <div class="calib-panel">
        <div class="calib-panel-header"> Calibración Laminar</div>
        <div class="calib-body">

          <div class="calib-row">
            <span class="calib-label">Diámetro Tubo (m)</span>
            <input class="calib-input" type="number" step="0.0001" v-model.number="form.r_d_L" />
          </div>
          <div class="calib-row">
            <span class="calib-label">Largo de Tubo (m)</span>
            <input class="calib-input" type="number" step="0.001" v-model.number="form.r_L" />
          </div>
          <div class="calib-row">
            <span class="calib-label">Número de Tubos</span>
            <input class="calib-input" type="number" step="1" v-model.number="form.r_N_Tubos" />
          </div>
          <div class="calib-row">
            <span class="calib-label">Factor A</span>
            <input class="calib-input" type="number" step="0.000001" v-model.number="form.r_AK_L" />
          </div>
          <div class="calib-row">
            <span class="calib-label">Factor B</span>
            <input class="calib-input" type="number" step="0.000001" v-model.number="form.r_BK_L" />
          </div>
          <div class="calib-row">
            <span class="calib-label">Factor C</span>
            <input class="calib-input" type="number" step="0.000001" v-model.number="form.r_CK_L" />
          </div>

          <div class="calib-divider"></div>

          <div class="calib-row">
            <span class="calib-label">DP Baja (inH₂O)</span>
            <span class="calib-readonly">{{ fmtC(data.r_PDT_03, 3) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">DP Alta (inH₂O)</span>
            <span class="calib-readonly">{{ fmtC(data.r_PDT_01, 3) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">Reynolds</span>
            <span class="calib-readonly">{{ fmtC(data.r_RE_L, 1) }}</span>
          </div>
          <div class="calib-row">
            <span class="calib-label">Tasa Mezcla (BPD)</span>
            <span class="calib-readonly">{{ fmtC(data.r_Qb_Liquido_L, 1) }}</span>
          </div>
        </div>
      </div>

    </div>

  </div>`,

  setup(_, { emit }) {
    const { ref, reactive, computed, onMounted, onUnmounted } = Vue;

    const data = reactive({  // solo-lectura (devueltos por el GET)
      r_DP_gas: 0, r_Beta_mp: 0, r_Ao_mp: 0, r_Y1: 0, r_k_mp: 0,
      r_K_wedge: 1, r_DP_W: 0, r_PDT_02: 0, r_RE_W: 0, r_Qb_Liquido_W: 0,
      r_PDT_03: 0, r_PDT_01: 0, r_RE_L: 0, r_Qb_Liquido_L: 0,
    });

    const form = reactive({  // editables
      // Wedge Gas
      r_D_wedge_gas: 0, r_h_wedge_gas: 0, r_K_wedge_gas: 1,
      // Wedge Crudo
      r_D_Wedge: 0, r_m: 0,
      b_Wedge_Modo_K_Manual: false,
      r_K_wedge_manual: 1,
      r_K_wedge_A: 0, r_K_wedge_B: 0, r_K_wedge_C: 0, r_K_wedge_D: 1,
      // Laminar
      r_d_L: 0, r_L: 0, r_N_Tubos: 0,
      r_AK_L: 0, r_BK_L: 0, r_CK_L: 0,
    });

    const qPoliCalc = computed(() => {
      const a  = Number(form.r_K_wedge_A) || 0;
      const b  = Number(form.r_K_wedge_B) || 0;
      const c  = Number(form.r_K_wedge_C) || 0;
      const d  = Number(form.r_K_wedge_D) || 0;
      const dp = Number(data.r_DP_W ?? data.r_PDT_02) || 0;
      return Math.max(0, a * Math.pow(dp, 3) + b * Math.pow(dp, 2) + c * dp + d);
    });

    const fmtC = (v, d = 3) =>
      (v !== undefined && v !== null) ? parseFloat(v).toFixed(d) : '—';

    async function cargar(incluirEditables = true) {
      try {
        const r = await fetch('/api/calibracion');
        const d = await r.json();
        // Llenar editables si se solicita (ej: en carga inicial o post-guardado)
        if (incluirEditables) {
          for (const k of Object.keys(form)) if (k in d) form[k] = d[k];
        }
        // Llenar solo-lectura
        for (const k of Object.keys(data)) if (k in d) data[k] = d[k];
      } catch (e) { /* sin conexión */ }
    }

    async function guardarTodo() {
      try {
        const r = await fetch('/api/calibracion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            r_K_wedge_gas: (form.r_K_wedge_gas !== '' && form.r_K_wedge_gas !== null && Number.isFinite(Number(form.r_K_wedge_gas))) ? Number(form.r_K_wedge_gas) : 1,
            b_Wedge_Modo_K_Manual: !!form.b_Wedge_Modo_K_Manual,
            r_K_wedge_manual: (form.r_K_wedge_manual !== '' && form.r_K_wedge_manual !== null && Number.isFinite(Number(form.r_K_wedge_manual))) ? Number(form.r_K_wedge_manual) : 1,
            r_K_wedge_A: Number(form.r_K_wedge_A) || 0,
            r_K_wedge_B: Number(form.r_K_wedge_B) || 0,
            r_K_wedge_C: Number(form.r_K_wedge_C) || 0,
            r_K_wedge_D: Number(form.r_K_wedge_D) || 0,
          }),
        });
        if (r.ok) {
          emit('toast', '✅ Calibración guardada en el SoftPLC');
          cargar(true); // Sincronizar editables tras guardar con éxito
        }
        else emit('toast', '❌ Error al guardar', 'error');
      } catch (e) { emit('toast', '❌ Error de red', 'error'); }
    }

    let timer;
    onMounted(() => { cargar(true); timer = setInterval(() => cargar(false), 2000); });
    onUnmounted(() => clearInterval(timer));

    return { form, data, qPoliCalc, fmtC, guardarTodo };
  }
};


// ═══════════════════════════════════════════════════════════════
// CONFIG INSTRUMENT 2 PAGE (Selección de Instrumentos)
// ═══════════════════════════════════════════════════════════════
const ConfigInstrument2Page = {
  name: 'ConfigInstrument2Page',
  props: ['instrumentSelection'],
  emits: ['toast'],
  template: `
  <div class="p-4 overflow-y-auto h-full">
    <div class="prof-panel-container">
      <h2 class="prof-panel-title">Selección de Instrumentos</h2>
      
      <div class="prof-grid">
        
        <!-- Control PID Gas -->
        <div class="prof-card">
          <div class="prof-card-header">
            <div class="prof-card-title">Control PID Gas</div>
            <span class="prof-badge" :class="instrumentSelection.b_Control_PID_Gas ? 'prof-badge-teal' : 'prof-badge-primary'">
              {{ instrumentSelection.b_Control_PID_Gas ? 'NIVEL' : 'PRESIÓN' }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="setSelection('b_Control_PID_Gas', false)" 
                    :class="['prof-btn', instrumentSelection.b_Control_PID_Gas ? 'inactive' : 'active active-primary']">
              PRESIÓN
            </button>
            <button @click="setSelection('b_Control_PID_Gas', true)" 
                    :class="['prof-btn', !instrumentSelection.b_Control_PID_Gas ? 'inactive' : 'active active-teal']">
              NIVEL
            </button>
          </div>
        </div>

        <!-- Selector de Nivel -->
        <div class="prof-card">
          <div class="prof-card-header">
            <div class="prof-card-title">Selector de Nivel</div>
            <span class="prof-badge" :class="instrumentSelection.b_PID_POSIC_SW ? 'prof-badge-secondary' : 'prof-badge-blue'">
              {{ instrumentSelection.b_PID_POSIC_SW ? 'LIT-01-Aux' : 'LIT-01' }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="setSelection('b_PID_POSIC_SW', false)" 
                    :class="['prof-btn', instrumentSelection.b_PID_POSIC_SW ? 'inactive' : 'active active-blue']">
              LIT-01
            </button>
            <button @click="setSelection('b_PID_POSIC_SW', true)" 
                    :class="['prof-btn', !instrumentSelection.b_PID_POSIC_SW ? 'inactive' : 'active active-secondary']">
              LIT-01-Aux
            </button>
          </div>
        </div>

        <!-- Instrumento Medidor de Gas -->
        <div class="prof-card" :class="{'prof-card-wide': instrumentSelection.b_Sw_Wedge_Gas}">
          <div class="prof-card-header">
            <div class="prof-card-title">💨 Instrumento Medidor de Gas</div>
            <span class="prof-badge" :class="instrumentSelection.b_Sw_Wedge_Gas ? 'prof-badge-teal' : 'prof-badge-purple'">
              {{ instrumentSelection.b_Sw_Wedge_Gas ? (instrumentSelection.b_Sw_Wedge_Gas_2 ? 'GAS MV' : 'GAS DP') : 'VORTEX' }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="setMedidorGas('VORTEX')" 
                    :class="['prof-btn', instrumentSelection.b_Sw_Wedge_Gas ? 'inactive' : 'active active-purple']">
              VORTEX
            </button>
            <button @click="setMedidorGas('GAS')" 
                    :class="['prof-btn', !instrumentSelection.b_Sw_Wedge_Gas ? 'inactive' : 'active active-teal']">
              GAS (DP/MV)
            </button>
          </div>

          <transition name="inst-fade">
            <div v-if="instrumentSelection.b_Sw_Wedge_Gas" class="prof-submenu">
              <div class="prof-submenu-label">► Seleccionar Tipo de Gas:</div>
              <div class="prof-btn-group">
                <button @click="setTipoGas('DP')"
                        :class="['prof-btn', instrumentSelection.b_Sw_Wedge_Gas_2 ? 'inactive' : 'active active-green']">
                  GAS DP
                </button>
                <button @click="setTipoGas('MV')"
                        :class="['prof-btn', !instrumentSelection.b_Sw_Wedge_Gas_2 ? 'inactive' : 'active active-orange']">
                  GAS MV
                </button>
              </div>
            </div>
          </transition>
        </div>

        <!-- Flujo de Diluente -->
        <div class="prof-card">
          <div class="prof-card-header">
            <div class="prof-card-title">💧 Flujo de Diluente</div>
            <span class="prof-badge" :class="instrumentSelection.b_SW_DIL_MEDIDO_CALC ? 'prof-badge-teal' : 'prof-badge-purple'">
              {{ instrumentSelection.b_SW_DIL_MEDIDO_CALC ? 'INSTRUMENTO' : 'MANUAL' }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="setDiluente('MANUAL')" 
                    :class="['prof-btn', instrumentSelection.b_SW_DIL_MEDIDO_CALC ? 'inactive' : 'active active-purple']">
              MANUAL
            </button>
            <button @click="setDiluente('INSTRUM')" 
                    :class="['prof-btn', !instrumentSelection.b_SW_DIL_MEDIDO_CALC ? 'inactive' : 'active active-teal']">
              INSTRUMENTO
            </button>
          </div>
        </div>

        <!-- Selector cuña de gas -->
        <div class="prof-card" :class="{'prof-card-wide': !instrumentSelection.b_AUTO_GAS_01}">
          <div class="prof-card-header">
            <div class="prof-card-title">🎛️ Selector cuña de gas</div>
            <span class="prof-badge" :class="instrumentSelection.b_AUTO_GAS_01 ? 'prof-badge-green' : 'prof-badge-purple'">
              {{ instrumentSelection.b_AUTO_GAS_01 ? 'AUTOMÁTICO' : (instrumentSelection.b_SEL_VLV_GAS_01 ? 'MANUAL (ALTA)' : 'MANUAL (BAJA)') }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="setCunaGas('MANUAL')" 
                    :class="['prof-btn', instrumentSelection.b_AUTO_GAS_01 ? 'inactive' : 'active active-purple']">
              MANUAL
            </button>
            <button @click="setCunaGas('AUTO')" 
                    :class="['prof-btn', !instrumentSelection.b_AUTO_GAS_01 ? 'inactive' : 'active active-green']">
              AUTOMÁTICO
            </button>
          </div>

          <transition name="inst-fade">
            <div v-if="!instrumentSelection.b_AUTO_GAS_01" class="prof-submenu">
              <div class="prof-submenu-label">► Selección de Válvula Manual:</div>
              <div class="prof-btn-group">
                <button @click="setVlvGas('BAJA')"
                        :class="['prof-btn', instrumentSelection.b_SEL_VLV_GAS_01 ? 'inactive' : 'active active-orange']">
                  BAJA
                </button>
                <button @click="setVlvGas('ALTA')"
                        :class="['prof-btn', !instrumentSelection.b_SEL_VLV_GAS_01 ? 'inactive' : 'active active-teal']">
                  ALTA
                </button>
              </div>
            </div>
          </transition>
        </div>

        <!-- Método de Medición de Líquido -->
        <div class="prof-card prof-card-wide">
          <div class="prof-card-header">
            <div class="prof-card-title"> Método de Medición de Líquido</div>
            <span class="prof-badge" :class="modoLiquidoBadgeClass.replace('badge-', 'prof-badge-')">{{ modoLiquidoLabel }}</span>
          </div>

          <!-- Nivel 1: Automatico / Manual -->
          <div class="prof-btn-group">
            <!-- AUTOMATICO: b_sw_AM_Laminar_Wedge_x = true -->
            <button @click="setModoLiquido('AUTOMATICO')"
                    :class="['prof-btn', !instrumentSelection.b_sw_AM_Laminar_Wedge_x ? 'inactive' : 'active active-green']">
              ⚡ AUTOMÁTICO
            </button>
            <!-- MANUAL: b_sw_AM_Laminar_Wedge_x = false -->
            <button @click="setModoLiquido('MANUAL')"
                    :class="['prof-btn', instrumentSelection.b_sw_AM_Laminar_Wedge_x ? 'inactive' : 'active active-blue']">
              🔧 MANUAL
            </button>
          </div>

          <!-- Nivel 2: Sub-selección (solo visible en MANUAL) -->
          <transition name="inst-fade">
            <div v-if="!instrumentSelection.b_sw_AM_Laminar_Wedge_x" class="prof-submenu mt-4">
              <div class="prof-submenu-label">► Seleccionar Método Manual:</div>
              <div class="prof-btn-group">
                <!-- LAMINAR: b_sw_AM_Laminar_Wedge_y = false -->
                <button @click="setModoManual('LAMINAR')"
                        :class="['prof-btn', instrumentSelection.b_sw_AM_Laminar_Wedge_y ? 'inactive' : 'active active-purple']">
                  🌀 LAMINAR
                </button>
                <!-- WEDGE: b_sw_AM_Laminar_Wedge_y = true -->
                <button @click="setModoManual('WEDGE')"
                        :class="['prof-btn', !instrumentSelection.b_sw_AM_Laminar_Wedge_y ? 'inactive' : 'active active-teal']">
                  🔷 WEDGE
                </button>
              </div>

              <!-- Nivel 3: Sub-selección Transmisor Laminar -->
              <transition name="inst-fade">
                <div v-if="!instrumentSelection.b_sw_AM_Laminar_Wedge_y" class="mt-4 pt-4" style="border-top: 1px dashed rgba(255,255,255,0.1);">
                  <div class="prof-submenu-label">► Transmisor Laminar:</div>
                  <div class="prof-btn-group">
                    <!-- AUTO: b_SEL_T_baja = false -->
                    <button @click="setTransmisorLaminar('AUTO')"
                            :class="['prof-btn', instrumentSelection.b_SEL_T_baja ? 'inactive' : 'active active-green']">
                      ⚡ AUTOMÁTICO
                    </button>
                    <!-- BAJA: b_SEL_T_baja = true -->
                    <button @click="setTransmisorLaminar('BAJA')"
                            :class="['prof-btn', !instrumentSelection.b_SEL_T_baja ? 'inactive' : 'active active-orange']">
                      🔽 BAJA
                    </button>
                  </div>
                </div>
              </transition>
            </div>
          </transition>
        </div>

      </div>

      
    </div>
  </div>`,
  setup(props, { emit }) {
    async function updateSelection(payload) {
      // Merge with current state so we don't omit keys (backend defaults omitted keys to False)
      const fullPayload = { ...props.instrumentSelection, ...payload };
      try {
        const response = await fetch('/api/instrument_selection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fullPayload)
        });
        if (response.ok) {
          emit('toast', '✅ Configuración de instrumento actualizada');
        } else {
          emit('toast', '❌ Error al actualizar configuración', 'error');
        }
      } catch (e) {
        emit('toast', '❌ Error de red al actualizar', 'error');
      }
    }

    function toggleSelection(key) {
      const currentVal = props.instrumentSelection[key];
      updateSelection({ [key]: !currentVal });
    }

    function setSelection(key, val) {
      updateSelection({ [key]: val });
    }

    function setModoLiquido(modo) {
      if (modo === 'AUTOMATICO') {
        // Automatico: x = true, limpiar seleccion manual
        updateSelection({
          b_sw_AM_Laminar_Wedge_x: true,
          b_sw_AM_Laminar_Wedge_y: false,
          b_SEL_T_baja: false,
          b_SEL_LAMINAR: false,
        });
      } else {
        // Manual: x = false, dejar sub-selección al usuario
        updateSelection({
          b_sw_AM_Laminar_Wedge_x: false,
          b_sw_AM_Laminar_Wedge_y: false,
          b_SEL_T_baja: false,
          b_SEL_LAMINAR: false,
        });
      }
    }

    function setModoManual(metodo) {
      if (metodo === 'LAMINAR') {
        // Laminar: y = false. Se resetea T_baja a false por defecto.
        updateSelection({
          b_sw_AM_Laminar_Wedge_x: false,
          b_sw_AM_Laminar_Wedge_y: false,
          b_SEL_T_baja: false,
          b_SEL_LAMINAR: true,
        });
      } else if (metodo === 'WEDGE') {
        // Wedge: y = true
        updateSelection({
          b_sw_AM_Laminar_Wedge_x: false,
          b_sw_AM_Laminar_Wedge_y: true,
          b_SEL_T_baja: false,
          b_SEL_LAMINAR: false,
        });
      }
    }

    function setTransmisorLaminar(transmisor) {
      if (transmisor === 'AUTO') {
        updateSelection({ b_SEL_T_baja: false });
      } else if (transmisor === 'BAJA') {
        updateSelection({ b_SEL_T_baja: true });
      }
    }

    function setMedidorGas(tipo) {
      if (tipo === 'VORTEX') {
        updateSelection({ b_Sw_Wedge_Gas: false, b_Sw_Wedge_Gas_2: false });
      } else {
        updateSelection({ b_Sw_Wedge_Gas: true });
      }
    }

    function setTipoGas(tipo) {
      if (tipo === 'DP') {
        updateSelection({ b_Sw_Wedge_Gas_2: false });
      } else {
        updateSelection({ b_Sw_Wedge_Gas_2: true });
      }
    }

    function setDiluente(tipo) {
      if (tipo === 'MANUAL') {
        updateSelection({ b_SW_DIL_MEDIDO_CALC: false });
      } else {
        updateSelection({ b_SW_DIL_MEDIDO_CALC: true });
      }
    }

    function setCunaGas(tipo) {
      if (tipo === 'MANUAL') {
        updateSelection({ b_AUTO_GAS_01: false, b_SEL_VLV_GAS_01: false });
      } else {
        updateSelection({ b_AUTO_GAS_01: true });
      }
    }

    function setVlvGas(tipo) {
      if (tipo === 'BAJA') {
        updateSelection({ b_SEL_VLV_GAS_01: false });
      } else {
        updateSelection({ b_SEL_VLV_GAS_01: true });
      }
    }

    // Computed helpers para el badge de estado del método
    const { computed } = Vue;
    const modoLiquidoLabel = computed(() => {
      const sel = props.instrumentSelection;
      if (sel.b_sw_AM_Laminar_Wedge_x) return 'AUTO';
      if (sel.b_sw_AM_Laminar_Wedge_y) return 'MANUAL → WEDGE';
      if (sel.b_SEL_T_baja) return 'MANUAL → LAMINAR (BAJA)';
      return 'MANUAL → LAMINAR (AUTO)';
    });
    const modoLiquidoBadgeClass = computed(() => {
      const sel = props.instrumentSelection;
      if (sel.b_sw_AM_Laminar_Wedge_x) return 'badge-green';
      if (sel.b_sw_AM_Laminar_Wedge_y) return 'badge-teal';
      if (sel.b_SEL_T_baja) return 'badge-orange';
      return 'badge-purple';
    });

    return { 
      toggleSelection, setSelection, setModoLiquido, setModoManual, setTransmisorLaminar, 
      setMedidorGas, setTipoGas, setDiluente, setCunaGas, setVlvGas,
      modoLiquidoLabel, modoLiquidoBadgeClass 
    };
  }
};

// ═══════════════════════════════════════════════════════════════
// CONFIG INSTRUMENT 3 PAGE (Selección de Fórmulas)
// ═══════════════════════════════════════════════════════════════
const ConfigInstrument3Page = {
  name: 'ConfigInstrument3Page',
  emits: ['toast'],
  template: `
  <div class="p-4 overflow-y-auto h-full">
    <div class="prof-panel-container">
      <h2 class="prof-panel-title">Configuración Avanzada de Fórmulas</h2>
      
      <div class="prof-grid">
        
        <!-- Formula Viscosidad -->
        <div class="prof-card">
          <div class="prof-card-header">
            <div class="prof-card-title">Viscosidad del Crudo<br><span style="font-size: 11px; color: #9aa3af; font-family: 'Roboto Mono', monospace;">b_IHM_PB_miu</span></div>
            <span class="prof-badge" :class="formulas.b_IHM_PB_miu ? 'prof-badge-secondary' : 'prof-badge-primary'">
              {{ formulas.b_IHM_PB_miu ? 'Calculada' : 'Medida' }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="toggleFormula('b_IHM_PB_miu', 0)" 
                    :class="['prof-btn', formulas.b_IHM_PB_miu ? 'inactive' : 'active active-primary']">
              Fórmula 1 (Medida)
            </button>
            <button @click="toggleFormula('b_IHM_PB_miu', 1)" 
                    :class="['prof-btn', !formulas.b_IHM_PB_miu ? 'inactive' : 'active active-secondary']">
              Fórmula 2 (Calculada)
            </button>
          </div>
        </div>

        <!-- Formula Viscosidad Externa -->
        <div class="prof-card">
          <div class="prof-card-header">
            <div class="prof-card-title">Viscosidad Externa<br><span style="font-size: 11px; color: #9aa3af; font-family: 'Roboto Mono', monospace;">b_externa</span></div>
            <span class="prof-badge" :class="formulas.b_externa ? 'prof-badge-secondary' : 'prof-badge-purple'">
              {{ formulas.b_externa ? 'Exponencial' : 'Polinómica' }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="toggleFormula('b_externa', 0)" 
                    :class="['prof-btn', formulas.b_externa ? 'inactive' : 'active active-purple']">
              Fórmula 3 (Polinómica)
            </button>
            <button @click="toggleFormula('b_externa', 1)" 
                    :class="['prof-btn', !formulas.b_externa ? 'inactive' : 'active active-secondary']">
              Fórmula 4 (Exponencial)
            </button>
          </div>
        </div>

        <!-- Formula Reynolds / Transición -->
        <div class="prof-card">
          <div class="prof-card-header">
            <div class="prof-card-title">Reynolds y Factor C<br><span style="font-size: 11px; color: #9aa3af; font-family: 'Roboto Mono', monospace;">b_SEL_LAMINAR</span></div>
            <span class="prof-badge" :class="formulas.b_SEL_LAMINAR ? 'prof-badge-secondary' : 'prof-badge-primary'">
              {{ formulas.b_SEL_LAMINAR ? 'Manual' : 'Automático' }}
            </span>
          </div>
          <div class="prof-btn-group">
            <button @click="toggleFormula('b_SEL_LAMINAR', 0)" 
                    :class="['prof-btn', formulas.b_SEL_LAMINAR ? 'inactive' : 'active active-primary']">
              Fórmulas 5 y 6 (Auto)
            </button>
            <button @click="toggleFormula('b_SEL_LAMINAR', 1)" 
                    :class="['prof-btn', !formulas.b_SEL_LAMINAR ? 'inactive' : 'active active-secondary']">
              Fórmulas 7 y 8 (Manual)
            </button>
          </div>
        </div>

      </div>


    </div>
  </div>`,
  setup(props, { emit }) {
    const formulas = reactive({ b_IHM_PB_miu: 0, b_externa: 0, b_SEL_LAMINAR: 0 });

    async function cargar() {
      try {
        const r = await fetch('/api/formulas');
        const d = await r.json();
        Object.assign(formulas, d);
      } catch(e) {}
    }
    async function toggleFormula(key, val) {
      if (formulas[key] === val) return;
      formulas[key] = val;
      try {
        const r = await fetch('/api/formulas', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ [key]: val })
        });
        if (r.ok) { emit('toast', `✅ ${key} = ${val}`); cargar(); }
        else emit('toast', '❌ Error', 'error');
      } catch(e) { emit('toast', '❌ Red', 'error'); }
    }
    onMounted(() => cargar());
    return { formulas, toggleFormula };
  }
};

// ═══════════════════════════════════════════════════════════════
// MONITOR DE VARIABLES — Canvas sobre imagen P&ID
// ═══════════════════════════════════════════════════════════════
const VariableCanvasPage = {
  name: 'VariableCanvasPage',
  props: ['proc', 'pid_p', 'pid_n', 'alarmas', 'lazos', 'instrumentSelection'],
  emits: ['open-pid'],
  template: `
  <div class="flex h-full overflow-hidden" style="background:var(--bg-primary)">

    <!-- ═══ PANEL IZQUIERDO: Selector de Variables ═══ -->
    <div class="flex flex-col gap-4 p-4 border-r border-border flex-shrink-0 overflow-y-auto"
         style="width:272px;background:var(--bg-surface)">

      <!-- Título -->
      <div class="flex items-center gap-2 pb-2 border-b border-border">
        <span class="text-base">📊</span>
        <h2 class="text-sm font-bold text-text-primary uppercase tracking-wider">Monitor de Variables</h2>
      </div>

      <!-- Indicador de modo -->
      <div class="flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] font-semibold"
           style="background:rgba(37,99,235,0.12);border:1px solid rgba(37,99,235,0.25);color:#60a5fa">
        🖼️ Lienzo: Imagen P&ID activa
      </div>

      <!-- Selector de variable (Modbus + DAQ + HART) -->
      <div class="flex flex-col gap-1.5">
        <label class="text-[10px] font-bold text-text-secondary uppercase tracking-widest">Fuente / Variable</label>
        <select v-model="form.var_name"
                class="w-full rounded-lg px-3 py-2 text-xs font-mono outline-none border transition-all"
                style="background:var(--bg-card);border-color:var(--border);color:var(--text-primary)">
          <option value="">— Selecciona una variable —</option>
          <!-- Grupo Modbus RTU -->
          <optgroup label="📡 Modbus RTU" v-if="varsBySource.modbus.length > 0">
            <option v-for="v in varsBySource.modbus" :key="v.var_name" :value="v.var_name">
              {{ v.var_name }}{{ v.var_label ? ' — ' + v.var_label : '' }}
            </option>
          </optgroup>
          <!-- Grupo DAQ -->
          <optgroup label="🔌 DAQ" v-if="varsBySource.daq.length > 0">
            <option v-for="v in varsBySource.daq" :key="v.var_name" :value="v.var_name">
              {{ v.var_name }}{{ v.var_label ? ' — ' + v.var_label : '' }}
            </option>
          </optgroup>
          <!-- Grupo HART -->
          <optgroup label="📶 HART" v-if="varsBySource.hart.length > 0">
            <option v-for="v in varsBySource.hart" :key="v.var_name" :value="v.var_name">
              {{ v.var_name }}{{ v.var_label ? ' — ' + v.var_label : '' }}
            </option>
          </optgroup>
        </select>
        <div v-if="form.var_name" class="flex items-center gap-1.5">
          <span class="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase"
                :style="sourceBadgeStyle(selectedVarSource)">
            {{ selectedVarSource }}
          </span>
          <span class="text-[10px] text-accent-green font-mono">
            Valor: {{ getLiveVal(form.var_name) }}
          </span>
        </div>
      </div>

      <!-- Etiqueta -->
      <div class="flex flex-col gap-1.5">
        <label class="text-[10px] font-bold text-text-secondary uppercase tracking-widest">Etiqueta (descripción)</label>
        <input v-model="form.label"
               placeholder="Ej: Caudal Gas"
               class="w-full rounded-lg px-3 py-2 text-xs outline-none border transition-all"
               style="background:var(--bg-card);border-color:var(--border);color:var(--text-primary)"
               @keyup.enter="addCard" />
      </div>

      <!-- Selector de color -->
      <div class="flex flex-col gap-1.5">
        <label class="text-[10px] font-bold text-text-secondary uppercase tracking-widest">Color de tarjeta</label>
        <div class="grid grid-cols-3 gap-2">
          <button v-for="c in colorOptions" :key="c.val"
                  @click="form.color = c.val"
                  :title="c.label"
                  class="h-7 rounded-lg border-2 transition-all duration-150 flex items-center justify-center text-[10px] font-bold"
                  :style="{ background: c.bg, borderColor: form.color === c.val ? '#fff' : 'transparent', boxShadow: form.color === c.val ? '0 0 8px ' + c.bg : 'none' }">
            {{ form.color === c.val ? '✓' : '' }}
          </button>
        </div>
        <div class="text-[10px] text-text-secondary text-center">
          Seleccionado: <span class="font-bold" :style="{ color: colorOptions.find(c=>c.val===form.color)?.text }">{{ colorOptions.find(c=>c.val===form.color)?.label }}</span>
        </div>
      </div>

      <!-- Botón Agregar -->
      <button @click="addCard"
              :disabled="!form.var_name"
              class="w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all duration-200 flex items-center justify-center gap-2"
              :style="form.var_name
                ? 'background:linear-gradient(135deg,#2563eb,#7c3aed);color:#fff;box-shadow:0 4px 15px rgba(37,99,235,0.4)'
                : 'background:var(--bg-card);color:var(--text-secondary);cursor:not-allowed'">
        ＋ Agregar al P&ID
      </button>

      <!-- Separador: variables disponibles agrupadas por fuente -->
      <div class="border-t border-border pt-3 flex flex-col gap-1">
        <div class="text-[10px] font-bold text-text-secondary uppercase tracking-widest mb-1">Variables Disponibles</div>
        <div v-if="availableVars.length === 0" class="text-[10px] text-text-secondary italic">Sin variables configuradas</div>
        <div v-else class="flex flex-col gap-0.5 max-h-52 overflow-y-auto pr-1">

          <!-- Sub-grupo Modbus -->
          <template v-if="varsBySource.modbus.length > 0">
            <div class="text-[8px] font-bold uppercase tracking-widest px-1 pt-1 pb-0.5"
                 style="color:#60a5fa">📡 Modbus RTU</div>
            <div v-for="v in varsBySource.modbus" :key="v.var_name"
                 class="flex items-center justify-between px-2 py-0.5 rounded text-[10px] cursor-pointer hover:bg-white/5 transition-colors"
                 @click="form.var_name = v.var_name; form.label = v.var_label || ''">
              <span class="font-mono text-accent-blue truncate" style="max-width:145px">{{ v.var_name }}</span>
              <span class="font-bold" :class="v.current_val !== null ? 'text-accent-green' : 'text-text-secondary'">
                {{ v.current_val !== null ? Number(v.current_val).toFixed(3) : '—' }}
              </span>
            </div>
          </template>

          <!-- Sub-grupo DAQ -->
          <template v-if="varsBySource.daq.length > 0">
            <div class="text-[8px] font-bold uppercase tracking-widest px-1 pt-2 pb-0.5"
                 style="color:#34d399">🔌 DAQ</div>
            <div v-for="v in varsBySource.daq" :key="v.var_name"
                 class="flex items-center justify-between px-2 py-0.5 rounded text-[10px] cursor-pointer hover:bg-white/5 transition-colors"
                 @click="form.var_name = v.var_name; form.label = v.var_label || ''">
              <span class="font-mono truncate" style="max-width:145px;color:#34d399">{{ v.var_name }}</span>
              <span class="font-bold" :class="v.current_val !== null ? 'text-accent-green' : 'text-text-secondary'">
                {{ v.current_val !== null ? Number(v.current_val).toFixed(3) : '—' }}
              </span>
            </div>
          </template>

          <!-- Sub-grupo HART -->
          <template v-if="varsBySource.hart.length > 0">
            <div class="text-[8px] font-bold uppercase tracking-widest px-1 pt-2 pb-0.5"
                 style="color:#f59e0b">📶 HART</div>
            <div v-for="v in varsBySource.hart" :key="v.var_name"
                 class="flex items-center justify-between px-2 py-0.5 rounded text-[10px] cursor-pointer hover:bg-white/5 transition-colors"
                 @click="form.var_name = v.var_name; form.label = v.var_label || ''">
              <span class="font-mono truncate" style="max-width:145px;color:#f59e0b">{{ v.var_name }}</span>
              <span class="font-bold" :class="v.current_val !== null ? 'text-accent-green' : 'text-text-secondary'">
                {{ v.current_val !== null ? Number(v.current_val).toFixed(3) : '—' }}
              </span>
            </div>
          </template>

        </div>
      </div>

      <!-- Tarjetas activas -->
      <div v-if="cards.length > 0" class="border-t border-border pt-3 flex flex-col gap-1">
        <div class="flex items-center justify-between mb-1">
          <div class="text-[10px] font-bold text-text-secondary uppercase tracking-widest">En el P&ID</div>
          <button @click="clearCanvas"
                  class="text-[9px] px-2 py-0.5 rounded font-bold"
                  style="background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.2)">
            🗑 Limpiar
          </button>
        </div>
        <div v-for="card in cards" :key="card._uid"
             class="flex items-center gap-2 px-2 py-1 rounded text-[10px] group"
             style="background:var(--bg-card)">
          <div class="w-2 h-2 rounded-full flex-shrink-0" :style="{ background: getCardColor(card.color).border }"></div>
          <span class="flex-1 truncate font-mono" style="color:var(--text-primary)">{{ card.label || card.var_name }}</span>
          <span class="font-bold text-accent-green">{{ card._live_val !== null ? Number(card._live_val).toFixed(3) : '—' }}</span>
          <button @click="removeCard(card)"
                  class="opacity-0 group-hover:opacity-100 transition-opacity text-[9px] w-4 h-4 flex items-center justify-center rounded-full"
                  style="background:rgba(239,68,68,0.2);color:#ef4444">✕</button>
        </div>
      </div>

      <!-- Visibilidad de tags predeterminados de proceso -->
      <div class="border-t border-border pt-3 flex flex-col gap-1.5">
        <div class="flex items-center justify-between gap-1 cursor-pointer select-none"
             @click="showTagEditor = !showTagEditor">
          <div class="text-[10px] font-bold text-text-secondary uppercase tracking-widest truncate">
            👁️ Tags de Proceso (P&amp;ID)
          </div>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded"
                  style="background:var(--bg-card);color:var(--text-secondary)">
              {{ visibleTagCount }}/{{ pidDefaultTags.length }}
            </span>
            <span class="text-[9px] text-text-secondary">{{ showTagEditor ? '▲' : '▼' }}</span>
          </div>
        </div>
        <template v-if="showTagEditor">
          <div class="flex items-center gap-1.5">
            <button @click="setAllPidTags(true)"
                    class="flex-1 text-[9px] px-2 py-1 rounded font-bold transition-colors"
                    style="background:rgba(34,197,94,0.15);color:#4ade80;border:1px solid rgba(34,197,94,0.25)">
              Todos
            </button>
            <button @click="setAllPidTags(false)"
                    class="flex-1 text-[9px] px-2 py-1 rounded font-bold transition-colors"
                    style="background:rgba(239,68,68,0.15);color:#f87171;border:1px solid rgba(239,68,68,0.25)">
              Ninguno
            </button>
          </div>
          <div class="flex flex-col gap-0.5 max-h-48 overflow-y-auto pr-1">
            <label v-for="t in pidDefaultTags" :key="t.key"
                   class="flex items-center gap-2 px-2 py-1 rounded text-[10px] cursor-pointer hover:bg-white/5 transition-colors"
                   style="background:var(--bg-card)">
              <input type="checkbox"
                     :checked="isTagVisible(t.key)"
                     @change="togglePidTag(t.key)"
                     class="accent-blue-500 w-3.5 h-3.5 flex-shrink-0" />
              <span class="flex-1 truncate"
                    :style="{ color: isTagVisible(t.key) ? 'var(--text-primary)' : 'var(--text-secondary)', opacity: isTagVisible(t.key) ? 1 : 0.6 }">
                {{ t.label }}
              </span>
              <span class="text-[10px] flex-shrink-0" :title="isTagVisible(t.key) ? 'Visible' : 'Oculto'">
                {{ isTagVisible(t.key) ? '👁' : '🚫' }}
              </span>
            </label>
          </div>
        </template>
      </div>

      <!-- Estado guardado -->
      <div v-if="saveStatus" class="text-[10px] text-center py-1 px-2 rounded"
           :class="saveStatus === 'guardado' ? 'text-accent-green bg-accent-green/10' : 'text-accent-yellow bg-accent-yellow/10'">
        {{ saveStatus === 'guardado' ? '✓ Layout guardado en BD' : '⏳ Guardando...' }}
      </div>

      <!-- Polling indicator -->
      <div class="flex items-center gap-1.5 text-[9px] text-text-secondary mt-auto pt-2 border-t border-border">
        <div class="w-1.5 h-1.5 rounded-full animate-pulse"
             :style="polling ? 'background:var(--accent-green)' : 'background:#6b7280'"></div>
        Actualización: cada 2 s
      </div>
    </div>

    <!-- ═══ PANEL DERECHO: P&ID con tarjetas arrastrables encima ═══ -->
    <div class="flex-1 flex flex-col overflow-hidden">

      <!-- Barra de información -->
      <div class="flex items-center justify-between px-4 py-1.5 border-b border-border flex-shrink-0"
           style="background:var(--bg-surface)">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-text-primary">🖼️ Imagen P&ID — Editor de posiciones</span>
          <span class="text-[10px] px-2 py-0.5 rounded-full font-mono"
                style="background:var(--bg-card);color:var(--text-secondary)">
            {{ cards.length }} tarjeta{{ cards.length !== 1 ? 's' : '' }} personalizada{{ cards.length !== 1 ? 's' : '' }}
          </span>
        </div>
        <span class="text-[10px] text-text-secondary italic">
          Arrastra las tarjetas para posicionarlas — se guardan automáticamente
        </span>
      </div>

      <!-- ══ El P&ID como lienzo ══ -->
      <div ref="canvasRef"
           class="pid-wrap flex-1"
           style="position:relative;overflow:hidden">

        <!-- Imagen P&ID de fondo -->
        <img src="/static/img/pid_fondos.png" class="pid-bg-img" alt="P&ID Diagrama"
             @error="imgError=true" v-show="!imgError"/>
        <div v-if="imgError" class="pid-no-img">
          📁 Imagen P&ID no encontrada.<br/>
          <code>static/img/pid_fondos.png</code>
        </div>

        <!-- ── OVERLAY NIVEL SEPARADOR (mismo que ProcesoPage) ── -->
        <div class="tank-overlay">
          <div class="tank-liquid"
               :style="{ height: levelPct + '%' }">
            <div class="tank-level-wave"
                 :class="{ 'is-water-top': wcPct >= 99 }"
                 v-if="levelPct > 2 && levelPct < 98"></div>
            <div class="tank-oil"></div>
            <div class="tank-water"
                 :style="{ height: wcPct + '%' }">
              <div class="tank-water-wave" v-if="wcPct > 1 && wcPct < 99 && levelPct > 4"></div>
              <span class="tank-wc-label" v-if="waterLevelPct >= 14">WC {{ fmt(wcPct, 0) }}%</span>
            </div>
          </div>
          <div class="tank-gloss"></div>
          <div class="tank-scale"><span>100</span><span>50</span><span>0</span></div>
        </div>

        <!-- ── TAGS EXISTENTES (editables mostrar/ocultar, mismos que ProcesoPage) ── -->
        <div v-if="isTagVisible('lit_01')" class="pid-tag li-tag" :class="alarmCls(instrumentSelection?.b_PID_POSIC_SW ? 'r_nivel_aux' : 'r_LIT_001')">
          <div class="pt-name">{{ instrumentSelection?.b_PID_POSIC_SW ? 'LIT-01-Aux' : 'LIT-01' }}</div>
          <div class="pt-val">{{ fmt(instrumentSelection?.b_PID_POSIC_SW ? proc.r_nivel_aux : proc.r_LIT_001, 1) }}<span class="pt-unit"> %</span></div>
          <div class="li-bar-wrap"><div class="li-bar-fill" :style="{width: Math.min(100,Math.max(0,(instrumentSelection?.b_PID_POSIC_SW ? proc.r_nivel_aux : proc.r_LIT_001)||0))+'%'}"></div></div>
        </div>

        <div v-if="isTagVisible('fit_03') || isTagVisible('pit_01') || isTagVisible('tit_02')" class="pid-tag-group top-row">
          <div v-if="isTagVisible('fit_03')" class="pid-tag" :class="alarmCls('r_Q_gas_STD')">
            <div class="pt-name">FIT-03</div>
            <div class="pt-val">{{ fmt(proc.r_Q_gas_STD,2) }}<span class="pt-unit"> MSCFD</span></div>
          </div>
          <div v-if="isTagVisible('pit_01')" class="pid-tag" :class="alarmCls('r_P_Gas')">
            <div class="pt-name">PIT-01</div>
            <div class="pt-val">{{ fmt(proc.r_P_Gas,2) }}<span class="pt-unit"> PSIG</span></div>
          </div>
          <div v-if="isTagVisible('tit_02')" class="pid-tag" :class="alarmCls('r_T_Gas')">
            <div class="pt-name">TIT-02</div>
            <div class="pt-val">{{ fmt(proc.r_T_Gas,1) }}<span class="pt-unit"> °C</span></div>
          </div>
        </div>

        <div v-if="isTagVisible('laminar_a') || isTagVisible('wedge') || isTagVisible('tit_01') || isTagVisible('wc') || isTagVisible('vit_01') || isTagVisible('gas_01')" class="pid-tag-group bot-row">
          <div v-if="isTagVisible('laminar_a')" class="pid-tag" :class="alarmCls('PDI_01')">
            <div class="pt-name">Laminar A</div>
            <div class="pt-val">{{ fmt(proc.PDI_01,2) }}<span class="pt-unit"> inH2O</span></div>
          </div>
          <div v-if="isTagVisible('wedge')" class="pid-tag" :class="alarmCls('r_PDT_02')">
            <div class="pt-name">Wedge</div>
            <div class="pt-val">{{ fmt(proc.r_PDT_02,2) }}<span class="pt-unit"> inH2O</span></div>
          </div>
          <div v-if="isTagVisible('tit_01')" class="pid-tag" :class="alarmCls('r_T_Oil_C')">
            <div class="pt-name">TIT-01</div>
            <div class="pt-val">{{ fmt(proc.r_T_Oil_C,2) }}<span class="pt-unit"> °C</span></div>
          </div>
          <div v-if="isTagVisible('wc')" class="pid-tag" :class="alarmCls('r_WC')">
            <div class="pt-name">WC</div>
            <div class="pt-val">{{ fmt(proc.r_WC,1) }}<span class="pt-unit"> %</span></div>
          </div>
          <div v-if="isTagVisible('vit_01')" class="pid-tag" :class="alarmCls('r_v_oil_medida')">
            <div class="pt-name">VIT-01</div>
            <div class="pt-val">{{ fmt(proc.r_v_oil_medida,1) }}<span class="pt-unit"> CP</span></div>
          </div>
          <div v-if="isTagVisible('gas_01')" class="pid-tag" :class="alarmCls('r_GVoidF')">
            <div class="pt-name">A %GAS-01</div>
            <div class="pt-val">{{ fmt(proc.r_GVoidF,1) }}<span class="pt-unit"> %</span></div>
          </div>
        </div>

        <div v-if="isTagVisible('coriolis_density') || isTagVisible('coriolis_temp') || isTagVisible('coriolis_flow')" class="pid-tag-group" style="left: 35%; top: 75%;">
          <div v-if="isTagVisible('coriolis_density')" class="pid-tag" :class="alarmCls('Coriolis_Density')">
            <div class="pt-name">Densidad</div>
            <div class="pt-val">{{ fmt(proc.Coriolis_Density, 3) }}<span class="pt-unit"> gr/cm³</span></div>
          </div>
          <div v-if="isTagVisible('coriolis_temp')" class="pid-tag" :class="alarmCls('Coriolis_Temp')">
            <div class="pt-name">Temperatura</div>
            <div class="pt-val">{{ fmt(proc.Coriolis_Temp, 2) }}<span class="pt-unit"> °F</span></div>
          </div>
          <div v-if="isTagVisible('coriolis_flow')" class="pid-tag" :class="alarmCls('Coriolis_Vol_flow_Rate')">
            <div class="pt-name">Caudal</div>
            <div class="pt-val">{{ fmt(proc.r_caudal_dil_BM, 2) }}<span class="pt-unit"> BB/D</span></div>
          </div>
        </div>

        <!-- PIC-01 / PCV-01 -->
        <div v-if="isTagVisible('pic_01')" class="pid-valve-block pcv-pos">
          <div class="pvb-row">
            <span class="pvb-tag-lbl">PIC-01</span>
            <button class="pvb-mode" :class="pid_p.modo==='Manual'?'manual':'auto'"
              @click="$emit('open-pid','PIC-01')">{{ pid_p.modo }}</button>
          </div>
          <div class="pvb-cv-row">PCV-01&nbsp;<span class="pvb-cv">{{ fmt(pid_p.CV,1) }}%</span></div>
        </div>

        <!-- LIC-01 / LCV-01 -->
        <div v-if="isTagVisible('lic_01')" class="pid-valve-block lcv-pos">
          <div class="pvb-row">
            <span class="pvb-tag-lbl">LIC-01</span>
            <button class="pvb-mode" :class="pid_n.modo==='Manual'?'manual':'auto'"
              @click="$emit('open-pid','LIC-01')">{{ pid_n.modo }}</button>
          </div>
          <div class="pvb-cv-row">LCV-01&nbsp;<span class="pvb-cv">{{ fmt(pid_n.CV,1) }}%</span></div>
        </div>

        <!-- ══ TARJETAS PERSONALIZADAS ARRASTRABLES ══ -->
        <!--
          Implementación Drag & Drop personalizada (sin bibliotecas):
            mousedown → captura posición inicial del cursor en la tarjeta
            mousemove (window) → calcula nueva posición clampeada dentro del pid-wrap
            mouseup  (window) → suelta la tarjeta y guarda el layout en BD
        -->
        <div v-for="card in cards"
             :key="card._uid"
             :data-uid="card._uid"
             class="var-card absolute select-none"
             :style="{
               left:        card.pos_x + 'px',
               top:         card.pos_y + 'px',
               borderColor: getCardColor(card.color).border,
               boxShadow:   card._dragging
                 ? '0 16px 40px rgba(0,0,0,0.6), 0 0 20px ' + getCardColor(card.color).glow
                 : '0 4px 16px rgba(0,0,0,0.4), 0 0 8px '   + getCardColor(card.color).glow,
               zIndex:      card._dragging ? 1000 : 50,
               transform:   card._dragging ? 'scale(1.05)' : 'scale(1)',
               cursor:      card._dragging ? 'grabbing' : 'grab',
               transition:  card._dragging ? 'box-shadow 0.1s, transform 0.1s' : 'box-shadow 0.2s, transform 0.2s',
             }"
             @mousedown.stop="startDrag($event, card)">

          <!-- Barra de color -->
          <div class="var-card-bar" :style="{ background: getCardColor(card.color).gradient }"></div>

          <!-- Contenido -->
          <div class="var-card-body">
            <div class="flex items-start justify-between gap-1 mb-1">
              <div class="flex-1 min-w-0">
                <div class="text-[10px] font-bold uppercase tracking-widest truncate"
                     :style="{ color: getCardColor(card.color).text }">
                  {{ card.label || card.var_name }}
                </div>
                <div class="text-[9px] font-mono opacity-60 truncate" style="color:var(--text-secondary)">
                  {{ card.var_name }}
                </div>
              </div>
              <!-- Botón X eliminar -->
              <button @click.stop="removeCard(card)"
                      class="flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold opacity-50 hover:opacity-100 transition-opacity"
                      style="background:rgba(239,68,68,0.25);color:#ef4444"
                      title="Eliminar">✕</button>
            </div>
            <!-- Valor en tiempo real -->
            <div class="var-card-value font-mono" :style="{ color: getCardColor(card.color).text }">
              {{ formatVal(card._live_val) }}
            </div>
            <!-- Timestamp -->
            <div class="text-[8px] opacity-40 mt-1" style="color:var(--text-secondary)">
              ↺ {{ card._ts || '--:--:--' }}
            </div>
          </div>
        </div>

        <!-- Mensaje sin tarjetas -->
        <transition name="fade">
          <div v-if="cards.length === 0"
               class="absolute bottom-4 right-4 flex items-center gap-2 px-3 py-2 rounded-lg pointer-events-none select-none"
               style="background:rgba(0,0,0,0.5);border:1px solid rgba(255,255,255,0.08)">
            <span class="text-sm opacity-40">📌</span>
            <span class="text-[10px] opacity-40" style="color:var(--text-secondary)">
              Selecciona una variable y presiona «Agregar al P&amp;ID»
            </span>
          </div>
        </transition>

      </div><!-- /pid-wrap -->
    </div><!-- /panel derecho -->
  </div>`,

  setup(props) {
    const { ref, computed, reactive, onMounted, onUnmounted } = Vue;

    // ─── Estado ────────────────────────────────────────────────
    const canvasRef     = ref(null);
    const availableVars = ref([]);
    const cards         = ref([]);
    const imgError      = ref(false);
    const polling       = ref(false);
    const saveStatus    = ref('');
    const showTagEditor = ref(true);
    const pidDefaultTags = PID_DEFAULT_TAGS;
    const tagVis        = reactive(_defaultPidTagVis());
    let   _uid_counter  = 0;
    let   _pollTimer    = null;
    let   _tagVisDebounce = null;

    const isTagVisible = (key) => tagVis[key] !== false;
    const visibleTagCount = computed(() =>
      PID_DEFAULT_TAGS.reduce((acc, t) => acc + (tagVis[t.key] !== false ? 1 : 0), 0)
    );

    function _applyTagVis(tagsObj) {
      if (!tagsObj || typeof tagsObj !== 'object') return;
      PID_DEFAULT_TAGS.forEach(t => {
        if (Object.prototype.hasOwnProperty.call(tagsObj, t.key)) {
          tagVis[t.key] = !!tagsObj[t.key];
        }
      });
    }

    async function loadTagVisibility() {
      try {
        const res  = await fetch('/api/pid_tags_visibility');
        const data = await res.json();
        if (data && data.tags) _applyTagVis(data.tags);
      } catch (e) { /* silencioso */ }
    }

    function saveTagVisibility() {
      clearTimeout(_tagVisDebounce);
      saveStatus.value = 'guardando';
      _tagVisDebounce = setTimeout(async () => {
        try {
          const payload = {};
          PID_DEFAULT_TAGS.forEach(t => { payload[t.key] = tagVis[t.key] !== false; });
          await fetch('/api/pid_tags_visibility', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tags: payload }),
          });
          saveStatus.value = 'guardado';
          setTimeout(() => { saveStatus.value = ''; }, 2500);
        } catch (e) { saveStatus.value = ''; }
      }, 250);
    }

    function togglePidTag(key) {
      tagVis[key] = !isTagVisible(key);
      saveTagVisibility();
    }

    function setAllPidTags(visible) {
      PID_DEFAULT_TAGS.forEach(t => { tagVis[t.key] = !!visible; });
      saveTagVisibility();
    }

    function _onTagVisSocket(payload) {
      if (payload && payload.tags) _applyTagVis(payload.tags);
    }

    // Formulario
    const form = reactive({ var_name: '', label: '', color: 'blue' });

    // Paleta de colores
    const colorOptions = [
      { val: 'blue',   label: 'Azul',    bg: '#1d4ed8', text: '#60a5fa', border: '#2563eb', glow: 'rgba(37,99,235,0.4)',  gradient: 'linear-gradient(90deg,#1e3a8a,#2563eb)' },
      { val: 'cyan',   label: 'Cyan',    bg: '#0e7490', text: '#22d3ee', border: '#06b6d4', glow: 'rgba(6,182,212,0.4)',  gradient: 'linear-gradient(90deg,#164e63,#0891b2)' },
      { val: 'green',  label: 'Verde',   bg: '#15803d', text: '#4ade80', border: '#16a34a', glow: 'rgba(22,163,74,0.4)',  gradient: 'linear-gradient(90deg,#14532d,#16a34a)' },
      { val: 'yellow', label: 'Ámbar',   bg: '#b45309', text: '#fbbf24', border: '#d97706', glow: 'rgba(217,119,6,0.4)',  gradient: 'linear-gradient(90deg,#78350f,#d97706)' },
      { val: 'red',    label: 'Rojo',    bg: '#b91c1c', text: '#f87171', border: '#dc2626', glow: 'rgba(220,38,38,0.4)',  gradient: 'linear-gradient(90deg,#7f1d1d,#dc2626)' },
      { val: 'purple', label: 'Púrpura', bg: '#7c3aed', text: '#c084fc', border: '#9333ea', glow: 'rgba(147,51,234,0.4)', gradient: 'linear-gradient(90deg,#4c1d95,#9333ea)' },
    ];

    // ─── Alarmas (igual que ProcesoPage) ────────────────────────
    const fmt = (v, d = 2) => (v !== undefined && v !== null) ? parseFloat(v).toFixed(d) : '—';

    const alarmMap = computed(() => {
      const m = {};
      (props.alarmas || []).forEach(a => { m[a.instrumento] = a; });
      return m;
    });

    function alarmCls(key) {
      const tagMap = {
        r_Q_gas_STD:'FI-03', r_P_Gas:'PI-01', r_T_Oil_C:'TI-01', r_LIT_001:'LI-01',
        r_nivel_aux:'NIV-AUX', PDI_01:'PDI-01', r_PDT_02:'PDI-02', r_P_Oil:'PI-02',
        r_T_Gas:'TI-02', r_GVoidF:'GAS-01', r_v_oil_medida:'VI-01', r_WC:'WC',
        Coriolis_Density:'Coriolis_Density', Coriolis_Temp:'Coriolis_Temp',
        Coriolis_Vol_flow_Rate:'Coriolis_Vol_flow_Rate',
      };
      const tag = tagMap[key] || key;
      const cfg = alarmMap.value[tag] || null;
      if (!cfg || !props.proc) return '';
      return alarmClass(props.proc[key], cfg);
    }

    const activeLevel = computed(() => {
      const isAux = props.instrumentSelection?.b_PID_POSIC_SW;
      return parseFloat(isAux ? props.proc?.r_nivel_aux : props.proc?.r_LIT_001) || 0;
    });
    const levelPct = computed(() => Math.min(100, Math.max(0, activeLevel.value)));
    const wcPct = computed(() => {
      const v = parseFloat(props.proc?.r_WC);
      return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0;
    });
    const waterLevelPct = computed(() => (levelPct.value * wcPct.value) / 100);

    // ─── Helpers tarjetas ────────────────────────────────────────
    function getCardColor(colorVal) {
      return colorOptions.find(c => c.val === colorVal) || colorOptions[0];
    }
    function formatVal(val) {
      if (val === null || val === undefined) return '—';
      const n = parseFloat(val);
      return isNaN(n) ? String(val) : (Number.isInteger(n) ? n.toString() : n.toFixed(4));
    }
    function getLiveVal(varName) {
      const found = availableVars.value.find(v => v.var_name === varName);
      return found && found.current_val !== null ? Number(found.current_val).toFixed(4) : '—';
    }

    // ─── Agrupación por fuente (modbus / daq / hart) ──────────────
    const varsBySource = computed(() => ({
      modbus: availableVars.value.filter(v => v.source === 'modbus' || !v.source),
      daq:    availableVars.value.filter(v => v.source === 'daq'),
      hart:   availableVars.value.filter(v => v.source === 'hart'),
    }));

    // Fuente de la variable seleccionada actualmente en el formulario
    const selectedVarSource = computed(() => {
      if (!form.var_name) return '';
      const found = availableVars.value.find(v => v.var_name === form.var_name);
      return found ? (found.source || 'modbus') : 'modbus';
    });

    // Estilo del badge de fuente (color por tipo)
    const SOURCE_BADGE = {
      modbus: 'background:rgba(37,99,235,0.2);color:#60a5fa;border:1px solid rgba(37,99,235,0.35)',
      daq:    'background:rgba(52,211,153,0.2);color:#34d399;border:1px solid rgba(52,211,153,0.35)',
      hart:   'background:rgba(245,158,11,0.2);color:#f59e0b;border:1px solid rgba(245,158,11,0.35)',
    };
    function sourceBadgeStyle(src) {
      return SOURCE_BADGE[src] || SOURCE_BADGE.modbus;
    }

    // ─── Cargar variables Modbus disponibles ────────────────────
    async function loadAvailableVars() {
      try {
        const res  = await fetch('/api/modbus_rtu/variables/list');
        const data = await res.json();
        availableVars.value = Array.isArray(data) ? data : [];
        // Actualizar valores vivos en tarjetas activas
        const now = new Date().toLocaleTimeString('es-VE');
        for (const card of cards.value) {
          const found = availableVars.value.find(v => v.var_name === card.var_name);
          if (found) { card._live_val = found.current_val; card._ts = now; }
        }
      } catch (e) { /* silencioso */ }
    }

    // ─── Cargar layout guardado ──────────────────────────────────
    async function loadLayout() {
      try {
        const res  = await fetch('/api/canvas_layout');
        const data = await res.json();
        if (!Array.isArray(data)) return;
        const now = new Date().toLocaleTimeString('es-VE');
        cards.value = data.map(c => ({
          _uid:      ++_uid_counter,
          var_name:  c.var_name,
          label:     c.var_label || c.var_name,
          color:     c.color || 'blue',
          pos_x:     c.pos_x || 20,
          pos_y:     c.pos_y || 20,
          _live_val: c.current_val,
          _ts:       c.current_val !== null ? now : null,
          _dragging: false,
        }));
      } catch (e) { /* silencioso */ }
    }

    // ─── Guardar layout (con debounce) ──────────────────────────
    let _saveDebounce = null;
    function saveLayout() {
      clearTimeout(_saveDebounce);
      saveStatus.value = 'guardando';
      _saveDebounce = setTimeout(async () => {
        try {
          const payload = cards.value.map(c => ({
            var_name:  c.var_name,
            var_label: c.label,
            color:     c.color,
            pos_x:     Math.round(c.pos_x),
            pos_y:     Math.round(c.pos_y),
          }));
          await fetch('/api/canvas_layout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          saveStatus.value = 'guardado';
          setTimeout(() => { saveStatus.value = ''; }, 2500);
        } catch (e) { saveStatus.value = ''; }
      }, 600);
    }

    // ─── Agregar tarjeta ────────────────────────────────────────
    function addCard() {
      if (!form.var_name) return;
      const offset = cards.value.length * 22;
      cards.value.push({
        _uid:      ++_uid_counter,
        var_name:  form.var_name,
        label:     form.label || form.var_name,
        color:     form.color,
        pos_x:     Math.min(30 + offset, 500),
        pos_y:     Math.min(30 + offset, 300),
        _live_val: null,
        _ts:       null,
        _dragging: false,
      });
      form.var_name = '';
      form.label    = '';
      saveLayout();
    }

    function removeCard(card) {
      cards.value = cards.value.filter(c => c._uid !== card._uid);
      saveLayout();
    }

    function clearCanvas() {
      if (!confirm('¿Eliminar todas las tarjetas personalizadas del P&ID?')) return;
      cards.value = [];
      saveLayout();
    }

    // ─── DRAG & DROP ────────────────────────────────────────────
    let _drag = null;  // { card, cardW, cardH, offsetX, offsetY }

    /**
     * startDrag (mousedown): captura el offset del cursor dentro de la tarjeta
     * y las dimensiones del elemento para usarlas sin reflow en mousemove.
     */
    function startDrag(evt, card) {
      if (evt.button !== 0) return;
      evt.preventDefault();
      const cardEl = evt.currentTarget;
      const rect   = cardEl.getBoundingClientRect();
      _drag = {
        card,
        cardW:   cardEl.offsetWidth,
        cardH:   cardEl.offsetHeight,
        offsetX: evt.clientX - rect.left,
        offsetY: evt.clientY - rect.top,
      };
      card._dragging = true;
    }

    /**
     * onMouseMove (window): actualiza pos_x/pos_y clampeando dentro del pid-wrap.
     */
    function onMouseMove(evt) {
      if (!_drag) return;
      const canvas = canvasRef.value;
      if (!canvas) return;
      const cr   = canvas.getBoundingClientRect();
      let newX   = evt.clientX - cr.left  - _drag.offsetX;
      let newY   = evt.clientY - cr.top   - _drag.offsetY;
      newX = Math.max(0, Math.min(newX, cr.width  - _drag.cardW));
      newY = Math.max(0, Math.min(newY, cr.height - _drag.cardH));
      _drag.card.pos_x = newX;
      _drag.card.pos_y = newY;
    }

    /**
     * onMouseUp (window): finaliza el drag y guarda el layout.
     */
    function onMouseUp() {
      if (!_drag) return;
      _drag.card._dragging = false;
      _drag = null;
      saveLayout();
    }

    // ─── Ciclo de vida ──────────────────────────────────────────
    onMounted(async () => {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup',   onMouseUp);
      if (window._appSocket) {
        window._appSocket.on('pid_tags_visibility_updated', _onTagVisSocket);
      }
      await Promise.all([loadAvailableVars(), loadLayout(), loadTagVisibility()]);
      polling.value = true;
      _pollTimer = setInterval(loadAvailableVars, 2000);
    });

    onUnmounted(() => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup',   onMouseUp);
      if (window._appSocket) {
        window._appSocket.off('pid_tags_visibility_updated', _onTagVisSocket);
      }
      if (_pollTimer) clearInterval(_pollTimer);
      clearTimeout(_tagVisDebounce);
      polling.value = false;
      if (_drag) { _drag.card._dragging = false; _drag = null; }
    });

    return {
      canvasRef, availableVars, cards, form, imgError, polling, saveStatus,
      showTagEditor, pidDefaultTags, tagVis, isTagVisible, visibleTagCount,
      togglePidTag, setAllPidTags,
      colorOptions, getCardColor, formatVal, getLiveVal,
      varsBySource, selectedVarSource, sourceBadgeStyle,
      fmt, alarmCls, levelPct, wcPct, waterLevelPct,
      addCard, removeCard, clearCanvas, startDrag,
    };
  }
};

// ── Mount ────────────────────────────────────────────────────
const app = createApp(App);
app.component('proceso-page', ProcesoPage);
app.component('inicio-prueba-page', InicioPruebaPage);
app.component('historico-alarmas-page', HistoricoAlarmasPage);
app.component('reportes-page', ReportesPage);
app.component('data-cruda-page', DataCrudaPage);
app.component('pid-modal', PidModal);
app.component('prueba-progreso-page', PruebaProgresoPage);
app.component('propiedades-page', PropiedadesPage);
app.component('pvt-page', PvtPage);
app.component('pvt-data-modal', PvtDataModal);
app.component('rangos-page', RangosPage);
app.component('calibracion-page', CalibracionPage);
app.component('daq-config-page', DaqConfigPage);
app.component('hart-config-page', HartConfigPage);
app.component('config-reporte-page', ConfigReportePage);
app.component('modbus-rtu-config-page', ModbusRtuConfigPage);
app.component('config-instrument-2-page', ConfigInstrument2Page);
app.component('config-instrument-3-page', ConfigInstrument3Page);
app.component('variable-canvas-page', VariableCanvasPage);
app.mount('#app');


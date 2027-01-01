<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { db } from './firebase/config'
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  doc,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore'

// Referencia a tu colección en Firestore
const sitiosRef = collection(db, 'concursos_sitios')

// Estado de la aplicación
const sitios = ref([])
const cargando = ref(true)
const errorMsg = ref('')
const gridCols = ref(2) // Por defecto 2x2
const sidebarAbierto = ref(false)
const toast = ref({ visible: false, mensaje: '', tipo: 'info' })
let unsubscribe = null

// Estado del formulario para agregar un sitio
const nuevoSitio = ref({
  titulo: '',
  url: '',
  categoria: 'Gobierno / Oficial',
  estado: 'sin_cambios', // 'activo' | 'sin_cambios' | 'bloqueado' | 'error'
  resumen: 'Pendiente de primera verificación automática',
  ultimaRevision: null
})

// Para forzar recarga de iframes individuales o masivos
const frameKeys = ref({})

// Escuchar cambios en tiempo real
onMounted(() => {
  const q = query(sitiosRef, orderBy('creadoEn', 'desc'))

  unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      sitios.value = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }))
      cargando.value = false
    },
    (error) => {
      console.error('Error leyendo Firestore:', error)
      errorMsg.value = 'No se pudieron cargar los sitios. Revisa tus reglas de Firestore.'
      cargando.value = false
    }
  )
})

onUnmounted(() => {
  if (unsubscribe) unsubscribe()
})

// Mostrar notificación temporal
const mostrarToast = (mensaje, tipo = 'info') => {
  toast.value = { visible: true, mensaje, tipo }
  setTimeout(() => {
    toast.value.visible = false
  }, 3000)
}

// Guardar nuevo sitio en Firestore
const guardarSitio = async () => {
  if (!nuevoSitio.value.titulo.trim() || !nuevoSitio.value.url.trim()) return

  let urlLimpia = nuevoSitio.value.url.trim()
  if (!urlLimpia.startsWith('http://') && !urlLimpia.startsWith('https://')) {
    urlLimpia = 'https://' + urlLimpia
  }

  try {
    await addDoc(sitiosRef, {
      titulo: nuevoSitio.value.titulo.trim(),
      url: urlLimpia,
      categoria: nuevoSitio.value.categoria,
      estado: 'sin_cambios',
      resumen: 'Esperando primera verificación o revisión manual',
      mostrarIframe: false, // Opcional para no bloquear la carga inicial
      creadoEn: serverTimestamp()
    })

    nuevoSitio.value.titulo = ''
    nuevoSitio.value.url = ''
    sidebarAbierto.value = false
    mostrarToast('Sitio agregado al panel')
  } catch (error) {
    console.error('Error al guardar:', error)
    errorMsg.value = 'Error al guardar el sitio en Firestore.'
  }
}

// Eliminar sitio
const eliminarSitio = async (id) => {
  if (!confirm('¿Seguro que quieres eliminar este canal de monitoreo?')) return
  try {
    await deleteDoc(doc(db, 'concursos_sitios', id))
    mostrarToast('Canal eliminado')
  } catch (error) {
    console.error('Error al eliminar:', error)
  }
}

// Cambiar estado manualmente (útil mientras conectas el script automático)
const cambiarEstado = async (id, nuevoEstado) => {
  try {
    await updateDoc(doc(db, 'concursos_sitios', id), { estado: nuevoEstado })
    mostrarToast('Estado actualizado')
  } catch (error) {
    console.error('Error al actualizar estado:', error)
  }
}

// Alternar vista previa iframe en una tarjeta
const toggleIframe = (sitio) => {
  sitio.mostrarIframe = !sitio.mostrarIframe
}

// Refrescar un iframe específico
const refrescarSitio = (id) => {
  frameKeys.value[id] = (frameKeys.value[id] || 0) + 1
  mostrarToast('Refrescando vista...')
}

// Refrescar todos los iframes abiertos
const refrescarTodos = () => {
  sitios.value.forEach((s) => {
    frameKeys.value[s.id] = (frameKeys.value[s.id] || 0) + 1
  })
  mostrarToast('Refrescando todos los sitios...')
}

// Cargar ejemplos rápidos
const cargarEjemplos = async () => {
  const ejemplos = [
    {
      titulo: 'Municipalidad de Viña del Mar',
      url: 'https://www.munivina.cl/concursos-publicos/',
      categoria: 'Gobierno / Oficial'
    },
    {
      titulo: 'Wikipedia Concursos',
      url: 'https://es.wikipedia.org/wiki/Concurso',
      categoria: 'General'
    }
  ]

  for (const ej of ejemplos) {
    await addDoc(sitiosRef, {
      ...ej,
      estado: 'sin_cambios',
      resumen: 'Sitio de ejemplo cargado',
      mostrarIframe: false,
      creadoEn: serverTimestamp()
    })
  }
  mostrarToast('Ejemplos cargados')
}

// Clases dinámicas de la grilla (1x1, 2x2, 3x3)
const clasesGrilla = () => {
  if (gridCols.value === 1) return 'grid-cols-1'
  if (gridCols.value === 3) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
  return 'grid-cols-1 md:grid-cols-2'
}

// Estilos del semáforo de estado
const infoEstado = (estado) => {
  switch (estado) {
    case 'activo':
      return {
        label: 'Concursos / Cambios',
        badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        dot: 'bg-emerald-400'
      }
    case 'bloqueado':
      return {
        label: 'Requiere abrir externa',
        badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
        dot: 'bg-amber-400'
      }
    case 'error':
      return {
        label: 'Error de acceso',
        badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
        dot: 'bg-rose-400'
      }
    default:
      return {
        label: 'Sin cambios',
        badge: 'bg-slate-700/50 text-slate-300 border-slate-600/50',
        dot: 'bg-slate-400'
      }
  }
}
</script>

<template>
  <div class="min-h-screen h-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden font-sans">
    <!-- NAVBAR SUPERIOR -->
    <header class="h-16 bg-slate-900/90 backdrop-blur border-b border-slate-800 px-4 flex items-center justify-between shrink-0 z-20">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <rect width="7" height="7" x="3" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="14" rx="1" />
            <rect width="7" height="7" x="3" y="14" rx="1" />
          </svg>
        </div>
        <div>
          <h1 class="font-bold text-base md:text-lg leading-tight text-white">
            Monitor de Concursos
          </h1>
          <p class="text-[11px] text-slate-400 hidden sm:block">Panel de seguimiento en tiempo real</p>
        </div>
      </div>

      <!-- Controles -->
      <div class="flex items-center gap-2 md:gap-3">
        <!-- Selector 1x1 / 2x2 / 3x3 -->
        <div class="flex bg-slate-800/80 p-1 rounded-xl border border-slate-700/60">
          <button
            v-for="n in [1, 2, 3]"
            :key="n"
            @click="gridCols = n"
            :class="[
              'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              gridCols === n
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-700'
            ]"
          >
            {{ n }}x{{ n }}
          </button>
        </div>

        <!-- Refrescar todo -->
        <button
          @click="refrescarTodos"
          class="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-medium cursor-pointer transition-colors"
        >
          ↻ <span class="hidden sm:inline ml-1">Refrescar</span>
        </button>

        <!-- Abrir sidebar -->
        <button
          @click="sidebarAbierto = true"
          class="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-md shadow-indigo-600/20 transition-colors"
        >
          + <span class="hidden sm:inline ml-1">Añadir Sitio</span>
        </button>
      </div>
    </header>

    <!-- CONTENIDO PRINCIPAL -->
    <div class="flex-1 flex overflow-hidden relative">
      <main class="flex-1 p-4 overflow-y-auto">
        <!-- Banner de estado -->
        <div class="mb-4 px-4 py-2.5 bg-slate-900/80 border border-slate-800 rounded-xl flex items-center justify-between text-xs text-slate-400">
          <div class="flex items-center gap-2">
            <span class="relative flex h-2 w-2">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>{{ cargando ? 'Conectando a Firestore...' : 'Sincronizado con Firebase' }}</span>
          </div>
          <div class="flex items-center gap-3">
            <span class="bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-md font-mono border border-indigo-500/20">
              {{ sitios.length }} Sitios
            </span>
            <button
              v-if="sitios.length === 0 && !cargando"
              @click="cargarEjemplos"
              class="text-indigo-400 hover:text-indigo-300 underline font-medium cursor-pointer"
            >
              Cargar Ejemplos
            </button>
          </div>
        </div>

        <!-- Alerta de error -->
        <div v-if="errorMsg" class="mb-4 p-3 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl text-xs">
          {{ errorMsg }}
        </div>

        <!-- Estado vacío -->
        <div
          v-if="!cargando && sitios.length === 0"
          class="h-80 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-800 rounded-2xl bg-slate-900/30"
        >
          <h3 class="text-lg font-bold text-slate-200 mb-1">No hay canales de monitoreo</h3>
          <p class="text-sm text-slate-400 max-w-md mb-5">
            Agrega las páginas de concursos públicos que quieres vigilar en tu grilla.
          </p>
          <button
            @click="sidebarAbierto = true"
            class="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            + Agregar mi primer sitio
          </button>
        </div>

        <!-- GRILLA DINÁMICA -->
        <div v-else :class="['grid gap-4', clasesGrilla()]">
          <div
            v-for="sitio in sitios"
            :key="sitio.id"
            class="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-lg hover:border-slate-700 transition-colors"
          >
            <!-- Cabecera de tarjeta -->
            <div class="px-4 py-3 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 overflow-hidden">
                <span :class="['w-2.5 h-2.5 rounded-full shrink-0', infoEstado(sitio.estado).dot]"></span>
                <h3 class="font-semibold text-sm text-slate-100 truncate" :title="sitio.titulo">
                  {{ sitio.titulo }}
                </h3>
              </div>
              <span class="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700 shrink-0">
                {{ sitio.categoria }}
              </span>
            </div>

            <!-- Cuerpo: Semáforo y Resumen -->
            <div class="p-4 flex-1 flex flex-col justify-between gap-3">
              <div class="space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <select
                    :value="sitio.estado"
                    @change="cambiarEstado(sitio.id, $event.target.value)"
                    :class="[
                      'text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none bg-slate-900',
                      infoEstado(sitio.estado).badge
                    ]"
                  >
                    <option value="activo">● Concursos / Cambios</option>
                    <option value="sin_cambios">● Sin cambios</option>
                    <option value="bloqueado">● Requiere abrir externa</option>
                    <option value="error">● Error de acceso</option>
                  </select>

                  <span class="text-[11px] text-slate-500">
                    {{ sitio.ultimaRevision || 'Sin chequeo auto' }}
                  </span>
                </div>

                <p class="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
                  {{ sitio.resumen || 'Haz clic en abrir sitio externo para revisar manualmente o configura el verificador automático.' }}
                </p>

                <!-- Vista previa iframe OPCIONAL -->
                <div v-if="sitio.mostrarIframe" class="relative h-64 rounded-xl overflow-hidden border border-slate-700 bg-white">
                  <iframe
                    :key="frameKeys[sitio.id] || 0"
                    :src="sitio.url"
                    :title="sitio.titulo"
                    class="w-full h-full border-none"
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    loading="lazy"
                  ></iframe>
                </div>
              </div>

              <!-- Acciones de la tarjeta -->
              <div class="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
                <div class="flex items-center gap-2">
                  <a
                    :href="sitio.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-lg font-medium transition-colors"
                  >
                    Abrir sitio ↗
                  </a>
                  <button
                    @click="toggleIframe(sitio)"
                    class="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg cursor-pointer transition-colors"
                  >
                    {{ sitio.mostrarIframe ? 'Ocultar vista' : 'Probar vista previa' }}
                  </button>
                </div>

                <div class="flex items-center gap-1">
                  <button
                    v-if="sitio.mostrarIframe"
                    @click="refrescarSitio(sitio.id)"
                    title="Refrescar vista"
                    class="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    ↻
                  </button>
                  <button
                    @click="eliminarSitio(sitio.id)"
                    title="Eliminar sitio"
                    class="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- SIDEBAR DERECHO (AÑADIR SITIO) -->
      <aside
        :class="[
          'fixed md:absolute right-0 top-0 bottom-0 w-80 sm:w-96 bg-slate-900 border-l border-slate-800 shadow-2xl transform transition-transform duration-300 z-30 flex flex-col',
          sidebarAbierto ? 'translate-x-0' : 'translate-x-full'
        ]"
      >
        <div class="p-4 border-b border-slate-800 flex items-center justify-between">
          <h2 class="font-bold text-slate-100 text-sm">Agregar Nuevo Sitio</h2>
          <button
            @click="sidebarAbierto = false"
            class="p-1 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form @submit.prevent="guardarSitio" class="p-4 space-y-4 flex-1 overflow-y-auto">
          <div>
            <label class="block text-xs font-semibold text-slate-400 mb-1">Título / Institución *</label>
            <input
              v-model="nuevoSitio.titulo"
              type="text"
              required
              placeholder="Ej: Municipalidad de Viña del Mar"
              class="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-400 mb-1">URL del portal *</label>
            <input
              v-model="nuevoSitio.url"
              type="url"
              required
              placeholder="https://www.munivina.cl/concursos-publicos/"
              class="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-400 mb-1">Categoría</label>
            <select
              v-model="nuevoSitio.categoria"
              class="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="Gobierno / Oficial">Gobierno / Oficial</option>
              <option value="Municipalidad">Municipalidad</option>
              <option value="Salud">Salud</option>
              <option value="Universidades">Universidades</option>
              <option value="General">General</option>
            </select>
          </div>

          <button
            type="submit"
            class="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-md shadow-indigo-600/20"
          >
            Guardar Canal
          </button>

          <div class="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-300 leading-relaxed">
            <strong>Tip:</strong> Si un sitio municipal bloquea la vista previa dentro del marco, déjala oculta y usa el botón <em>Abrir sitio ↗</em> o espera al verificador automático.
          </div>
        </form>
      </aside>
    </div>

    <!-- TOAST -->
    <div
      v-if="toast.visible"
      class="fixed bottom-4 right-4 bg-slate-800 border border-slate-700 text-slate-100 px-4 py-2.5 rounded-xl shadow-xl text-xs font-medium z-50"
    >
      {{ toast.mensaje }}
    </div>
  </div>
</template>

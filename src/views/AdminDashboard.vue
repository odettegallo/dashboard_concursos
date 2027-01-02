<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { signOut } from 'firebase/auth'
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
import { auth, db } from '../firebase/config'

const router = useRouter()
const sitiosRef = collection(db, 'concursos_sitios')

const sitios = ref([])
const cargando = ref(true)
const errorMsg = ref('')
const gridCols = ref(2)
const sidebarAbierto = ref(false)
const toast = ref({ visible: false, mensaje: '' })
const frameKeys = ref({})
let unsubscribe = null

const nuevoSitio = ref({
  titulo: '',
  url: '',
  categoria: 'Municipalidad'
})

const usuarioAdmin = computed(() => auth.currentUser?.email || 'Admin')

onMounted(() => {
  const q = query(sitiosRef, orderBy('creadoEn', 'desc'))

  unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      errorMsg.value = ''
      sitios.value = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }))
      cargando.value = false
    },
    (error) => {
      console.error('Error leyendo concursos_sitios:', error)
      errorMsg.value = `No se pudieron cargar los sitios (${error.code || 'error'}). Revisa las reglas de Firestore.`
      cargando.value = false
    }
  )
})

onUnmounted(() => {
  if (unsubscribe) unsubscribe()
})

const mostrarToast = (mensaje) => {
  toast.value = { visible: true, mensaje }
  setTimeout(() => {
    toast.value.visible = false
  }, 3000)
}

const normalizarUrl = (rawUrl) => {
  const limpia = rawUrl.trim()
  if (!limpia.startsWith('http://') && !limpia.startsWith('https://')) {
    return `https://${limpia}`
  }
  return limpia
}

const guardarSitio = async () => {
  if (!nuevoSitio.value.titulo.trim() || !nuevoSitio.value.url.trim()) return

  errorMsg.value = ''
  try {
    await addDoc(sitiosRef, {
      titulo: nuevoSitio.value.titulo.trim(),
      url: normalizarUrl(nuevoSitio.value.url),
      categoria: nuevoSitio.value.categoria,
      estado: 'sin_cambios',
      resumen: 'Esperando primera verificación o revisión manual',
      mostrarIframe: false,
      creadoEn: serverTimestamp()
    })

    nuevoSitio.value.titulo = ''
    nuevoSitio.value.url = ''
    sidebarAbierto.value = false
    mostrarToast('Sitio agregado al panel')
  } catch (error) {
    console.error('Error al guardar:', error)
    errorMsg.value = `Error al guardar en Firestore (${error.code || 'desconocido'}).`
  }
}

const eliminarSitio = async (id) => {
  if (!confirm('¿Seguro que quieres eliminar este canal de monitoreo?')) return
  errorMsg.value = ''
  try {
    await deleteDoc(doc(db, 'concursos_sitios', id))
    mostrarToast('Canal eliminado')
  } catch (error) {
    console.error('Error al eliminar:', error)
    errorMsg.value = `Error al eliminar (${error.code || 'desconocido'}).`
  }
}

const cambiarEstado = async (id, nuevoEstado) => {
  errorMsg.value = ''
  try {
    await updateDoc(doc(db, 'concursos_sitios', id), { estado: nuevoEstado })
    mostrarToast('Estado actualizado')
  } catch (error) {
    console.error('Error al actualizar estado:', error)
    errorMsg.value = `Error al actualizar estado (${error.code || 'desconocido'}).`
  }
}

const toggleIframe = (sitio) => {
  sitio.mostrarIframe = !sitio.mostrarIframe
}

const refrescarSitio = (id) => {
  frameKeys.value[id] = (frameKeys.value[id] || 0) + 1
  mostrarToast('Refrescando vista...')
}

const refrescarTodos = () => {
  sitios.value.forEach((s) => {
    frameKeys.value[s.id] = (frameKeys.value[s.id] || 0) + 1
  })
  mostrarToast('Refrescando todos los sitios...')
}

const cargarEjemplos = async () => {
  errorMsg.value = ''
  const ejemplos = [
    {
      titulo: 'Municipalidad de Viña del Mar',
      url: 'https://www.munivina.cl/concursos-publicos/',
      categoria: 'Municipalidad'
    },
    {
      titulo: 'Municipalidad de Valparaíso',
      url: 'https://municipalidaddevalparaiso.cl/bases/',
      categoria: 'Municipalidad'
    }
  ]

  try {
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
  } catch (error) {
    console.error('Error cargando ejemplos:', error)
    errorMsg.value = `Error al cargar ejemplos (${error.code || 'desconocido'}).`
  }
}

const clasesGrilla = () => {
  if (gridCols.value === 1) return 'grid-cols-1'
  if (gridCols.value === 3) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
  return 'grid-cols-1 md:grid-cols-2'
}

const infoEstado = (estado) => {
  switch (estado) {
    case 'activo':
      return {
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dot: 'bg-emerald-500'
      }
    case 'bloqueado':
      return {
        badge: 'bg-amber-50 text-amber-700 border-amber-200',
        dot: 'bg-amber-500'
      }
    case 'error':
      return {
        badge: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-500'
      }
    default:
      return {
        badge: 'bg-slate-100 text-slate-600 border-slate-200',
        dot: 'bg-slate-400'
      }
  }
}

const cerrarSesion = async () => {
  if (unsubscribe) unsubscribe()
  await signOut(auth)
  await router.replace('/login')
}
</script>

<template>
  <div class="min-h-screen h-screen flex flex-col bg-slate-50 text-slate-800 overflow-hidden font-sans">
    <!-- NAVBAR -->
    <header class="h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 flex items-center justify-between shrink-0 z-20 shadow-xs">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center text-white shadow-sm">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <rect width="7" height="7" x="3" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="14" rx="1" />
            <rect width="7" height="7" x="3" y="14" rx="1" />
          </svg>
        </div>
        <div>
          <h1 class="font-bold text-base md:text-lg leading-tight text-slate-900">
            Admin · Monitor de Concursos
          </h1>
          <p class="text-[11px] text-slate-500">{{ usuarioAdmin }}</p>
        </div>
      </div>

      <div class="flex items-center gap-2 md:gap-3">
        <router-link
          to="/dashboard"
          class="hidden sm:inline-flex px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium transition-colors"
        >
          Vista Lector
        </router-link>

        <div class="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            v-for="n in [1, 2, 3]"
            :key="n"
            @click="gridCols = n"
            :class="[
              'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              gridCols === n
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-200'
            ]"
          >
            {{ n }}x{{ n }}
          </button>
        </div>

        <button
          @click="refrescarTodos"
          class="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium cursor-pointer transition-colors"
        >
          ↻ <span class="hidden sm:inline ml-1">Refrescar</span>
        </button>

        <button
          @click="sidebarAbierto = true"
          class="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-sm shadow-indigo-600/20 transition-colors"
        >
          + <span class="hidden sm:inline ml-1">Añadir Sitio</span>
        </button>

        <button
          @click="cerrarSesion"
          class="px-3 py-2 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
        >
          Salir
        </button>
      </div>
    </header>

    <!-- CONTENIDO -->
    <div class="flex-1 flex overflow-hidden relative">
      <main class="flex-1 p-4 overflow-y-auto">
        <div class="mb-4 px-4 py-2.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between text-xs text-slate-600 shadow-xs">
          <div class="flex items-center gap-2">
            <span class="relative flex h-2 w-2">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>{{ cargando ? 'Conectando a Firestore...' : 'Modo Administrador · Sincronizado' }}</span>
          </div>
          <div class="flex items-center gap-3">
            <span class="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md font-mono border border-indigo-200">
              {{ sitios.length }} Sitios
            </span>
            <button
              v-if="!cargando"
              @click="cargarEjemplos"
              class="text-indigo-600 hover:text-indigo-800 underline font-medium cursor-pointer"
            >
              Cargar Ejemplos
            </button>
          </div>
        </div>

        <div
          v-if="errorMsg"
          class="mb-4 px-4 py-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center justify-between gap-3"
        >
          <span>{{ errorMsg }}</span>
          <button
            @click="errorMsg = ''"
            class="text-rose-500 hover:text-rose-800 font-bold cursor-pointer px-1"
            title="Cerrar aviso"
          >
            ✕
          </button>
        </div>

        <div
          v-if="!cargando && sitios.length === 0"
          class="h-80 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-300 rounded-2xl bg-white"
        >
          <h3 class="text-lg font-bold text-slate-800 mb-1">No hay canales de monitoreo</h3>
          <p class="text-sm text-slate-500 max-w-md mb-5">
            Agrega las páginas de concursos públicos que quieres vigilar en tu grilla.
          </p>
          <button
            @click="sidebarAbierto = true"
            class="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            + Agregar mi primer sitio
          </button>
        </div>

        <div v-else :class="['grid gap-4', clasesGrilla()]">
          <div
            v-for="sitio in sitios"
            :key="sitio.id"
            class="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col shadow-xs hover:shadow-md hover:border-slate-300 transition-all"
          >
            <div class="px-4 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 overflow-hidden">
                <span :class="['w-2.5 h-2.5 rounded-full shrink-0', infoEstado(sitio.estado).dot]"></span>
                <h3 class="font-semibold text-sm text-slate-900 truncate" :title="sitio.titulo">
                  {{ sitio.titulo }}
                </h3>
              </div>
              <span class="text-[10px] font-medium bg-white text-slate-600 px-2 py-0.5 rounded-full border border-slate-200 shrink-0">
                {{ sitio.categoria }}
              </span>
            </div>

            <div class="p-4 flex-1 flex flex-col justify-between gap-3">
              <div class="space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <select
                    :value="sitio.estado"
                    @change="cambiarEstado(sitio.id, $event.target.value)"
                    :class="[
                      'text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none',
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

                <p class="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                  {{ sitio.resumen || 'Haz clic en abrir sitio externo para revisar manualmente o espera al verificador automático.' }}
                </p>

                <div v-if="sitio.mostrarIframe" class="relative h-64 rounded-xl overflow-hidden border border-slate-300 bg-white">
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

              <div class="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <div class="flex items-center gap-2">
                  <a
                    :href="sitio.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg font-medium transition-colors"
                  >
                    Abrir sitio ↗
                  </a>
                  <button
                    @click="toggleIframe(sitio)"
                    class="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer transition-colors"
                  >
                    {{ sitio.mostrarIframe ? 'Ocultar vista' : 'Probar vista previa' }}
                  </button>
                </div>

                <div class="flex items-center gap-1">
                  <button
                    v-if="sitio.mostrarIframe"
                    @click="refrescarSitio(sitio.id)"
                    title="Refrescar vista"
                    class="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    ↻
                  </button>
                  <button
                    @click="eliminarSitio(sitio.id)"
                    title="Eliminar sitio"
                    class="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- SIDEBAR DERECHO -->
      <aside
        :class="[
          'fixed md:absolute right-0 top-0 bottom-0 w-80 sm:w-96 bg-white border-l border-slate-200 shadow-2xl transform transition-transform duration-300 z-30 flex flex-col',
          sidebarAbierto ? 'translate-x-0' : 'translate-x-full'
        ]"
      >
        <div class="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 class="font-bold text-slate-900 text-sm">Agregar Nuevo Sitio</h2>
          <button
            @click="sidebarAbierto = false"
            class="p-1 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form @submit.prevent="guardarSitio" class="p-4 space-y-4 flex-1 overflow-y-auto">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Título / Institución *</label>
            <input
              v-model="nuevoSitio.titulo"
              type="text"
              required
              placeholder="Ej: Municipalidad de Viña del Mar"
              class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">URL del portal *</label>
            <input
              v-model="nuevoSitio.url"
              type="url"
              required
              placeholder="https://www.munivina.cl/concursos-publicos/"
              class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Categoría</label>
            <select
              v-model="nuevoSitio.categoria"
              class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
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
            class="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-sm shadow-indigo-600/20"
          >
            Guardar Canal
          </button>
        </form>
      </aside>
    </div>

    <!-- TOAST -->
    <div
      v-if="toast.visible"
      class="fixed bottom-4 right-4 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-medium z-50"
    >
      {{ toast.mensaje }}
    </div>
  </div>
</template>

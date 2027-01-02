<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { signOut } from 'firebase/auth'
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore'
import { auth, db } from '../firebase/config'
import AppNavbar from '../components/AppNavbar.vue'


const router = useRouter()
const sitiosRef = collection(db, 'concursos_sitios')

const sitios = ref([])
const cargando = ref(true)
const errorMsg = ref('')
const gridCols = ref(2)
const filtroEstado = ref('todos')
const filtroCategoria = ref('todas')
const frameKeys = ref({})
const estadosIframe = ref({})
let unsubscribe = null

const usuarioActual = computed(() => auth.currentUser?.email || 'Lector')

const categoriasDisponibles = computed(() => {
  const set = new Set(sitios.value.map((s) => s.categoria).filter(Boolean))
  return ['todas', ...Array.from(set)]
})

const sitiosFiltrados = computed(() => {
  return sitios.value.filter((sitio) => {
    const matchEstado = filtroEstado.value === 'todos' || sitio.estado === filtroEstado.value
    const matchCategoria =
      filtroCategoria.value === 'todas' || sitio.categoria === filtroCategoria.value
    return matchEstado && matchCategoria
  })
})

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
      errorMsg.value = `No se pudieron cargar los concursos (${error.code || 'error'}).`
      cargando.value = false
    }
  )
})

onUnmounted(() => {
  if (unsubscribe) unsubscribe()
})

const clasesGrilla = () => {
  if (gridCols.value === 1) return 'grid-cols-1'
  if (gridCols.value === 3) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
  return 'grid-cols-1 md:grid-cols-2'
}

const infoEstado = (estado) => {
  switch (estado) {
    case 'activo':
      return {
        label: 'Concursos / Cambios',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dot: 'bg-emerald-500'
      }
    case 'bloqueado':
      return {
        label: 'Requiere abrir externa',
        badge: 'bg-amber-50 text-amber-700 border-amber-200',
        dot: 'bg-amber-500'
      }
    case 'error':
      return {
        label: 'Error de acceso',
        badge: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-500'
      }
    default:
      return {
        label: 'Sin cambios',
        badge: 'bg-slate-100 text-slate-600 border-slate-200',
        dot: 'bg-slate-400'
      }
  }
}

const toggleIframe = (id) => {
  estadosIframe.value[id] = !estadosIframe.value[id]
}

const refrescarSitio = (id) => {
  frameKeys.value[id] = (frameKeys.value[id] || 0) + 1
}

const refrescarTodos = () => {
  sitiosFiltrados.value.forEach((s) => {
    frameKeys.value[s.id] = (frameKeys.value[s.id] || 0) + 1
  })
}

const cerrarSesion = async () => {
  if (unsubscribe) unsubscribe()
  await signOut(auth)
  await router.replace('/login')
}
</script>

<template>
  <div class="min-h-screen flex flex-col bg-slate-50 text-slate-800 font-sans">
    <!-- NAVBAR -->
    <AppNavbar
  variant="reader"
  :user-email="usuarioActual"
  v-model:grid-cols="gridCols"
  @refresh="refrescarTodos"
  @logout="cerrarSesion"
/>



    <!-- CONTENIDO -->
    <main class="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
      <!-- Barra de filtros y estado -->
      <div class="mb-5 p-3.5 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div class="flex items-center gap-2 text-xs text-slate-600">
          <span class="relative flex h-2 w-2">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>{{ cargando ? 'Cargando...' : 'Solo lectura · Sincronizado' }}</span>
          <span class="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md font-mono border border-indigo-200">
            {{ sitiosFiltrados.length }} / {{ sitios.length }}
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <select
            v-model="filtroEstado"
            class="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="todos">Todos los estados</option>
            <option value="activo">Concursos / Cambios</option>
            <option value="sin_cambios">Sin cambios</option>
            <option value="bloqueado">Requiere abrir externa</option>
            <option value="error">Error de acceso</option>
          </select>

          <select
            v-model="filtroCategoria"
            class="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option v-for="cat in categoriasDisponibles" :key="cat" :value="cat">
              {{ cat === 'todas' ? 'Todas las categorías' : cat }}
            </option>
          </select>
        </div>
      </div>

      <!-- Error -->
      <div
        v-if="errorMsg"
        class="mb-4 px-4 py-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs"
      >
        {{ errorMsg }}
      </div>

      <!-- Vacío -->
      <div
        v-if="!cargando && sitiosFiltrados.length === 0"
        class="py-16 text-center bg-white border-2 border-dashed border-slate-200 rounded-2xl"
      >
        <h2 class="text-base font-bold text-slate-800 mb-1">Sin sitios para mostrar</h2>
        <p class="text-xs text-slate-500">Prueba cambiando los filtros o espera a que el administrador publique canales.</p>
      </div>

      <!-- Grilla -->
      <div v-else :class="['grid gap-4', clasesGrilla()]">
        <article
          v-for="sitio in sitiosFiltrados"
          :key="sitio.id"
          class="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-all"
        >
          <div class="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 overflow-hidden">
              <span :class="['w-2.5 h-2.5 rounded-full shrink-0', infoEstado(sitio.estado).dot]"></span>
              <h2 class="font-semibold text-sm text-slate-900 truncate" :title="sitio.titulo">
                {{ sitio.titulo }}
              </h2>
            </div>
            <span class="text-[10px] font-medium bg-white text-slate-600 px-2 py-0.5 rounded-full border border-slate-200 shrink-0">
              {{ sitio.categoria || 'General' }}
            </span>
          </div>

          <div class="p-4 flex-1 flex flex-col justify-between gap-3">
            <div class="space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span
                  :class="[
                    'text-xs font-semibold px-2.5 py-1 rounded-full border',
                    infoEstado(sitio.estado).badge
                  ]"
                >
                  {{ infoEstado(sitio.estado).label }}
                </span>
                <span class="text-[11px] text-slate-500">
                  {{ sitio.ultimaRevision || 'Sin chequeo auto' }}
                </span>
              </div>

              <p class="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                {{ sitio.resumen || 'Abre el sitio externo para revisar las bases vigentes.' }}
              </p>

              <div v-if="estadosIframe[sitio.id]" class="relative h-64 rounded-xl overflow-hidden border border-slate-300 bg-white">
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
                  @click="toggleIframe(sitio.id)"
                  class="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer transition-colors"
                >
                  {{ estadosIframe[sitio.id] ? 'Ocultar vista' : 'Probar vista previa' }}
                </button>
              </div>

              <button
                v-if="estadosIframe[sitio.id]"
                @click="refrescarSitio(sitio.id)"
                title="Refrescar vista"
                class="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                ↻
              </button>
            </div>
          </div>
        </article>
      </div>
    </main>
  </div>
</template>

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

// Estado del formulario
const nuevoConcurso = ref({
  titulo: '',
  institucion: '',
  url: '',
  categoria: 'Informática',
  fechaCierre: '',
  estado: 'Por revisar'
})

const concursos = ref([])
const cargando = ref(true)
const errorMsg = ref('')
let unsubscribe = null

// Referencia a la colección en Firestore
const concursosRef = collection(db, 'concursos')

// Escuchar cambios en tiempo real al montar el componente
onMounted(() => {
  const q = query(concursosRef, orderBy('creadoEn', 'desc'))

  unsubscribe = onSnapshot(q, (snapshot) => {
    concursos.value = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
    cargando.value = false
  }, (error) => {
    console.error("Error leyendo Firestore:", error)
    errorMsg.value = 'No se pudieron cargar los concursos. Revisa la consola y tus reglas de Firestore.'
    cargando.value = false
  })
})

// Limpiar la suscripción al desmontar
onUnmounted(() => {
  if (unsubscribe) unsubscribe()
})

// Guardar nuevo concurso
const guardarConcurso = async () => {
  if (!nuevoConcurso.value.titulo || !nuevoConcurso.value.url) return

  errorMsg.value = ''
  try {
    await addDoc(concursosRef, {
      ...nuevoConcurso.value,
      creadoEn: serverTimestamp()
    })

    // Limpiar formulario manteniendo la categoría por comodidad
    nuevoConcurso.value = {
      titulo: '',
      institucion: '',
      url: '',
      categoria: nuevoConcurso.value.categoria,
      fechaCierre: '',
      estado: 'Por revisar'
    }
  } catch (error) {
    console.error("Error al guardar:", error)
    errorMsg.value = 'Error al guardar el concurso.'
  }
}

// Actualizar estado (ej: de "Por revisar" a "Postulando")
const cambiarEstado = async (id, nuevoEstado) => {
  try {
    const docRef = doc(db, 'concursos', id)
    await updateDoc(docRef, { estado: nuevoEstado })
  } catch (error) {
    console.error("Error al actualizar estado:", error)
  }
}

// Eliminar concurso
const eliminarConcurso = async (id) => {
  if (!confirm('¿Seguro que quieres eliminar este concurso?')) return
  try {
    await deleteDoc(doc(db, 'concursos', id))
  } catch (error) {
    console.error("Error al eliminar:", error)
  }
}

// Colores según el estado
const colorEstado = (estado) => {
  switch (estado) {
    case 'Postulando': return 'bg-blue-100 text-blue-800 border-blue-200'
    case 'Cerrado': return 'bg-gray-100 text-gray-600 border-gray-200'
    case 'Descartado': return 'bg-red-100 text-red-800 border-red-200'
    default: return 'bg-amber-100 text-amber-800 border-amber-200'
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8">
    <div class="max-w-5xl mx-auto">

      <!-- Header -->
      <header class="mb-8">
        <h1 class="text-3xl font-bold text-slate-900">Dashboard de Concursos Públicos</h1>
        <p class="text-slate-600 mt-1">Centraliza tus links y haz seguimiento en tiempo real.</p>
      </header>

      <!-- Alerta de error -->
      <div v-if="errorMsg" class="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
        {{ errorMsg }}
      </div>

      <!-- Formulario -->
      <section class="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8">
        <h2 class="text-lg font-semibold mb-4">Agregar nuevo concurso</h2>
        <form @submit.prevent="guardarConcurso" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Título / Cargo *</label>
            <input
              v-model="nuevoConcurso.titulo"
              type="text"
              required
              placeholder="Ej: Analista de Sistemas"
              class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Institución</label>
            <input
              v-model="nuevoConcurso.institucion"
              type="text"
              placeholder="Ej: Servicio de Salud"
              class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">URL de la convocatoria *</label>
            <input
              v-model="nuevoConcurso.url"
              type="url"
              required
              placeholder="https://..."
              class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Categoría</label>
            <select
              v-model="nuevoConcurso.categoria"
              class="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Informática">Informática</option>
              <option value="Administración">Administración</option>
              <option value="Salud">Salud</option>
              <option value="Educación">Educación</option>
              <option value="Otros">Otros</option>
            </select>
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Fecha de cierre</label>
            <input
              v-model="nuevoConcurso.fechaCierre"
              type="date"
              class="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div class="flex items-end">
            <button
              type="submit"
              class="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors cursor-pointer"
            >
              + Guardar Concurso
            </button>
          </div>
        </form>
      </section>

      <!-- Lista de Concursos -->
      <section>
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-semibold">Concursos guardados ({{ concursos.length }})</h2>
        </div>

        <div v-if="cargando" class="text-center py-12 text-slate-500">
          Cargando desde Firestore...
        </div>

        <div v-else-if="concursos.length === 0" class="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
          No hay concursos guardados aún. Agrega el primero arriba.
        </div>

        <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            v-for="item in concursos"
            :key="item.id"
            class="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between gap-4"
          >
            <div>
              <div class="flex items-start justify-between gap-2 mb-2">
                <span class="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                  {{ item.categoria }}
                </span>
                <select
                  :value="item.estado"
                  @change="cambiarEstado(item.id, $event.target.value)"
                  :class="colorEstado(item.estado)"
                  class="text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none"
                >
                  <option value="Por revisar">Por revisar</option>
                  <option value="Postulando">Postulando</option>
                  <option value="Cerrado">Cerrado</option>
                  <option value="Descartado">Descartado</option>
                </select>
              </div>

              <h3 class="font-bold text-slate-900 text-lg leading-snug">{{ item.titulo }}</h3>
              <p v-if="item.institucion" class="text-sm text-slate-600 mt-1">{{ item.institucion }}</p>

              <p v-if="item.fechaCierre" class="text-xs text-slate-500 mt-2">
                Cierra el: <span class="font-medium text-slate-700">{{ item.fechaCierre }}</span>
              </p>
            </div>

            <div class="flex items-center justify-between pt-3 border-t border-slate-100">
              <a
                :href="item.url"
                target="_blank"
                rel="noopener noreferrer"
                class="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline"
              >
                Ir a la postulación ↗
              </a>
              <button
                @click="eliminarConcurso(item.id)"
                class="text-xs text-red-500 hover:text-red-700 font-medium cursor-pointer"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      </section>

    </div>
  </div>
</template>

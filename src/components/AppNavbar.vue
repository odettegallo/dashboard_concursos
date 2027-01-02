<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
  variant: {
    type: String,
    default: 'reader', // 'admin' | 'reader'
    validator: (v) => ['admin', 'reader'].includes(v)
  },
  userEmail: {
    type: String,
    default: ''
  },
  gridCols: {
    type: Number,
    default: 2
  },
  showGridControls: {
    type: Boolean,
    default: true
  },
  showAddButton: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:gridCols', 'refresh', 'add-site', 'logout'])

const route = useRoute()

const esAdmin = computed(() => props.variant === 'admin')



const subtitulo = computed(() => {
  const rolLabel = esAdmin.value ? 'Administrador' : 'Vista de lector'
  return props.userEmail ? `${rolLabel} · ${props.userEmail}` : rolLabel
})
</script>

<template>
<header
  class="min-h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-4 py-2 flex items-center justify-between gap-2 shrink-0 sticky top-0 z-20 shadow-xs"
>
  <div class="flex items-center gap-2.5 min-w-0">
    <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center text-white shadow-sm shrink-0">
      <!-- icono -->
    </div>
    <div class="min-w-0">
      <h1 class="font-bold text-sm sm:text-lg leading-tight text-slate-900 truncate">
        <span class="hidden sm:inline">{{ esAdmin ? 'Admin · ' : '' }}</span>Monitor
      </h1>
      <p class="text-[11px] text-slate-500 truncate hidden md:block">{{ subtitulo }}</p>
    </div>
  </div>

  <div class="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
    <RouterLink
      v-if="esAdmin && route.path !== '/dashboard'"
      to="/dashboard"
      class="hidden lg:inline-flex px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium transition-colors"
    >
      Vista Lector
    </RouterLink>

    <div
      v-if="showGridControls"
      class="hidden sm:flex bg-slate-100 p-1 rounded-xl border border-slate-200"
    >
      <button
        v-for="n in [1, 2, 3]"
        :key="n"
        type="button"
        @click="emit('update:gridCols', n)"
        :class="[
          'px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer',
          gridCols === n ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200'
        ]"
      >
        {{ n }}x{{ n }}
      </button>
    </div>

    <button
      type="button"
      @click="emit('refresh')"
      aria-label="Refrescar"
      class="px-2.5 sm:px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-medium cursor-pointer"
    >
      ↻<span class="hidden md:inline ml-1">Refrescar</span>
    </button>

    <button
      v-if="esAdmin && showAddButton"
      type="button"
      @click="emit('add-site')"
      aria-label="Añadir Sitio"
      class="px-2.5 sm:px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
    >
      +<span class="hidden md:inline ml-1">Añadir Sitio</span>
    </button>

    <button
      type="button"
      @click="emit('logout')"
      class="px-2.5 sm:px-3 py-2 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
    >
      Salir
    </button>
  </div>
</header>

</template>

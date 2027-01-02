<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth'
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../firebase/config'

const router = useRouter()
const route = useRoute()

const modoRegistro = ref(false)
const nombre = ref('')
const email = ref('')
const password = ref('')
const cargando = ref(false)
const errorMsg = ref('')

const obtenerDestino = async (uid) => {
  const redirectQuery = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  try {
    const snap = await getDoc(doc(db, 'usuarios', uid))
    const role = snap.exists() && snap.data().role === 'admin' ? 'admin' : 'reader'

    if (role === 'admin') {
      return redirectQuery.startsWith('/admin') ? redirectQuery : '/admin'
    }
    return redirectQuery.startsWith('/dashboard') ? redirectQuery : '/dashboard'
  } catch {
    return '/dashboard'
  }
}

const enviarFormulario = async () => {
  errorMsg.value = ''
  cargando.value = true

  try {
    const correo = email.value.trim()

    if (modoRegistro.value) {
      const cred = await createUserWithEmailAndPassword(auth, correo, password.value)
      const user = cred.user

      if (nombre.value.trim()) {
        await updateProfile(user, { displayName: nombre.value.trim() })
      }

      // Crea el perfil de lector en Firestore (coincide con las reglas de seguridad)
      await setDoc(doc(db, 'usuarios', user.uid), {
        email: correo,
        nombre: nombre.value.trim() || correo.split('@')[0],
        role: 'reader',
        creadoEn: serverTimestamp()
      })

      await router.replace('/dashboard')
    } else {
      const cred = await signInWithEmailAndPassword(auth, correo, password.value)
      const destino = await obtenerDestino(cred.user.uid)
      await router.replace(destino)
    }
  } catch (error) {
    console.error('Error de autenticación:', error)
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
      case 'auth/wrong-password':
        errorMsg.value = 'Correo o contraseña incorrectos.'
        break
      case 'auth/email-already-in-use':
        errorMsg.value = 'Ese correo ya está registrado. Intenta iniciar sesión.'
        break
      case 'auth/weak-password':
        errorMsg.value = 'La contraseña debe tener al menos 6 caracteres.'
        break
      default:
        errorMsg.value = `No se pudo completar el acceso (${error.code || 'error'}).`
    }
  } finally {
    cargando.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center p-4 font-sans">
    <div class="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-6 md:p-8">
      <!-- Encabezado -->
      <div class="flex items-center gap-3 mb-6">
        <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <rect width="7" height="7" x="3" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="14" rx="1" />
            <rect width="7" height="7" x="3" y="14" rx="1" />
          </svg>
        </div>
        <div>
          <h1 class="text-lg font-bold text-slate-900">Monitor de Concursos</h1>
          <p class="text-xs text-slate-500">
            {{ modoRegistro ? 'Crea una cuenta de lector' : 'Inicia sesión para ver el panel' }}
          </p>
        </div>
      </div>

      <!-- Selector Login / Registro -->
      <div class="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200 mb-5 text-xs font-semibold">
        <button
          type="button"
          @click="modoRegistro = false; errorMsg = ''"
          :class="[
            'py-2 rounded-lg transition-all cursor-pointer',
            !modoRegistro ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          ]"
        >
          Iniciar sesión
        </button>
        <button
          type="button"
          @click="modoRegistro = true; errorMsg = ''"
          :class="[
            'py-2 rounded-lg transition-all cursor-pointer',
            modoRegistro ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          ]"
        >
          Registrarse (Lector)
        </button>
      </div>

      <!-- Error -->
      <div
        v-if="errorMsg"
        class="mb-4 px-3.5 py-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs"
      >
        {{ errorMsg }}
      </div>

      <!-- Formulario -->
      <form @submit.prevent="enviarFormulario" class="space-y-4">
        <div v-if="modoRegistro">
          <label class="block text-xs font-semibold text-slate-700 mb-1">Nombre</label>
          <input
            v-model="nombre"
            type="text"
            placeholder="Ej: Camila Soto"
            class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Correo electrónico *</label>
          <input
            v-model="email"
            type="email"
            required
            autocomplete="email"
            placeholder="lector@ejemplo.cl"
            class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Contraseña *</label>
          <input
            v-model="password"
            type="password"
            required
            minlength="6"
            :autocomplete="modoRegistro ? 'new-password' : 'current-password'"
            placeholder="Mínimo 6 caracteres"
            class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <button
          type="submit"
          :disabled="cargando"
          class="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-xl text-sm font-semibold cursor-pointer shadow-sm shadow-indigo-600/20 transition-colors"
        >
          {{ cargando ? 'Procesando...' : modoRegistro ? 'Crear cuenta de lector' : 'Entrar al panel' }}
        </button>
      </form>

      <p class="mt-5 text-[11px] text-slate-500 text-center leading-relaxed">
        Las cuentas nuevas entran como <strong>lector</strong> (solo lectura). El acceso de <strong>administrador</strong> se asigna en Firestore.
      </p>
    </div>
  </div>
</template>

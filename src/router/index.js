import { createRouter, createWebHistory } from 'vue-router'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '../firebase/config'

const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { guestOnly: true }
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../views/ReaderDashboard.vue'),
    meta: { requiresAuth: true, role: 'reader' }
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../views/AdminDashboard.vue'),
    meta: { requiresAuth: true, role: 'admin' }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

let authReadyPromise = null

function waitForAuthReady() {
  if (auth.currentUser) return Promise.resolve(auth.currentUser)
  if (!authReadyPromise) {
    authReadyPromise = new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        unsubscribe()
        authReadyPromise = null
        resolve(user)
      })
    })
  }
  return authReadyPromise
}

async function getUserRole(uid) {
  try {
    const snap = await getDoc(doc(db, 'usuarios', uid))
    if (!snap.exists()) return 'reader'
    return snap.data().role === 'admin' ? 'admin' : 'reader'
  } catch (err) {
    console.error('Error leyendo rol del usuario:', err)
    return 'reader'
  }
}

router.beforeEach(async (to) => {
  const user = await waitForAuthReady()

  if (to.meta.requiresAuth && !user) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (!user) return true

  const role = await getUserRole(user.uid)

  if (to.meta.guestOnly) {
    return role === 'admin' ? { name: 'admin' } : { name: 'dashboard' }
  }

  if (to.meta.role === 'admin' && role !== 'admin') {
    return { name: 'dashboard' }
  }

  return true
})

export default router

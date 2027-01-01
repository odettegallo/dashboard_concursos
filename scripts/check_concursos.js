import crypto from 'node:crypto'
import process from 'node:process'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import * as cheerio from 'cheerio'


// 1. Inicializar Firebase Admin desde la variable de entorno
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)

initializeApp({
  credential: cert(serviceAccount)
})

const db = getFirestore()

// Palabras clave para detectar si hay concursos activos en el texto
const KEYWORDS = [
  'concurso público',
  'concurso publico',
  'bases',
  'postulación',
  'postulacion',
  'convocatoria',
  'plazo',
  'llamado a concurso'
]

function formatearFechaChile() {
  return new Date().toLocaleString('es-CL', {
    timeZone: 'America/Santiago',
    dateStyle: 'short',
    timeStyle: 'short'
  })
}

async function revisarSitio(url) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000) // 15s máximo

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        // Simulamos un navegador normal para evitar bloqueos básicos
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    })
    clearTimeout(timeout)

    if (res.status === 403 || res.status === 401) {
      return {
        estado: 'bloqueado',
        resumen: `El servidor bloqueó el acceso automático (HTTP ${res.status}). Ábrelo externamente.`
      }
    }

    if (!res.ok) {
      return {
        estado: 'error',
        resumen: `Error al acceder al sitio (HTTP ${res.status}).`
      }
    }

    const html = await res.text()
    const $ = cheerio.load(html)

    // Eliminamos elementos que cambian dinámicamente y generan falsos positivos
    $('script, style, noscript, iframe, svg').remove()
    const textoLimpio = $('body').text().replace(/\s+/g, ' ').trim().toLowerCase()

    // Calculamos el hash del texto principal
    const hash = crypto.createHash('sha256').update(textoLimpio).digest('hex')

    // Contamos cuántas palabras clave aparecen
    const coincidencias = KEYWORDS.filter((kw) => textoLimpio.includes(kw))

    return {
      hash,
      coincidencias,
      longitud: textoLimpio.length
    }
  } catch (err) {
    clearTimeout(timeout)
    return {
      estado: 'error',
      resumen: `No se pudo conectar: ${err.message}`
    }
  }
}

async function main() {
  const snapshot = await db.collection('concursos_sitios').get()
  const fechaActual = formatearFechaChile()

  console.log(`Revisando ${snapshot.size} sitios...`)

  for (const docSnap of snapshot.docs) {
    const data = docSnap.data()
    if (!data.url) continue

    console.log(`-> Verificando: ${data.titulo} (${data.url})`)
    const resultado = await revisarSitio(data.url)

    // Si hubo bloqueo o error de red
    if (resultado.estado === 'bloqueado' || resultado.estado === 'error') {
      await docSnap.ref.update({
        estado: resultado.estado,
        resumen: resultado.resumen,
        ultimaRevision: fechaActual
      })
      continue
    }

    // Si la página tiene muy poco texto, probablemente se carga por JavaScript
    if (resultado.longitud < 150) {
      await docSnap.ref.update({
        estado: 'bloqueado',
        resumen: 'El sitio parece renderizarse por JavaScript. Revisa externamente.',
        ultimaRevision: fechaActual
      })
      continue
    }

    const hashAnterior = data.contentHash || null
    const huboCambio = hashAnterior && hashAnterior !== resultado.hash

    let nuevoEstado
let resumen

if (huboCambio) {
  nuevoEstado = 'activo'
  resumen = `¡Cambios detectados en la página! Palabras clave presentes: ${resultado.coincidencias.join(', ') || 'ninguna'}.`
} else if (!hashAnterior) {
  nuevoEstado = resultado.coincidencias.length > 0 ? 'activo' : 'sin_cambios'
  resumen =
    resultado.coincidencias.length > 0
      ? `Primera lectura completada. Se encontraron referencias a: ${resultado.coincidencias.slice(0, 4).join(', ')}.`
      : 'Primera lectura completada. Sin palabras clave evidentes.'
} else {
  nuevoEstado = 'sin_cambios'
  resumen = 'Sin cambios respecto a la última revisión.'
}

    await docSnap.ref.update({
      estado: nuevoEstado,
      resumen,
      contentHash: resultado.hash,
      ultimaRevision: fechaActual
    })
  }

  console.log('Revisión finalizada.')
}

main().catch((err) => {
  console.error('Error general en el script:', err)
  process.exit(1)
})

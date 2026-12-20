import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createGmsMiddleware } from './server/gms.js'

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, 'GMS_')
  const gms = createGmsMiddleware({ key: env.GMS_KEY, mock: env.GMS_MOCK })

  return {
    plugins: [vue(), {
      name: 'stayscope-local-gms',
      configureServer(server) {
        server.middlewares.use(gms)
      },
      configurePreviewServer(server) {
        server.middlewares.use(gms)
      },
    }],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
  }
})

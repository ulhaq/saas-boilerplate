import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createHead } from '@unhead/vue/client'
import App from './App.vue'
import { createAppRouter } from './router'
import { i18n } from './plugins/i18n'
import { configureApp } from '@/foundation/config'
import { installAnalytics } from '@/foundation/lib/analytics'
import { initTelemetry } from '@/foundation/lib/telemetry'
import { modules } from '@/products'
import './assets/index.css'

installAnalytics()
for (const module of modules) module.setup?.()
const homeRoute = modules.find((module) => module.homeRoute)?.homeRoute
if (homeRoute) configureApp({ homeRoute })

const app = createApp(App)
app.use(createPinia())
app.use(i18n)
app.use(createHead())
app.use(createAppRouter())
void initTelemetry(app)
app.mount('#app')

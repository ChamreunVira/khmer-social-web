import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from 'react-router-dom'
import AppContext from './context/AppContext.tsx'
import { registerServiceWorker } from './lib/push.ts'

void registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AppContext>
      <App />
    </AppContext> 
  </BrowserRouter>
)

import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './app/App.tsx'
import { BrowserRouter } from 'react-router-dom'
import AppContext from './app/AppContext.tsx'
import { registerServiceWorker } from './features/notifications';

void registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <AppContext>
      <App />
    </AppContext> 
  </BrowserRouter>
)

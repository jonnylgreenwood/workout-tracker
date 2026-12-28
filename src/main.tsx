import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import './index.css'

createRoot(document.getElementById('root')!).render(<App />)
if ('serviceWorker' in navigator && import.meta.env.MODE === 'production') {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
}

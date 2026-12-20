import { Gallery } from './ui/Gallery'
import Stage from './ui/components/Stage'
import './app/table.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has('gallery') ? <Gallery /> : <Stage>
      <App />
    </Stage>}
  </StrictMode>,
)

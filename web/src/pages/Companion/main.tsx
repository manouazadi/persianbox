/* SPDX-License-Identifier: GPL-3.0-only */
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import './styles.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { CompanionApp } from './CompanionApp'

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('../sw.js').catch(() => {})
  })
}

const el = document.getElementById('root')
if (el) {
  createRoot(el).render(
    <StrictMode>
      <CompanionApp />
    </StrictMode>,
  )
}

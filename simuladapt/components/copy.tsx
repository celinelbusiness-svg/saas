'use client'

import { useState } from 'react'

export function CopyButton({ text, label = 'Copier le lien' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="btn secondary sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 2000)
        } catch {
          window.prompt('Copiez ce lien :', text)
        }
      }}
    >
      {done ? 'Copié ✓' : label}
    </button>
  )
}

/** Bouton qui demande confirmation avant une action sensible. */
export function ConfirmButton({ children, message, className = 'btn danger sm' }: { children: React.ReactNode; message: string; className?: string }) {
  return (
    <button
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault()
      }}
    >
      {children}
    </button>
  )
}

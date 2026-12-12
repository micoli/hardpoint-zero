import { createContext, useContext } from 'react'
import { en } from './en'
import { fr, type Messages } from './fr'

export const DICTIONARIES = { fr, en }
export type Language = keyof typeof DICTIONARIES

const STORAGE_KEY = 'language'

const isLanguage = (value: string | null): value is Language => value === 'fr' || value === 'en'

export const loadLanguage = (): Language => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isLanguage(stored)) return stored
  } catch {
    // Storage can be unavailable, in private windows for instance.
  }
  return navigator.language.startsWith('fr') ? 'fr' : 'en'
}

export const saveLanguage = (language: Language) => {
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // The choice then only lasts for this visit.
  }
}

interface LanguageState {
  language: Language
  t: Messages
  setLanguage: (language: Language) => void
}

export const LanguageContext = createContext<LanguageState>({
  language: 'fr',
  t: fr,
  setLanguage: () => {},
})

export const useI18n = () => useContext(LanguageContext)

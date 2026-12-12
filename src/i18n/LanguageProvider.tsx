import { useEffect, useState, type ReactNode } from 'react'
import { DICTIONARIES, LanguageContext, loadLanguage, saveLanguage, type Language } from './language'

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<Language>(loadLanguage)
  const t = DICTIONARIES[language]

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t.title
  }, [language, t])

  const change = (next: Language) => {
    saveLanguage(next)
    setLanguage(next)
  }

  return (
    <LanguageContext.Provider value={{ language, t, setLanguage: change }}>
      {children}
    </LanguageContext.Provider>
  )
}

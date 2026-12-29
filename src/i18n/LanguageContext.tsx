import React, { createContext, useContext, useState } from 'react';
import { Language, Translations, TRANSLATIONS, getSavedLanguage, saveLanguage } from './translations';
import {
  localizeDynamicText,
  localizeCompetitionName,
  localizeNationality,
  localizePlaystyle,
  localizeInjuryName,
  localizeTacticValue,
  localizeNewsCategory,
  localizePlayerName
} from './dynamicTranslator';
import { playerMatchesSearchQuery } from './playerNameLocalizer';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
  tx: (ja: string, en: string, es?: string) => string;
  tr: (text: string | undefined | null) => string;
  localizeComp: (name: string) => string;
  localizeNat: (nat: string) => string;
  localizeStyle: (style: string) => string;
  localizeInjury: (inj: string) => string;
  localizeTactic: (val: string) => string;
  localizeNewsCat: (cat: string) => string;
  localizePlayer: (name: string | undefined | null) => string;
  matchPlayerSearch: (name: string | undefined | null, query: string) => boolean;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'ja',
  setLanguage: () => {},
  t: TRANSLATIONS['ja'],
  tx: (ja: string) => ja,
  tr: (text: string | undefined | null) => text || '',
  localizeComp: (name: string) => name,
  localizeNat: (nat: string) => nat,
  localizeStyle: (style: string) => style,
  localizeInjury: (inj: string) => inj,
  localizeTactic: (val: string) => val,
  localizeNewsCat: (cat: string) => cat,
  localizePlayer: (name: string | undefined | null) => name || '',
  matchPlayerSearch: (name: string | undefined | null, query: string) => playerMatchesSearchQuery(name, query)
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => getSavedLanguage());

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    saveLanguage(lang);
  };

  const t = TRANSLATIONS[language] || TRANSLATIONS['ja'];
  const tx = (ja: string, en: string, es?: string) => {
    if (language === 'en') return en;
    if (language === 'es') return es || en;
    return ja;
  };
  const tr = (text: string | undefined | null) => localizeDynamicText(text, language);
  const localizeComp = (name: string) => localizeCompetitionName(name, language);
  const localizeNat = (nat: string) => localizeNationality(nat, language);
  const localizeStyle = (style: string) => localizePlaystyle(style, language);
  const localizeInjury = (inj: string) => localizeInjuryName(inj, language);
  const localizeTactic = (val: string) => localizeTacticValue(val, language);
  const localizeNewsCat = (cat: string) => localizeNewsCategory(cat, language);
  const localizePlayer = (name: string | undefined | null) => localizePlayerName(name || '', language);
  const matchPlayerSearch = (name: string | undefined | null, query: string) => playerMatchesSearchQuery(name, query);

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        tx,
        tr,
        localizeComp,
        localizeNat,
        localizeStyle,
        localizeInjury,
        localizeTactic,
        localizeNewsCat,
        localizePlayer,
        matchPlayerSearch
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useI18n() {
  return useContext(LanguageContext);
}

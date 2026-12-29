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
  const ES_UI_FALLBACK: Record<string, string> = {
    Rank: 'Pos.', Budget: 'Presup.', Trust: 'Conf.', 'FA Trust': 'Conf. Fed.',
    'Pre-season': 'Pretemporada', Pre: 'Prev.', Close: 'Cerrar', Continue: 'Continuar',
    Player: 'Jugador', Club: 'Club', Rating: 'Nota', More: 'Más',
    Settings: 'Ajustes', Scouting: 'Ojeadores', Records: 'Registros',
    'National Team': 'Selección', Low: 'Bajo', Out: 'Baja', Pos: 'Pos',
    Min: 'Mín.', 'Min Bonus': 'Prima mín.', 'Window Closed': 'Mercado Cerrado',
    G: 'G', A: 'A', 'No Club': 'Sin Club', 'Tap to view squad': 'Tocar para ver plantilla',
    Grade: 'Nota', Points: 'Puntos', Start: 'Inicio', End: 'Final'
  };
  const tx = (ja: string, en: string, es?: string) => {
    if (language === 'en') return en;
    if (language === 'es') {
      if (es) return es;
      if (ES_UI_FALLBACK[en]) return ES_UI_FALLBACK[en];
      const translated = localizeDynamicText(ja, 'es');
      return translated && translated !== ja && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(translated) ? translated : en;
    }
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

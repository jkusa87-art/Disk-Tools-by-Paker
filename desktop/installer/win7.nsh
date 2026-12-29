; Wydanie 32-bitowe dla starszych Windows (makensis /DLEGACY). Teksty wspólne dla programów Paker.
LangString M_WIN7 ${LANG_POLISH} "Ten program wymaga systemu Windows 7 lub nowszego."
LangString T_WIN7 ${LANG_POLISH} "Wydanie 32-bitowe dla starszych Windows (wersja testowa). Nie było sprawdzone na Windows 7."
LangString M_WIN7 ${LANG_ENGLISH} "This program requires Windows 7 or later."
LangString T_WIN7 ${LANG_ENGLISH} "32-bit edition for older Windows (test version). It has not been checked on Windows 7."
LangString M_WIN7 ${LANG_GERMAN} "Dieses Programm benötigt Windows 7 oder neuer."
LangString T_WIN7 ${LANG_GERMAN} "32-Bit-Ausgabe für ältere Windows-Versionen (Testversion). Unter Windows 7 nicht geprüft."
LangString M_WIN7 ${LANG_FRENCH} "Ce programme nécessite Windows 7 ou une version ultérieure."
LangString T_WIN7 ${LANG_FRENCH} "Édition 32 bits pour les anciens Windows (version de test). Non vérifiée sous Windows 7."
LangString M_WIN7 ${LANG_SPANISH} "Este programa requiere Windows 7 o posterior."
LangString T_WIN7 ${LANG_SPANISH} "Edición de 32 bits para Windows antiguos (versión de prueba). No se ha comprobado en Windows 7."
LangString M_WIN7 ${LANG_ITALIAN} "Questo programma richiede Windows 7 o successivo."
LangString T_WIN7 ${LANG_ITALIAN} "Edizione a 32 bit per Windows meno recenti (versione di prova). Non verificata su Windows 7."
LangString M_WIN7 ${LANG_PORTUGUESEBR} "Este programa requer o Windows 7 ou posterior."
LangString T_WIN7 ${LANG_PORTUGUESEBR} "Edição de 32 bits para Windows mais antigos (versão de teste). Não foi verificada no Windows 7."
LangString M_WIN7 ${LANG_DUTCH} "Dit programma vereist Windows 7 of nieuwer."
LangString T_WIN7 ${LANG_DUTCH} "32-bits uitgave voor oudere Windows-versies (testversie). Niet gecontroleerd op Windows 7."
LangString M_WIN7 ${LANG_CZECH} "Tento program vyžaduje Windows 7 nebo novější."
LangString T_WIN7 ${LANG_CZECH} "32bitové vydání pro starší Windows (testovací verze). Na Windows 7 nebylo ověřeno."
LangString M_WIN7 ${LANG_SLOVAK} "Tento program vyžaduje Windows 7 alebo novší."
LangString T_WIN7 ${LANG_SLOVAK} "32-bitové vydanie pre staršie Windows (testovacia verzia). Na Windows 7 nebolo overené."
LangString M_WIN7 ${LANG_UKRAINIAN} "Для програми потрібна Windows 7 або новіша."
LangString T_WIN7 ${LANG_UKRAINIAN} "32-бітний випуск для старіших Windows (тестова версія). На Windows 7 не перевірено."
LangString M_WIN7 ${LANG_RUSSIAN} "Для программы нужна Windows 7 или новее."
LangString T_WIN7 ${LANG_RUSSIAN} "32-разрядный выпуск для старых Windows (тестовая версия). На Windows 7 не проверен."
LangString M_WIN7 ${LANG_TURKISH} "Bu program Windows 7 veya üstünü gerektirir."
LangString T_WIN7 ${LANG_TURKISH} "Eski Windows sürümleri için 32 bit sürüm (test sürümü). Windows 7’de denenmedi."
LangString M_WIN7 ${LANG_SIMPCHINESE} "本程序需要 Windows 7 或更高版本。"
LangString T_WIN7 ${LANG_SIMPCHINESE} "适用于旧版 Windows 的 32 位版本（测试版）。未在 Windows 7 上验证。"

; poprzednia kopia w innym folderze (np. wydanie 64-bitowe) znika; notatki i ustawienia użytkownika zostają
!macro PakerInnaKopia KEY
  Push $0
  ReadRegStr $0 HKLM "${KEY}" "InstallLocation"
  ${If} $0 != ""
  ${AndIf} $0 != "$INSTDIR"
  ${AndIf} ${FileExists} "$0\Odinstaluj.exe"
    ExecWait '"$0\Odinstaluj.exe" /S _?=$0'
    Delete "$0\Odinstaluj.exe"
    RMDir "$0"
  ${EndIf}
  Pop $0
!macroend

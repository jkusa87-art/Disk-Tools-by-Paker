; Wybór języka na osobnej stronie zaraz po ekranie powitalnym (w tym samym oknie instalatora).
; Zmiana języka + „Dalej” = ponowne uruchomienie instalatora z parametrem /LANG=<id>
; (po ponownym uruchomieniu strona języka jest pomijana).
Var LpCombo
Var LpId

Function LangParse
  ${GetParameters} $R0
  ${GetOptions} $R0 "/LANG=" $R1
  ${If} $R1 != ""
    StrCpy $LANGUAGE $R1
    StrCpy $LpId $R1
  ${EndIf}
FunctionEnd

!macro LpItem ID NAME
  ${NSD_CB_AddString} $LpCombo "${NAME}"
  ${If} $LANGUAGE == ${ID}
    StrCpy $2 "${NAME}"
  ${EndIf}
!macroend
!macro LpPick ID NAME
  ${If} $0 == "${NAME}"
    StrCpy $1 ${ID}
  ${EndIf}
!macroend

Function LangPageShow
  ${If} $LpId != ""
    Abort
  ${EndIf}
  !insertmacro MUI_HEADER_TEXT "Język / Language" "Wybierz język instalatora / Select the installer language"
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 10u 100% 24u "Wybierz język instalatora.$\r$\nSelect the installer language."
  Pop $0
  ${NSD_CreateDropList} 0 44u 60% 120u ""
  Pop $LpCombo
  StrCpy $2 "English"
  !insertmacro LpItem 1045 "Polski"
  !insertmacro LpItem 1033 "English"
!ifdef LP_FULL
  !insertmacro LpItem 1031 "Deutsch"
  !insertmacro LpItem 1036 "Français"
  !insertmacro LpItem 1034 "Español"
  !insertmacro LpItem 1040 "Italiano"
  !insertmacro LpItem 1046 "Português (Brasil)"
  !insertmacro LpItem 1043 "Nederlands"
  !insertmacro LpItem 1029 "Čeština"
  !insertmacro LpItem 1051 "Slovenčina"
  !insertmacro LpItem 1058 "Українська"
  !insertmacro LpItem 1049 "Русский"
  !insertmacro LpItem 1055 "Türkçe"
  !insertmacro LpItem 2052 "简体中文"
!endif
  ${NSD_CB_SelectString} $LpCombo "$2"
  nsDialogs::Show
FunctionEnd

Function LangPageLeave
  ${NSD_GetText} $LpCombo $0
  StrCpy $1 1033
  !insertmacro LpPick 1045 "Polski"
  !insertmacro LpPick 1033 "English"
!ifdef LP_FULL
  !insertmacro LpPick 1031 "Deutsch"
  !insertmacro LpPick 1036 "Français"
  !insertmacro LpPick 1034 "Español"
  !insertmacro LpPick 1040 "Italiano"
  !insertmacro LpPick 1046 "Português (Brasil)"
  !insertmacro LpPick 1043 "Nederlands"
  !insertmacro LpPick 1029 "Čeština"
  !insertmacro LpPick 1051 "Slovenčina"
  !insertmacro LpPick 1058 "Українська"
  !insertmacro LpPick 1049 "Русский"
  !insertmacro LpPick 1055 "Türkçe"
  !insertmacro LpPick 2052 "简体中文"
!endif
  ${If} $1 != $LANGUAGE
    Exec '"$EXEPATH" /LANG=$1'
    Quit
  ${EndIf}
FunctionEnd

; Wspólne dla programów Paker: przy odinstalowaniu usuwa skróty prowadzące do programu z pulpitu i menu Start,
; także te, które utworzył Menedżer Paker albo sam użytkownik. Skrótów do innych programów nie rusza.
; Użycie: !include "skroty.nsh" po MUI2, a w sekcji Uninstall, przed usunięciem plików: !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
!ifndef PAKER_SKROTY
!define PAKER_SKROTY
!include "LogicLib.nsh"

; 32-bitowy instalator widzi „%ProgramFiles%” jako „Program Files (x86)” – porównujemy obie postacie jako jedną.
!macro PakerSciezka R
  StrLen $8 "$PROGRAMFILES32\"
  StrCpy $9 ${R} $8
  ${If} $9 == "$PROGRAMFILES32\"
    StrCpy $9 ${R} "" $8
    StrCpy ${R} "$PROGRAMFILES64\$9"
  ${EndIf}
!macroend

; $R8 = folder, $R9 = pełna ścieżka programu
Function un.PakerSkrotyFolder
  ${If} $R8 == ""
    Return
  ${EndIf}
  FindFirst $0 $1 "$R8\*.lnk"
  ${DoWhile} $1 != ""
    StrCpy $5 ""
    System::Call 'ole32::CoCreateInstance(g "{00021401-0000-0000-C000-000000000046}", p 0, i 1, g "{000214F9-0000-0000-C000-000000000046}", *p .r2) i.r3'
    ${If} $3 = 0
      System::Call '$2->0(g "{0000010b-0000-0000-C000-000000000046}", *p .r4) i.r3'
      ${If} $3 = 0
        System::Call '$4->5(w "$R8\$1", i 0) i.r3'
        ${If} $3 = 0
          System::Call '$2->3(w .r5, i ${NSIS_MAX_STRLEN}, p 0, i 4) i.r3'
        ${EndIf}
        System::Call '$4->2()'
      ${EndIf}
      System::Call '$2->2()'
    ${EndIf}
    ${If} $5 != ""
      ExpandEnvStrings $5 $5
      !insertmacro PakerSciezka $5
      ${If} $5 == $R9
        Delete "$R8\$1"
      ${EndIf}
    ${EndIf}
    FindNext $0 $1
  ${Loop}
  FindClose $0
FunctionEnd

Function un.PakerSkroty
  System::Store S
  Pop $R9
  !insertmacro PakerSciezka $R9
  System::Call 'ole32::CoInitialize(p 0)'
  SetShellVarContext all
  StrCpy $R8 $DESKTOP
  Call un.PakerSkrotyFolder
  StrCpy $R8 $SMPROGRAMS
  Call un.PakerSkrotyFolder
  SetShellVarContext current
  StrCpy $R8 $DESKTOP
  Call un.PakerSkrotyFolder
  StrCpy $R8 $SMPROGRAMS
  Call un.PakerSkrotyFolder
  ; zalogowani użytkownicy: deinstalator mógł dostać prawa z innego konta, a pulpit bywa w OneDrive
  StrCpy $6 0
  ${Do}
    EnumRegKey $7 HKU "" $6
    ${If} $7 == ""
      ${ExitDo}
    ${EndIf}
    IntOp $6 $6 + 1
    ReadRegStr $R8 HKU "$7\Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders" "Desktop"
    Call un.PakerSkrotyFolder
    ReadRegStr $R8 HKU "$7\Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders" "Programs"
    Call un.PakerSkrotyFolder
  ${Loop}
  System::Store L
FunctionEnd

; Kontekst folderów po wywołaniu ustawia CTX (all albo current), taki jak w reszcie sekcji.
!macro PakerUsunSkroty EXEPATH CTX
  Push "${EXEPATH}"
  Call un.PakerSkroty
  SetShellVarContext ${CTX}
!macroend
!endif

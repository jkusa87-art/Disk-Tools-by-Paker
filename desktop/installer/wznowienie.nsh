; Standard aktualizacji rodziny Paker (desktop/wznowienie.js): otwarty program sam zapisuje pracę i się zamyka, a po aktualizacji wraca z tym samym.
; Gdy odmówi (trwa pobieranie, nagranie, zapis na dysk albo praca nie mieści się w kopii), nic nie jest zabijane.
!macro PakerCzyDziala NAZWA ; $3 = "0", gdy program działa
  nsExec::ExecToStack '"$SYSDIR\cmd.exe" /c tasklist /FI "IMAGENAME eq ${NAZWA}.exe" /FO CSV /NH | find /I ".exe"'
  Pop $3
  Pop $4
!macroend
!macro PakerZapiszPrace NAZWA
  SetShellVarContext all
  ${If} ${FileExists} "$APPDATA\Paker\aktualizacja\${NAZWA}.gotowy"
    System::Call 'kernel32::GetTickCount()i.r1'
    FileOpen $0 "$APPDATA\Paker\aktualizacja\${NAZWA}-$1.zamknij" w
    FileClose $0
    ${For} $2 1 44
      Sleep 500
      !insertmacro PakerCzyDziala "${NAZWA}"
      ${If} $3 != "0"
        ${ExitFor}
      ${EndIf}
      ${IfNot} ${FileExists} "$APPDATA\Paker\aktualizacja\${NAZWA}-$1.zamknij"
        Sleep 1500 ; odmowa albo program właśnie się kończy
        !insertmacro PakerCzyDziala "${NAZWA}"
        ${ExitFor}
      ${EndIf}
    ${Next}
    Delete "$APPDATA\Paker\aktualizacja\${NAZWA}-$1.zamknij"
    ${If} $3 == "0"
      IfSilent +2
      MessageBox MB_ICONSTOP "${NAZWA}: zapisz pracę i zamknij program, a potem ponów aktualizację. / Save your work and close the program, then update again."
      SetErrorLevel 5
      Quit
    ${EndIf}
  ${EndIf}
!macroend

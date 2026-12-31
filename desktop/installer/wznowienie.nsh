; Standard aktualizacji rodziny Paker (desktop/wznowienie.js): otwarty program sam zapisuje pracę i się zamyka, a po aktualizacji wraca z tym samym.
; Gdy odmówi (trwa pobieranie, nagranie, zapis na dysk albo praca nie mieści się w kopii), nic nie jest zabijane.
; Lista procesów prosto z Windows: szybciej i pewniej niż przez tasklist, który zależy od usługi WMI.
!macro PakerCzyDziala NAZWA ; $3 = "0", gdy program działa
  StrCpy $3 1
  System::Call 'kernel32::CreateToolhelp32Snapshot(i 2, i 0) p.r4'
  ${If} $4 = -1
    StrCpy $3 0 ; nie wiadomo: traktujemy jak otwarty, niczego nie zabijamy
  ${Else}
    System::Call '*(i 556, i 0, i 0, i 0, i 0, i 0, i 0, i 0, i 0, &w260 "") p.r5'
    System::Call 'kernel32::Process32FirstW(p r4, p r5) i.r6'
    ${While} $6 <> 0
      System::Call '*$5(i, i, i, i, i, i, i, i, i, &w260 .r7)'
      ${If} $7 == "${NAZWA}.exe"
        StrCpy $3 0
        ${ExitWhile}
      ${EndIf}
      System::Call 'kernel32::Process32NextW(p r4, p r5) i.r6'
    ${EndWhile}
    System::Free $5
    System::Call 'kernel32::CloseHandle(p r4)'
  ${EndIf}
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

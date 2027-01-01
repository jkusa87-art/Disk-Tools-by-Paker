; Instalator „Disk Tools by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "Disk Tools by Paker"
!define EXE "Disk Tools by Paker.exe"
!ifndef VERSION
  !define VERSION "0.2.36"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerDiskTools"

Name "${APPNAME}"
!ifdef LEGACY ; 32 bity, Windows 7 i nowsze
OutFile "DiskTools-Windows7.exe"
InstallDir "$PROGRAMFILES32\Disk Tools by Paker"
!else
OutFile "DiskTools-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Disk Tools by Paker"
!endif
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
BrandingText "${APPNAME} ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!ifdef LEGACY
  !include "WinVer.nsh"
!endif
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "wznowienie.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\DiskTools"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!ifdef LEGACY
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)$\r$\n$\r$\n$(T_WIN7)"
!else
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!endif

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 200
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunApp
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!ifdef LEGACY
  !include "win7.nsh"
!endif
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString T_WELCOME ${LANG_POLISH} "Disk Tools by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Disk Tools by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Darmowy program do sprawdzania dysków z rodziny Paker – bez konta.$\r$\n$\r$\nSMART, prędkość, bufor SLC, skan powierzchni oraz test, czy pendrive i karta mają naprawdę taką pojemność, jaką deklarują.$\r$\n$\r$\nKliknij Dalej, aby kontynuować."
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "A free drive checker from the Paker family – no account needed.$\r$\n$\r$\nSMART, speed, SLC cache, surface scan and a test whether a USB stick or card really has the capacity it claims.$\r$\n$\r$\nClick Next to continue."
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH_TEXT ${LANG_POLISH} "Disk Tools by Paker jest zainstalowany.$\r$\n$\r$\nProgram niczego nie wysyła z Twojego komputera. Przy uruchomieniu Windows zapyta o zgodę administratora – bez niej nie da się odczytać SMART."
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Disk Tools by Paker is installed.$\r$\n$\r$\nThe program sends nothing from your computer. Windows asks for administrator consent at start – it is needed to read SMART."
LangString T_RUN ${LANG_POLISH} "Uruchom Disk Tools by Paker"
LangString T_RUN ${LANG_ENGLISH} "Run Disk Tools by Paker"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_SHORTCUT ${LANG_POLISH} "Sprawdzi każdy dysk"
LangString M_SHORTCUT ${LANG_ENGLISH} "Checks every drive"
LangString T_WELCOME ${LANG_GERMAN} "Laufwerkstools by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "SMART, Geschwindigkeits- und Dateigrößentests, SLC-Cache, Oberflächentest und echter Kapazitätstest für USB-Sticks und Karten (erkennt Fälschungen).$\r$\n$\r$\nKlicken Sie auf Weiter."
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH_TEXT ${LANG_GERMAN} "Laufwerkstools by Paker wurde installiert.$\r$\n$\r$\nDas Programm sendet nichts von Ihrem Computer. Windows fragt beim Start nach der Administratorzustimmung – sie wird benötigt, um SMART zu lesen."
LangString T_RUN ${LANG_GERMAN} "Laufwerkstools by Paker starten"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString M_SHORTCUT ${LANG_GERMAN} "Prüft jedes Laufwerk"
LangString T_WELCOME ${LANG_FRENCH} "Outils disque by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "SMART, tests de vitesse et de taille de fichiers, cache SLC, analyse de surface et test de capacité réelle des clés USB et cartes (détecte les contrefaçons).$\r$\n$\r$\nCliquez sur Suivant pour continuer."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH_TEXT ${LANG_FRENCH} "Outils disque by Paker est installé.$\r$\n$\r$\nLe programme n’envoie rien depuis votre ordinateur. Windows demande l’autorisation administrateur au démarrage – elle est nécessaire pour lire SMART."
LangString T_RUN ${LANG_FRENCH} "Lancer Outils disque by Paker"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_SHORTCUT ${LANG_FRENCH} "Vérifie chaque disque"
LangString T_WELCOME ${LANG_SPANISH} "Herramientas de disco by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "SMART, pruebas de velocidad y de tamaño de archivo, caché SLC, análisis de superficie y prueba de capacidad real de memorias USB y tarjetas (detecta falsificaciones).$\r$\n$\r$\nHaz clic en Siguiente para continuar."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH_TEXT ${LANG_SPANISH} "Herramientas de disco by Paker está instalado.$\r$\n$\r$\nEl programa no envía nada desde tu equipo. Windows pide permiso de administrador al iniciar: es necesario para leer SMART."
LangString T_RUN ${LANG_SPANISH} "Ejecutar Herramientas de disco by Paker"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_SHORTCUT ${LANG_SPANISH} "Comprueba cualquier disco"
LangString T_WELCOME ${LANG_ITALIAN} "Strumenti disco by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "SMART, test di velocità e dimensione dei file, cache SLC, scansione della superficie e test della capacità reale di chiavette USB e schede (rileva i falsi).$\r$\n$\r$\nFai clic su Avanti per continuare."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Strumenti disco by Paker è installato.$\r$\n$\r$\nIl programma non invia nulla dal computer. All’avvio Windows chiede il consenso dell’amministratore: serve per leggere SMART."
LangString T_RUN ${LANG_ITALIAN} "Avvia Strumenti disco by Paker"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_SHORTCUT ${LANG_ITALIAN} "Controlla ogni disco"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Ferramentas de disco by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "SMART, testes de velocidade e de tamanho de arquivo, cache SLC, varredura de superfície e teste de capacidade real de pen drives e cartões (detecta falsificações).$\r$\n$\r$\nClique em Avançar para continuar."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Ferramentas de disco by Paker foi instalado.$\r$\n$\r$\nO programa não envia nada do seu computador. O Windows pede consentimento de administrador ao iniciar – ele é necessário para ler o SMART."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Ferramentas de disco by Paker"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "Verifica qualquer disco"
LangString T_WELCOME ${LANG_DUTCH} "Schijfhulpmiddelen by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "SMART, snelheids- en bestandsgroottetests, SLC-cache, oppervlaktescan en echte-capaciteitstest voor usb-sticks en kaarten (herkent namaak).$\r$\n$\r$\nKlik op Volgende om door te gaan."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH_TEXT ${LANG_DUTCH} "Schijfhulpmiddelen by Paker is geïnstalleerd.$\r$\n$\r$\nHet programma verzendt niets van uw computer. Windows vraagt bij het starten om beheerderstoestemming – die is nodig om SMART te lezen."
LangString T_RUN ${LANG_DUTCH} "Schijfhulpmiddelen by Paker starten"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_SHORTCUT ${LANG_DUTCH} "Controleert elke schijf"
LangString T_WELCOME ${LANG_CZECH} "Diskové nástroje by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "SMART, testy rychlosti a velikosti souborů, SLC cache, test povrchu a test skutečné kapacity flash disků a karet (odhalí padělky).$\r$\n$\r$\nPokračujte tlačítkem Další."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH_TEXT ${LANG_CZECH} "Diskové nástroje by Paker je nainstalován.$\r$\n$\r$\nProgram z vašeho počítače nic neodesílá. Windows se při spuštění zeptá na souhlas správce – je potřeba ke čtení SMART."
LangString T_RUN ${LANG_CZECH} "Spustit Diskové nástroje by Paker"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_SHORTCUT ${LANG_CZECH} "Prověří každý disk"
LangString T_WELCOME ${LANG_SLOVAK} "Diskové nástroje by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "SMART, testy rýchlosti a veľkosti súborov, SLC cache, test povrchu a test skutočnej kapacity USB kľúčov a kariet (odhalí falzifikáty).$\r$\n$\r$\nPokračujte tlačidlom Ďalej."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Diskové nástroje by Paker je nainštalovaný.$\r$\n$\r$\nProgram z vášho počítača nič neodosiela. Windows sa pri spustení opýta na súhlas správcu – je potrebný na čítanie SMART."
LangString T_RUN ${LANG_SLOVAK} "Spustiť Diskové nástroje by Paker"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_SHORTCUT ${LANG_SLOVAK} "Preverí každý disk"
LangString T_WELCOME ${LANG_UKRAINIAN} "Інструменти дисків by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "SMART, тести швидкості й розміру файлів, SLC-кеш, перевірка поверхні та справжньої ємності флешок і карт (виявляє підробки).$\r$\n$\r$\nНатисніть «Далі», щоб продовжити."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Інструменти дисків by Paker встановлено.$\r$\n$\r$\nПрограма нічого не надсилає з вашого комп’ютера. Windows під час запуску запитує згоду адміністратора – вона потрібна, щоб зчитувати SMART."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Інструменти дисків by Paker"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString M_SHORTCUT ${LANG_UKRAINIAN} "Перевірить будь-який диск"
LangString T_WELCOME ${LANG_RUSSIAN} "Инструменты дисков by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "SMART, тесты скорости и размера файлов, SLC-кэш, проверка поверхности и реальной ёмкости флешек и карт (выявляет подделки).$\r$\n$\r$\nНажмите «Далее», чтобы продолжить."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Инструменты дисков by Paker установлен.$\r$\n$\r$\nПрограмма ничего не отправляет с вашего компьютера. При запуске Windows запрашивает согласие администратора – оно нужно, чтобы считывать SMART."
LangString T_RUN ${LANG_RUSSIAN} "Запустить Инструменты дисков by Paker"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString M_SHORTCUT ${LANG_RUSSIAN} "Проверит любой диск"
LangString T_WELCOME ${LANG_TURKISH} "Disk Araçları by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "SMART, hız ve dosya boyutu testleri, SLC önbellek, yüzey taraması ve USB bellek ile kartlar için gerçek kapasite testi (sahteleri tespit eder).$\r$\n$\r$\nDevam etmek için İleri’ye tıklayın."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString T_FINISH_TEXT ${LANG_TURKISH} "Disk Araçları by Paker kuruldu.$\r$\n$\r$\nProgram bilgisayarınızdan hiçbir şey göndermez. Windows başlangıçta yönetici onayı ister – SMART verilerini okumak için gereklidir."
LangString T_RUN ${LANG_TURKISH} "Disk Araçları by Paker uygulamasını çalıştır"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_SHORTCUT ${LANG_TURKISH} "Her diski kontrol eder"
LangString T_WELCOME ${LANG_SIMPCHINESE} "磁盘工具 by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "SMART、速度和文件大小测试、SLC 缓存、表面扫描以及 U 盘和存储卡真实容量测试(识别扩容假货)。$\r$\n$\r$\n点击“下一步”继续。"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "磁盘工具 by Paker 已安装。$\r$\n$\r$\n本程序不会从您的电脑发送任何内容。Windows 启动时会请求管理员授权，读取SMART需要它。"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 磁盘工具 by Paker"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "检查每一块磁盘"

; Program wymaga administratora, a instalator już go ma – uruchamiamy bez drugiego pytania o zgodę.
Function RunApp
  Exec '"$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  !insertmacro PakerZapiszPrace "Disk Tools by Paker"
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „Disk Tools by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Disk Tools by Paker"
    StrCpy $INSTDIR "$INSTDIR\Disk Tools by Paker"
  ${EndIf}
!ifdef LEGACY
  !insertmacro PakerInnaKopia "${UNINSTKEY}"
!endif
  SetOutPath "$INSTDIR"
  ; stary interfejs usuwany, by nie zostały nieużywane pliki po aktualizacji
  Delete "$INSTDIR\Uninstall Disk Tools by Paker.exe"
  Delete "$DESKTOP\Disk Tools by Paker.lnk"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  CreateShortCut "$SMPROGRAMS\Disk Tools by Paker.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifdef LEGACY
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(M_WIN7)"
    Abort
  ${EndIf}
  ${If} ${RunningX64} ; ten sam wpis co wydanie 64-bitowe, żeby widział go Menedżer
    SetRegView 64
  ${EndIf}
!else
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
!endif
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\DiskTools"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\Disk Tools by Paker.lnk"
  ${un.GetFileName} "$INSTDIR" $0
  ${If} $0 == "Disk Tools by Paker"
    RMDir /r "$INSTDIR"
  ${Else}
    Delete "$INSTDIR\${EXE}"
    Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
    RMDir "$INSTDIR"
  ${EndIf}
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

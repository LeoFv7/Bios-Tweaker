Unicode true
Name "BIOS Tweaker"
OutFile "../release/BIOS-Tweaker-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\BIOS Tweaker"
RequestExecutionLevel user
Icon "app.ico"
UninstallIcon "app.ico"
SetCompressor zlib
!define ARP "Software\Microsoft\Windows\CurrentVersion\Uninstall\BIOS-Tweaker"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Section
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "../.cache/staging/windows/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\BIOS Tweaker.lnk" "$INSTDIR\BIOS-Tweaker.exe"
  WriteRegStr HKCU "${ARP}" "DisplayName" "BIOS Tweaker"
  WriteRegStr HKCU "${ARP}" "DisplayVersion" "${APPVERSION}"
  WriteRegStr HKCU "${ARP}" "DisplayIcon" "$INSTDIR\BIOS-Tweaker.exe"
  WriteRegStr HKCU "${ARP}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  !include "../.cache/staging/remove.nsh"
  Delete "$SMPROGRAMS\BIOS Tweaker.lnk"
  DeleteRegKey HKCU "${ARP}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd

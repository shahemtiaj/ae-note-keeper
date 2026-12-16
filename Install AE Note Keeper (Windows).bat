@echo off
REM ==========================================================================
REM AE Note Keeper - Windows installer for Adobe After Effects
REM Double-click this file. No admin rights needed.
REM ==========================================================================
setlocal
set "BUNDLE_ID=com.se.notekeeper"
set "SRC=%~dp0extension"
set "CEP_DIR=%APPDATA%\Adobe\CEP\extensions"
set "TARGET=%CEP_DIR%\%BUNDLE_ID%"

echo ========================================================
echo   AE Note Keeper - Windows Installer
echo ========================================================
echo.

if not exist "%SRC%\CSXS\manifest.xml" (
    echo Could not find the extension folder at: %SRC%
    pause
    exit /b 1
)

echo [1/2] Allowing unsigned CEP panels (PlayerDebugMode)...
for %%v in (9 10 11 12 13 14 15 16) do (
    reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
)
echo       Done for CSXS 9 - 16.

echo [2/2] Copying the extension into the CEP extensions folder...
if not exist "%CEP_DIR%" mkdir "%CEP_DIR%"
if exist "%TARGET%" rmdir /s /q "%TARGET%"
xcopy "%SRC%" "%TARGET%\" /e /i /q /y >nul
echo       Copied to: %TARGET%

echo.
echo ========================================================
echo   AE Note Keeper is installed.
echo ========================================================
echo.
echo Next steps:
echo 1. Quit and reopen Adobe After Effects.
echo 2. Window ^> Extensions ^> AE Note Keeper
echo.
echo Your notes are saved in:
echo    %%APPDATA%%\AE Note Keeper\notebooks
echo.
pause

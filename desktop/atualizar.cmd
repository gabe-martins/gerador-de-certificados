@echo off
rem Replaces the application files after the app exits. data\ and exports\ are never touched.
set "PU_TRIES=0"
:wait
tasklist /FI "PID eq %PU_PID%" /NH 2>nul | find " %PU_PID% " >nul || goto ready
set /a PU_TRIES+=1
if %PU_TRIES% geq 60 goto stillopen
ping -n 2 127.0.0.1 >nul
goto wait

:ready
rem Full paths in /XD: a bare "data" would also skip folders with that name inside resources.
robocopy "%PU_ROOT%" "%PU_WORK%\backup" /E /R:10 /W:1 /XD "%PU_ROOT%\data" "%PU_ROOT%\exports" >nul
if errorlevel 8 goto nobackup
robocopy "%PU_NEW%\resources" "%PU_ROOT%\resources" /MIR /R:10 /W:1 >nul
if errorlevel 8 goto restore
robocopy "%PU_NEW%" "%PU_ROOT%" /E /R:10 /W:1 /XD "%PU_NEW%\data" "%PU_NEW%\exports" "%PU_NEW%\resources" >nul
if errorlevel 8 goto restore
>>"%PU_LOG%" echo %DATE% %TIME% Atualizacao instalada.
goto reopen

:restore
robocopy "%PU_WORK%\backup\resources" "%PU_ROOT%\resources" /MIR /R:10 /W:1 >nul
if errorlevel 8 goto broken
robocopy "%PU_WORK%\backup" "%PU_ROOT%" /E /R:10 /W:1 /XD "%PU_WORK%\backup\resources" >nul
if errorlevel 8 goto broken
>>"%PU_LOG%" echo %DATE% %TIME% Falha ao copiar; a versao anterior foi restaurada.
goto reopen

:broken
rem Keep the temporary folder: it holds the only copy of the previous version.
>>"%PU_LOG%" echo %DATE% %TIME% Falha ao restaurar. Copia da versao anterior em "%PU_WORK%\backup".
exit /b 1

:nobackup
>>"%PU_LOG%" echo %DATE% %TIME% Falha ao copiar a versao atual; nada foi alterado.
goto reopen

:stillopen
>>"%PU_LOG%" echo %DATE% %TIME% O aplicativo nao encerrou; nada foi alterado.
exit /b 1

:reopen
start "" "%PU_ROOT%\Pagels Certificados.exe"
cd /d "%TEMP%"
(goto) 2>nul & rd /s /q "%PU_WORK%"

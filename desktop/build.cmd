@echo off
setlocal EnableExtensions
if not "%~2"=="" (
    echo Usage: build.cmd [output.exe] 1>&2
    exit /b 2
)
set "OUT=%~dp0build\Nurungji.exe"
if not "%~1"=="" set "OUT=%~f1"
if not defined CSC set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
    echo Install .NET Framework 4.8 or set CSC to a C# compiler path. 1>&2
    exit /b 1
)
for %%I in ("%OUT%") do if not exist "%%~dpI" mkdir "%%~dpI"
pushd "%~dp0" || exit /b 1
set "MANIFEST="
if exist app.manifest set "MANIFEST=/win32manifest:app.manifest"
"%CSC%" /nologo /langversion:5 /codepage:65001 /target:winexe /platform:anycpu /optimize+ ^
    /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll ^
    /resource:Art\kitten.png,NurungjiDesk.kitten.png ^
    /resource:Art\kitten.ico,NurungjiDesk.kitten.ico ^
    /win32icon:Art\kitten.ico %MANIFEST% /out:"%OUT%" *.cs
set "RESULT=%ERRORLEVEL%"
popd
if "%RESULT%"=="0" echo Built "%OUT%"
exit /b %RESULT%

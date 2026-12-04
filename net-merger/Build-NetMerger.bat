@echo off
setlocal
set CSC=C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe
if not exist "%CSC%" (
  echo Error: .NET Framework C# compiler not found at %CSC%
  exit /b 1
)
"%CSC%" /nologo /target:winexe /optimize+ /out:"%~dp0NetMerger.exe" ^
  /reference:System.dll ^
  /reference:System.Core.dll ^
  /reference:System.Drawing.dll ^
  /reference:System.Windows.Forms.dll ^
  "%~dp0NetworkEngine.cs" "%~dp0MultiWanProxy.cs" "%~dp0TurboDownloader.cs" "%~dp0ChromeBridgeServer.cs" "%~dp0MainForm.cs" "%~dp0Program.cs"
if errorlevel 1 exit /b 1
echo Built NetMerger.exe successfully!

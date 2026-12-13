Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
pythonw = baseDir & "\.venv\Scripts\pythonw.exe"
serverPy = baseDir & "\engine\server.py"

If Not fso.FileExists(pythonw) Then
  pythonw = "pythonw.exe"
End If

shell.CurrentDirectory = baseDir
shell.Run """" & pythonw & """ """ & serverPy & """", 0, False

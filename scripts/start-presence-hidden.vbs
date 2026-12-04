' Double-click or use install-windows-autostart.bat to run Rover's live desktop
' presence reporter silently in the background with no console window.
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
Set wmi = GetObject("winmgmts:\\.\root\cimv2")

repoRoot = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
agentScript = repoRoot & "\scripts\presence-agent.mjs"

' Avoid spawning duplicate instances if already running
alreadyRunning = False
Set procs = wmi.ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name = 'node.exe'")
For Each p In procs
  If Not IsNull(p.CommandLine) Then
    If InStr(1, p.CommandLine, "presence-agent.mjs", vbTextCompare) > 0 Then
      alreadyRunning = True
      Exit For
    End If
  End If
Next

If Not alreadyRunning Then
  shell.CurrentDirectory = repoRoot
  shell.Run "node """ & agentScript & """", 0, False
End If

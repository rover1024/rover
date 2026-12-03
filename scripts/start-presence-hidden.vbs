' Double-click or place a shortcut in Windows Startup (Win+R -> shell:startup)
' to run Rover's live desktop presence reporter silently in the background.
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
repoRoot = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
shell.CurrentDirectory = repoRoot
shell.Run "node scripts\presence-agent.mjs", 0, False

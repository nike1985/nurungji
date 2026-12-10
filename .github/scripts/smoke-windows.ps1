# Exercise the released GUI binary on the hosted runner's Win32 desktop.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^v[0-9]+\.[0-9]+\.[0-9]+$')][string]$Tag,
    [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$ExpectedSha256
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$name = 'nurungji-windows-' + $Tag.Substring(1) + '.zip'
$work = New-Item -ItemType Directory -Path (Join-Path $env:RUNNER_TEMP ('nurungji-' + [guid]::NewGuid()))
$zip = Join-Path $work.FullName $name
curl.exe --fail --silent --show-error --location --retry 2 "https://nurungji-midnight.sean53.chatgpt.site/$name" --output $zip
if ($LASTEXITCODE -ne 0) { throw "Download failed for $name" }
$actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash
if ($actual -ne $ExpectedSha256) { throw "ZIP SHA-256 mismatch. Received $actual" }
Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $work.FullName 'app')
$exe = Get-Item -LiteralPath (Join-Path $work.FullName 'app/Nurungji.exe') -ErrorAction Stop

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;
public static class PetWindowProbe {
    public sealed class Window {
        public IntPtr Handle;
        public string Title;
        public uint ExStyle;
    }
    private delegate bool Callback(IntPtr hwnd, IntPtr arg);
    [DllImport("user32.dll", SetLastError=true)] private static extern bool EnumWindows(Callback cb, IntPtr arg);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowText(IntPtr hwnd, StringBuilder title, int length);
    [DllImport("user32.dll", EntryPoint="GetWindowLongW")] private static extern int GetWindowLong(IntPtr hwnd, int index);
    [DllImport("user32.dll", EntryPoint="PostMessageW", SetLastError=true)] private static extern bool PostMessage(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);
    public static Window[] Visible(int processId) {
        var found = new List<Window>();
        if (!EnumWindows(delegate(IntPtr hwnd, IntPtr arg) {
            uint pid;
            GetWindowThreadProcessId(hwnd, out pid);
            if (pid == processId && IsWindowVisible(hwnd)) {
                var title = new StringBuilder(256);
                GetWindowText(hwnd, title, title.Capacity);
                found.Add(new Window { Handle = hwnd, Title = title.ToString(), ExStyle = unchecked((uint)GetWindowLong(hwnd, -20)) });
            }
            return true;
        }, IntPtr.Zero)) throw new Win32Exception(Marshal.GetLastWin32Error());
        return found.ToArray();
    }
    public static void ClosePet(int processId, IntPtr hwnd) {
        uint pid;
        GetWindowThreadProcessId(hwnd, out pid);
        if (pid != processId) throw new InvalidOperationException("Pet window no longer belongs to the first process.");
        if (!PostMessage(hwnd, 0x0010, IntPtr.Zero, IntPtr.Zero)) throw new Win32Exception(Marshal.GetLastWin32Error());
    }
}
'@

function Test-StartupValue {
    $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Software\Microsoft\Windows\CurrentVersion\Run')
    if ($null -eq $key) { return $false }
    try { return ($key.GetValueNames() -contains 'NurungjiDesk') } finally { $key.Dispose() }
}
function Get-PetWindow([Diagnostics.Process]$Process) {
    if ($Process.HasExited) { throw "Nurungji exited early with code $($Process.ExitCode)" }
    $windows = [PetWindowProbe]::Visible($Process.Id)
    if ($windows.Length -eq 0) { return }
    if ($windows.Length -ne 1 -or $windows[0].Title -notin @('누룽지', 'Nurungji', 'ヌルンジ')) {
        throw "Unexpected visible top-level window(s) owned by Nurungji: $($windows.Title -join ', ')"
    }
    # WS_EX_TOPMOST, WS_EX_TOOLWINDOW, WS_EX_NOACTIVATE.
    if (($windows[0].ExStyle -band 0x08000088) -ne 0x08000088) {
        throw ('Unexpected pet window flags: 0x{0:X8}' -f $windows[0].ExStyle)
    }
    return $windows[0]
}

$settings = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'NurungjiDesk/settings.ini'
if ((Test-Path -LiteralPath $settings) -or (Test-StartupValue)) { throw 'Expected a fresh Nurungji profile.' }
$start = [Diagnostics.ProcessStartInfo]::new()
$start.FileName = $exe.FullName
$start.WorkingDirectory = $exe.DirectoryName
$start.UseShellExecute = $false

$first = $null
$second = $null
try {
    $first = [Diagnostics.Process]::Start($start)
    $deadline = [Diagnostics.Stopwatch]::StartNew()
    do {
        Start-Sleep -Milliseconds 100
        $pet = Get-PetWindow $first
    } until ($null -ne $pet -or $deadline.Elapsed.TotalSeconds -ge 20)
    if ($null -eq $pet) { throw 'No visible pet window appeared within 20 seconds.' }

    $second = [Diagnostics.Process]::Start($start)
    if (-not $second.WaitForExit(5000) -or $second.ExitCode -ne 0) {
        throw 'The second copy did not return successfully within five seconds.'
    }
    # Watch the first copy after initialization and after the duplicate launch.
    for ($i = 0; $i -lt 10; $i++) {
        Start-Sleep -Milliseconds 200
        $current = Get-PetWindow $first
        if ($null -eq $current -or $current.Handle -ne $pet.Handle) { throw 'Original pet window disappeared.' }
    }
    if (Test-StartupValue) { throw 'First launch added a login startup entry.' }
    [PetWindowProbe]::ClosePet($first.Id, $pet.Handle)
    if (-not $first.WaitForExit(5000) -or $first.ExitCode -ne 0) { throw 'WM_CLOSE did not exit cleanly.' }
    if (Test-StartupValue) { throw 'A login startup entry remained after exit.' }
    $summary = @"
### Windows Server 2022 package smoke

- Verified $name at SHA-256 $actual. EXE file version $($exe.VersionInfo.FileVersion).
- Observed a single visible pet window with extended style $('0x{0:X8}' -f $pet.ExStyle).
- The second launch exited, the first retained its window, and WM_CLOSE exited it normally.
- The current user's NurungjiDesk Run value was absent before launch, during startup, and after exit.

This tests direct process startup on the hosted runner, including a two-second post-launch window sample. Interactive tray actions, Explorer or SmartScreen prompts, Windows 10/11 rendering, and long-running reminders require separate desktop testing.
"@
    Write-Output $summary
    Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY -Value $summary
} finally {
    foreach ($app in @($second, $first)) {
        if ($null -eq $app) { continue }
        if (-not $app.HasExited) { $app.Kill(); [void]$app.WaitForExit(5000) }
        $app.Dispose()
    }
}

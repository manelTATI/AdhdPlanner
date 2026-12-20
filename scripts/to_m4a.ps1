# Turns every .wav in a folder into a small .m4a (96 kbps), with the converter built into Windows.
# Usage: powershell -File scripts/to_m4a.ps1 <folder with wav files> <output folder>
param([string]$From, [string]$To)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods()
$asOp = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asAct = $ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1
function Wait-Op($op, $type) { $t = $asOp.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$folder = Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Resolve-Path $To).Path)) ([Windows.Storage.StorageFolder])
$jobs = Get-ChildItem $From -Filter *.wav | ForEach-Object {
  $in = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($_.FullName)) ([Windows.Storage.StorageFile])
  $out = Wait-Op ($folder.CreateFileAsync($_.BaseName + '.m4a', [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $profile = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a([Windows.Media.MediaProperties.AudioEncodingQuality]::Low)
  $profile.Audio.Bitrate = 96000
  $tc = New-Object Windows.Media.Transcoding.MediaTranscoder
  $prep = Wait-Op ($tc.PrepareFileTranscodeAsync($in, $out, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prep.CanTranscode) { throw "Cannot convert $($_.Name): $($prep.FailureReason)" }
  $asAct.MakeGenericMethod([double]).Invoke($null, @($prep.TranscodeAsync()))
}
[System.Threading.Tasks.Task]::WaitAll([System.Threading.Tasks.Task[]]$jobs)
Get-ChildItem $To -Filter *.m4a | ForEach-Object { '{0} {1:N2} MB' -f $_.Name, ($_.Length / 1MB) }

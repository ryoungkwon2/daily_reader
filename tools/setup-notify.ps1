# 매일 오전 8시에 알림을 보내는 Windows 작업 스케줄러 등록 (notify.config.json 의 topic 을 채운 뒤 실행)
$root = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "tools\notify.mjs" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At 8:00AM
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries
Register-ScheduledTask -TaskName "DailyReader-Notify" -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Write-Host "등록 완료: 매일 08:00 에 알림을 보냅니다. (PC가 켜져 있거나, 꺼져 있었다면 켠 직후 실행)"

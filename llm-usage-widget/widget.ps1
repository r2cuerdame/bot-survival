param(
  [string]$Snapshot = '',
  [string]$UsageFile = '',
  [string]$Tab = '',
  [switch]$ForceReading,
  [string]$ReaderScript = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$stateDir = Join-Path $here 'state'
$usagePath = if ($UsageFile) { $UsageFile } else { Join-Path $stateDir 'usage.json' }
$settingsPath = Join-Path $stateDir 'settings.json'
$logPath = Join-Path $stateDir 'widget.log'
$resolvedReader = if ($ReaderScript) { $ReaderScript } else { Join-Path $here 'read-all.mjs' }
if (-not (Test-Path $stateDir)) { New-Item -ItemType Directory -Path $stateDir | Out-Null }

function Write-Log([string]$msg) {
  try { Add-Content -Path $logPath -Value ((Get-Date).ToString('MM-dd HH:mm:ss') + ' ' + $msg) -Encoding UTF8 } catch {}
}

$createdNew = $false
$mutexName = if ($Snapshot) { 'Local\LlmUsageWidget-snap-' + [Guid]::NewGuid().ToString('N') } else { 'Local\LlmUsageWidget' }
$mutex = New-Object System.Threading.Mutex($true, $mutexName, [ref]$createdNew)
if (-not $createdNew) { exit }

$node = $null
$cmd = Get-Command node.exe -ErrorAction SilentlyContinue
if ($cmd) { $node = $cmd.Source }
elseif (Test-Path 'C:\Program Files\nodejs\node.exe') { $node = 'C:\Program Files\nodejs\node.exe' }

$REFRESH_SEC = 120
$REDRAW_SEC = 30
$WIDTH = 524

$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="LLM 사용량" Width="524" SizeToContent="Height"
        WindowStyle="None" AllowsTransparency="True" Background="Transparent"
        ResizeMode="NoResize" Topmost="True" ShowInTaskbar="True"
        WindowStartupLocation="Manual"
        FontFamily="Segoe UI, Malgun Gothic" FontSize="12"
        UseLayoutRounding="True" SnapsToDevicePixels="True"
        TextOptions.TextFormattingMode="Display">
  <Window.Resources>
    <Style x:Key="FlatBtn" TargetType="Button">
      <Setter Property="Foreground" Value="#9AA3B2"/>
      <Setter Property="Background" Value="Transparent"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Focusable" Value="False"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="Bd" Background="{TemplateBinding Background}" CornerRadius="6" Padding="{TemplateBinding Padding}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="Bd" Property="Background" Value="#26FFFFFF"/>
                <Setter Property="Foreground" Value="#FFFFFF"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="CloseBtn" TargetType="Button" BasedOn="{StaticResource FlatBtn}">
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="Bd" Background="{TemplateBinding Background}" CornerRadius="6" Padding="{TemplateBinding Padding}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="Bd" Property="Background" Value="#E5484D"/>
                <Setter Property="Foreground" Value="#FFFFFF"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="TabBtn" TargetType="Button">
      <Setter Property="Foreground" Value="#8E98A8"/>
      <Setter Property="Background" Value="Transparent"/>
      <Setter Property="BorderBrush" Value="Transparent"/>
      <Setter Property="BorderThickness" Value="1"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Focusable" Value="False"/>
      <Setter Property="Padding" Value="12,0,12,0"/>
      <Setter Property="Height" Value="24"/>
      <Setter Property="FontSize" Value="11.5"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="Bd" Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}"
                    BorderThickness="{TemplateBinding BorderThickness}" CornerRadius="5" Padding="{TemplateBinding Padding}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter Property="Foreground" Value="#F2F4F7"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
    <Style x:Key="AccentRefreshBtn" TargetType="Button">
      <Setter Property="Foreground" Value="#FFFFFF"/>
      <Setter Property="Background" Value="#1F6FEB"/>
      <Setter Property="BorderBrush" Value="#58A6FF"/>
      <Setter Property="BorderThickness" Value="1"/>
      <Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Focusable" Value="False"/>
      <Setter Property="FontWeight" Value="SemiBold"/>
      <Setter Property="FontSize" Value="11.5"/>
      <Setter Property="Padding" Value="11,0,11,0"/>
      <Setter Property="Height" Value="26"/>
      <Setter Property="Template">
        <Setter.Value>
          <ControlTemplate TargetType="Button">
            <Border x:Name="Bd" Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}"
                    BorderThickness="{TemplateBinding BorderThickness}" CornerRadius="6" Padding="{TemplateBinding Padding}">
              <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
            </Border>
            <ControlTemplate.Triggers>
              <Trigger Property="IsMouseOver" Value="True">
                <Setter TargetName="Bd" Property="Background" Value="#388BFD"/>
                <Setter TargetName="Bd" Property="BorderBrush" Value="#79C0FF"/>
              </Trigger>
              <Trigger Property="IsPressed" Value="True">
                <Setter TargetName="Bd" Property="Background" Value="#1A5CC8"/>
              </Trigger>
              <Trigger Property="IsEnabled" Value="False">
                <Setter TargetName="Bd" Property="Background" Value="#252B36"/>
                <Setter TargetName="Bd" Property="BorderBrush" Value="#26FFFFFF"/>
                <Setter Property="Foreground" Value="#8A93A3"/>
                <Setter Property="Cursor" Value="Arrow"/>
              </Trigger>
            </ControlTemplate.Triggers>
          </ControlTemplate>
        </Setter.Value>
      </Setter>
    </Style>
  </Window.Resources>
  <Grid x:Name="Root">
    <Border CornerRadius="10" Background="#F5171A20" BorderBrush="#30FFFFFF" BorderThickness="1" Margin="10">
      <Border.Effect>
        <DropShadowEffect BlurRadius="16" ShadowDepth="3" Opacity="0.5"/>
      </Border.Effect>
      <DockPanel>
        <Grid x:Name="TitleBar" DockPanel.Dock="Top" Height="36" Background="Transparent">
          <TextBlock Text="LLM 사용량" Foreground="#F2F4F7" FontWeight="SemiBold" FontSize="13.5"
                     VerticalAlignment="Center" Margin="14,0,0,0"/>
          <StackPanel Orientation="Horizontal" HorizontalAlignment="Right" VerticalAlignment="Center" Margin="0,0,6,0">
            <Button x:Name="PinBtn" Style="{StaticResource FlatBtn}" Width="28" Height="26" Margin="0,0,2,0"
                    FontFamily="Segoe UI Emoji" FontSize="13" Content="📌"/>
            <Button x:Name="CloseBtn" Style="{StaticResource CloseBtn}" Width="28" Height="26"
                    FontSize="17" Content="×" ToolTip="닫기"/>
          </StackPanel>
        </Grid>
        <Grid DockPanel.Dock="Top" Margin="14,0,14,6" Height="28">
          <Border HorizontalAlignment="Left" Background="#202530" BorderBrush="#26FFFFFF" BorderThickness="1"
                  CornerRadius="7" Padding="2" VerticalAlignment="Center">
            <StackPanel Orientation="Horizontal">
              <Button x:Name="TabPaceBtn" Style="{StaticResource TabBtn}" Content="페이스" ToolTip="남은 한도 막대와 남은 시간 기준선(세로선) 비교 보기"/>
              <Button x:Name="TabUsageBtn" Style="{StaticResource TabBtn}" Content="사용량" Margin="2,0,0,0" ToolTip="전체 한도에서 사용한 비율 보기"/>
            </StackPanel>
          </Border>
          <Button x:Name="RefreshBtn" Style="{StaticResource AccentRefreshBtn}" HorizontalAlignment="Right"
                  VerticalAlignment="Center" Content="↻ 새로고침" ToolTip="지금 다시 읽기 (F5)"/>
        </Grid>
        <Border DockPanel.Dock="Bottom" BorderBrush="#1FFFFFFF" BorderThickness="0,1,0,0" Margin="10,4,10,0">
          <Grid Height="28">
            <TextBlock x:Name="Footer" Foreground="#8A93A3" FontSize="11.5" VerticalAlignment="Center" Margin="4,0,0,0"/>
            <TextBlock Text="2분 자동 · F5" Foreground="#5C6370" FontSize="10.5" HorizontalAlignment="Right"
                       VerticalAlignment="Center" Margin="0,0,4,0"/>
          </Grid>
        </Border>
        <StackPanel x:Name="Body" Margin="14,0,14,8"/>
      </DockPanel>
    </Border>
  </Grid>
</Window>
'@

$win = [Windows.Markup.XamlReader]::Parse($xaml)
$Body = $win.FindName('Body')
$Footer = $win.FindName('Footer')
$PinBtn = $win.FindName('PinBtn')
$CloseBtn = $win.FindName('CloseBtn')
$RefreshBtn = $win.FindName('RefreshBtn')
$TabUsageBtn = $win.FindName('TabUsageBtn')
$TabPaceBtn = $win.FindName('TabPaceBtn')
$TitleBar = $win.FindName('TitleBar')

$bc = New-Object System.Windows.Media.BrushConverter
function Get-Brush([string]$hex) { $b = $bc.ConvertFromString($hex); $b.Freeze(); return $b }
$C = @{
  Name      = Get-Brush '#E6E9EF'
  Label     = Get-Brush '#9AA3B2'
  Sub       = Get-Brush '#8A93A3'
  Track     = Get-Brush '#2A2F38'
  TickMark  = Get-Brush '#F2FFFFFF'
  TickHalo  = Get-Brush '#B80E1116'
  Good        = Get-Brush '#3DD68C'
  Mid         = Get-Brush '#F5B942'
  Low         = Get-Brush '#FF7A59'
  Block       = Get-Brush '#FF4D5E'
  BlockBg     = Get-Brush '#3A1E24'
  UsageGreen  = Get-Brush '#3DD68C'
  UsageOrange = Get-Brush '#FF8C38'
  UsageRed    = Get-Brush '#FF4D5E'
  Off       = Get-Brush '#5C6370'
  Warn      = Get-Brush '#F5B942'
  Pin       = Get-Brush '#FFC857'
  Reading   = Get-Brush '#79C0FF'
  Fresh     = Get-Brush '#9AA3B2'
  TabBg     = Get-Brush '#313A4B'
  TabBorder = Get-Brush '#4579C0FF'
  TabFg     = Get-Brush '#F2F4F7'
  TabIdleFg = Get-Brush '#8E98A8'
  Clear     = Get-Brush '#00000000'
}

function ConvertTo-LocalTime($v) {
  if ($null -eq $v -or $v -eq '') { return $null }
  if ($v -is [DateTime]) { return $v.ToLocalTime() }
  try { return [DateTime]::Parse([string]$v, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind).ToLocalTime() } catch { return $null }
}

function Format-Left([TimeSpan]$t) {
  if ($t.TotalSeconds -le 0) { return '지남' }
  $d = [int][math]::Floor($t.TotalDays)
  if ($d -ge 1) { return ('{0}일 {1}시간' -f $d, $t.Hours) }
  if ($t.Hours -ge 1) { return ('{0}시간 {1}분' -f $t.Hours, $t.Minutes) }
  return ('{0}분' -f [math]::Max(1, [int][math]::Ceiling($t.TotalMinutes)))
}

function Format-At([DateTime]$at) {
  $today = (Get-Date).Date
  if ($at.Date -eq $today) { return $at.ToString('HH:mm') }
  if ($at.Date -eq $today.AddDays(1)) { return '내일 ' + $at.ToString('HH:mm') }
  $dow = '일월화수목금토'.Substring([int]$at.DayOfWeek, 1)
  return ('{0}/{1}({2}) {3}' -f $at.Month, $at.Day, $dow, $at.ToString('HH:mm'))
}

function New-Text([string]$text, $brush, [double]$size = 12, [string]$weight = 'Normal') {
  $t = New-Object System.Windows.Controls.TextBlock
  $t.Text = $text
  $t.Foreground = $brush
  $t.FontSize = $size
  $t.FontWeight = [System.Windows.FontWeights]::$weight
  $t.VerticalAlignment = 'Center'
  $t.TextTrimming = 'CharacterEllipsis'
  return $t
}

function New-Col([double]$w, [string]$unit = 'Pixel') {
  $cd = New-Object System.Windows.Controls.ColumnDefinition
  $cd.Width = New-Object System.Windows.GridLength($w, [System.Windows.GridUnitType]::$unit)
  return $cd
}

function New-UsageRow($w, [bool]$stale) {
  $g = New-Object System.Windows.Controls.Grid
  $g.Height = 21
  $g.Margin = '0,2,0,0'
  foreach ($colDef in @((New-Col 46), (New-Col 1 'Star'), (New-Col 166), (New-Col 170))) { $g.ColumnDefinitions.Add($colDef) }

  $label = if ($w.label) { [string]$w.label } elseif ($w.kind -eq '5h') { '5시간' } else { '주간' }
  $g.Children.Add((New-Text $label $C.Label 11.5)) | Out-Null

  $state = [string]$w.state
  $pct = if ($null -ne $w.remainingPct) { [double]$w.remainingPct } else { $null }
  $at = ConvertTo-LocalTime $w.resetsAt
  $now = Get-Date
  $passed = $at -and ($at -le $now)
  if ($passed -and $state -ne 'disabled') { $state = 'reset' }

  $track = New-Object System.Windows.Controls.Border
  $track.Height = 7
  $track.CornerRadius = 3.5
  $track.Background = $C.Track
  $track.Margin = '0,0,10,0'
  $track.VerticalAlignment = 'Center'
  [System.Windows.Controls.Grid]::SetColumn($track, 1)
  $fillGrid = New-Object System.Windows.Controls.Grid
  if ($state -eq 'ok' -and $null -ne $pct -and $pct -le 0) { $state = 'blocked' }
  $remInt = if (($state -eq 'ok' -or $state -eq 'blocked') -and $null -ne $pct) {
    [int][math]::Min(100, [math]::Max(0, [math]::Round($pct)))
  } else { $null }
  if ($state -eq 'ok' -and $null -ne $pct -and $pct -gt 0 -and $remInt -eq 0) { $remInt = 1 }
  $usedInt = if ($null -ne $remInt) { 100 - $remInt } else { $null }
  $fillPct = if ($null -ne $usedInt) { [double]$usedInt } else { 0.0 }
  $visPct = if ($state -eq 'blocked') {
    if ($null -eq $usedInt) { 100.0 } else { [math]::Max(8.0, $fillPct) }
  } elseif ($fillPct -gt 0) {
    [math]::Max(8.0, $fillPct)
  } else {
    0.0
  }
  $fillGrid.ColumnDefinitions.Add((New-Col $visPct 'Star'))
  $fillGrid.ColumnDefinitions.Add((New-Col (100.0 - $visPct) 'Star'))
  $barBrush = if ($state -eq 'blocked' -or $fillPct -ge 80) { $C.UsageRed }
    elseif ($fillPct -ge 50) { $C.UsageOrange }
    else { $C.UsageGreen }
  if ($visPct -gt 0) {
    $fill = New-Object System.Windows.Controls.Border
    $fill.CornerRadius = 3.5
    $fill.Background = $barBrush
    $fill.MinWidth = 4
    $fillGrid.Children.Add($fill) | Out-Null
  }
  if ($state -eq 'blocked') { $track.Background = $C.BlockBg }
  $track.Child = $fillGrid
  $g.Children.Add($track) | Out-Null

  switch ($state) {
    'blocked' {
      $pctLabel = if ($null -eq $usedInt) { '막힘' } else { '사용 {0}% / 남음 {1}% · 막힘' -f $usedInt, $remInt }
      $p = New-Text $pctLabel $C.UsageRed 11.5 'Bold'
    }
    'disabled' { $p = New-Text '꺼짐' $C.Off 12 }
    'reset'    { $p = New-Text '—' $C.Off 12 }
    default {
      if ($null -eq $usedInt) { $p = New-Text '—' $C.Off 12 }
      else { $p = New-Text ('사용 {0}% / 남음 {1}%' -f $usedInt, $remInt) $barBrush 11.5 'SemiBold' }
    }
  }
  $p.HorizontalAlignment = 'Right'
  $p.Margin = '0,0,10,0'
  [System.Windows.Controls.Grid]::SetColumn($p, 2)
  $g.Children.Add($p) | Out-Null

  $resetText = ''
  $resetBrush = $C.Sub
  if ($state -eq 'disabled') { $resetText = '' }
  elseif ($passed) { $resetText = '초기화됨 · 새 기록 대기'; $resetBrush = $C.Sub }
  elseif ($at) {
    $resetText = (Format-Left ($at - $now)) + ' · ' + (Format-At $at)
    if ($state -eq 'blocked') { $resetBrush = $C.Name }
  }
  $r = New-Text $resetText $resetBrush 11.5
  $r.ToolTip = if ($at) { '초기화 ' + $at.ToString('yyyy-MM-dd (ddd) HH:mm') } else { $null }
  [System.Windows.Controls.Grid]::SetColumn($r, 3)
  $g.Children.Add($r) | Out-Null

  if ($stale) { $g.Opacity = 0.45 }
  return $g
}

function New-PaceRow($w, [bool]$stale) {
  $g = New-Object System.Windows.Controls.Grid
  $g.Height = 21
  $g.Margin = '0,2,0,0'
  foreach ($colDef in @((New-Col 46), (New-Col 1 'Star'), (New-Col 58), (New-Col 218))) { $g.ColumnDefinitions.Add($colDef) }

  $label = if ($w.label) { [string]$w.label } elseif ($w.kind -eq '5h') { '5시간' } else { '주간' }
  $g.Children.Add((New-Text $label $C.Label 11.5)) | Out-Null

  $state = [string]$w.state
  $pct = if ($null -ne $w.remainingPct) { [double]$w.remainingPct } else { $null }
  $at = ConvertTo-LocalTime $w.resetsAt
  $now = Get-Date
  $passed = $at -and ($at -le $now)
  if ($passed -and $state -ne 'disabled') { $state = 'reset' }
  if ($state -eq 'ok' -and $null -ne $pct -and $pct -le 0) { $state = 'blocked' }

  $totalSec = if ($w.kind -eq '5h') { 5.0 * 3600.0 } else { 7.0 * 86400.0 }
  $remPct = if ($state -eq 'ok' -and $null -ne $pct) { [math]::Max(0.0, [math]::Min(100.0, $pct)) } else { $null }
  $tickPct = $null
  if ($at -and ($at -gt $now) -and ($state -eq 'ok' -or $state -eq 'blocked')) {
    $leftRatio = [math]::Max(0.0, [math]::Min(1.0, (($at - $now).TotalSeconds / $totalSec)))
    $tickPct = $leftRatio * 100.0
  }

  $pace = $null
  $holdEarly = $false
  $depleteSpan = $null
  $depleteAt = $null

  if ($state -eq 'ok' -and $null -ne $remPct -and $at) {
    $leftSec = ($at - $now).TotalSeconds
    $elapsedSec = $totalSec - $leftSec
    $usedPct = [math]::Max(0.0, 100.0 - $remPct)
    if ($usedPct -le 0.0001) {
      $pace = 0.0
    } else {
      $elapsedRatio = $elapsedSec / $totalSec
      if ($elapsedSec -le 0 -or $elapsedRatio -lt 0.01) {
        $holdEarly = $true
      } else {
        $clampedRatio = [math]::Min(1.0, $elapsedRatio)
        $pace = ($usedPct / 100.0) / $clampedRatio
        if ($pace -gt 1.0001 -and $elapsedSec -gt 0) {
          $depleteSec = $elapsedSec * ($remPct / $usedPct)
          if ($depleteSec -gt 0 -and $depleteSec -lt $leftSec) {
            $depleteSpan = [TimeSpan]::FromSeconds($depleteSec)
            $depleteAt = $now.AddSeconds($depleteSec)
          }
        }
      }
    }
  }

  $barHost = New-Object System.Windows.Controls.Grid
  $barHost.Height = 11
  $barHost.Margin = '0,0,10,0'
  $barHost.VerticalAlignment = 'Center'
  [System.Windows.Controls.Grid]::SetColumn($barHost, 1)

  $track = New-Object System.Windows.Controls.Border
  $track.Height = 7
  $track.CornerRadius = 3.5
  $track.Background = if ($state -eq 'blocked') { $C.BlockBg } else { $C.Track }
  $track.VerticalAlignment = 'Center'

  $barBrush = $C.Good
  if ($null -ne $pace) {
    if ($pace -gt 1.50) { $barBrush = $C.Block }
    elseif ($pace -gt 1.0001) { $barBrush = $C.Low }
    elseif ($pace -gt 0.85) { $barBrush = $C.Mid }
  } elseif ($holdEarly -and $null -ne $tickPct) {
    if (($remPct + 0.01) -lt $tickPct) { $barBrush = $C.Mid }
  }

  if ($null -ne $remPct) {
    $fillGrid = New-Object System.Windows.Controls.Grid
    $fillGrid.ColumnDefinitions.Add((New-Col $remPct 'Star'))
    $fillGrid.ColumnDefinitions.Add((New-Col (100.0 - $remPct) 'Star'))
    if ($remPct -gt 0) {
      $fill = New-Object System.Windows.Controls.Border
      $fill.CornerRadius = 3.5
      $fill.Background = $barBrush
      $fill.MinWidth = 3
      $fillGrid.Children.Add($fill) | Out-Null
    }
    $track.Child = $fillGrid
  }
  $barHost.Children.Add($track) | Out-Null

  if ($null -ne $tickPct) {
    $tickGrid = New-Object System.Windows.Controls.Grid
    $tickGrid.ColumnDefinitions.Add((New-Col $tickPct 'Star'))
    $tickGrid.ColumnDefinitions.Add((New-Col (100.0 - $tickPct) 'Star'))
    $tickLine = New-Object System.Windows.Controls.Border
    $tickLine.Width = 4
    $tickLine.Height = 11
    $tickLine.Background = $C.TickMark
    $tickLine.BorderBrush = $C.TickHalo
    $tickLine.BorderThickness = '1,0,1,0'
    if ($tickPct -ge 50.0) {
      $tickLine.HorizontalAlignment = 'Right'
      $tickLine.Margin = '0,0,-2,0'
      [System.Windows.Controls.Grid]::SetColumn($tickLine, 0)
    } else {
      $tickLine.HorizontalAlignment = 'Left'
      $tickLine.Margin = '-2,0,0,0'
      [System.Windows.Controls.Grid]::SetColumn($tickLine, 1)
    }
    $tickGrid.Children.Add($tickLine) | Out-Null
    $barHost.Children.Add($tickGrid) | Out-Null
  }

  if ($null -ne $remPct -and $null -ne $tickPct) {
    $barHost.ToolTip = ('남은량 {0:0}% · 남은 시간 기준선 {1:0}% (막대 끝이 선 오른쪽이면 여유, 왼쪽이면 과속)' -f $remPct, $tickPct)
  } elseif ($state -eq 'blocked' -and $null -ne $tickPct) {
    $barHost.ToolTip = ('막힘 · 남은 시간 기준선 {0:0}%' -f $tickPct)
  } elseif ($null -ne $remPct) {
    $barHost.ToolTip = ('남은량 {0:0}%' -f $remPct)
  } elseif ($null -ne $tickPct) {
    $barHost.ToolTip = ('남은 시간 기준선 {0:0}%' -f $tickPct)
  }
  $g.Children.Add($barHost) | Out-Null

  if ($state -eq 'blocked') {
    $p = New-Text '막힘' $C.Block 12.5 'Bold'
  } elseif ($state -eq 'disabled') {
    $p = New-Text '꺼짐' $C.Off 12
  } elseif ($state -eq 'reset') {
    $p = New-Text '—' $C.Off 12
  } elseif ($holdEarly) {
    $p = New-Text '집계 중' $C.Sub 11.5
  } elseif ($null -eq $pace) {
    $p = New-Text '—' $C.Off 12
  } else {
    $shownPace = if ($pace -ge 99.95) { '99.9×' } else { ('{0:0.00}×' -f $pace) }
    $p = New-Text $shownPace $barBrush 12.5 'SemiBold'
  }
  $p.HorizontalAlignment = 'Right'
  $p.Margin = '0,0,10,0'
  [System.Windows.Controls.Grid]::SetColumn($p, 2)
  $g.Children.Add($p) | Out-Null

  $infoText = ''
  $infoBrush = $C.Sub
  $infoTip = $null
  if ($state -eq 'disabled') {
    $infoText = ''
  } elseif ($passed) {
    $infoText = '초기화됨 · 새 기록 대기'
  } elseif ($state -eq 'blocked') {
    if ($at) {
      $infoText = (Format-Left ($at - $now)) + ' · ' + (Format-At $at)
      $infoBrush = $C.Name
      $infoTip = '초기화 ' + $at.ToString('yyyy-MM-dd (ddd) HH:mm')
    }
  } elseif ($holdEarly) {
    $infoText = '초기화 직후 · 보류'
  } elseif ($null -ne $depleteSpan -and $null -ne $depleteAt) {
    $infoText = '소진 예상 ' + (Format-Left $depleteSpan) + ' · ' + (Format-At $depleteAt)
    $infoBrush = if ($pace -gt 1.50) { $C.Block } else { $C.Low }
    $infoTip = '현재 속도 유지 시 ' + $depleteAt.ToString('yyyy-MM-dd (ddd) HH:mm') + ' 소진 예상 (초기화 ' + $at.ToString('MM/dd HH:mm') + ')'
  } elseif ($at) {
    $infoText = (Format-Left ($at - $now)) + ' · ' + (Format-At $at)
    $infoTip = if ($null -ne $pace) { '초기화 전 소진 예상 없음 · 초기화 ' + $at.ToString('yyyy-MM-dd (ddd) HH:mm') } else { '초기화 ' + $at.ToString('yyyy-MM-dd (ddd) HH:mm') }
  }
  $r = New-Text $infoText $infoBrush 11.5
  $r.ToolTip = $infoTip
  [System.Windows.Controls.Grid]::SetColumn($r, 3)
  $g.Children.Add($r) | Out-Null

  if ($stale) { $g.Opacity = 0.45 }
  return $g
}

$script:data = $null
$script:proc = $null
$script:readStartedAt = $null
$script:readError = $null
$script:lastRefreshedAt = $null
$script:activeTab = 'pace'

function Set-TabLook {
  if ($script:activeTab -eq 'pace') {
    $TabPaceBtn.Background = $C.TabBg
    $TabPaceBtn.BorderBrush = $C.TabBorder
    $TabPaceBtn.Foreground = $C.TabFg
    $TabPaceBtn.FontWeight = [System.Windows.FontWeights]::SemiBold
    $TabUsageBtn.Background = $C.Clear
    $TabUsageBtn.BorderBrush = $C.Clear
    $TabUsageBtn.Foreground = $C.TabIdleFg
    $TabUsageBtn.FontWeight = [System.Windows.FontWeights]::Normal
  } else {
    $TabUsageBtn.Background = $C.TabBg
    $TabUsageBtn.BorderBrush = $C.TabBorder
    $TabUsageBtn.Foreground = $C.TabFg
    $TabUsageBtn.FontWeight = [System.Windows.FontWeights]::SemiBold
    $TabPaceBtn.Background = $C.Clear
    $TabPaceBtn.BorderBrush = $C.Clear
    $TabPaceBtn.Foreground = $C.TabIdleFg
    $TabPaceBtn.FontWeight = [System.Windows.FontWeights]::Normal
  }
}

function Set-RefreshControls {
  $reading = ($null -ne $script:proc) -or [bool]$ForceReading
  if ($reading) {
    $RefreshBtn.IsEnabled = $false
    $RefreshBtn.Content = '읽는 중…'
  } else {
    $RefreshBtn.IsEnabled = $true
    $RefreshBtn.Content = '↻ 새로고침'
  }
}

function Show-Usage {
  $Body.Children.Clear()
  if (-not $script:data) {
    $t = New-Text '처음 읽는 중…' $C.Sub 12
    $t.Margin = '0,10,0,10'
    $Body.Children.Add($t) | Out-Null
    return
  }
  $first = $true
  foreach ($a in @($script:data.accounts)) {
    $hdr = New-Object System.Windows.Controls.Grid
    $hdr.Margin = if ($first) { '0,4,0,1' } else { '0,11,0,1' }
    $first = $false
    $hdr.Children.Add((New-Text ([string]$a.name) $C.Name 12.5 'SemiBold')) | Out-Null

    $wins = @($a.windows)
    $stale = $false
    $note = ''
    $noteBrush = $C.Warn
    if ($a.pending) { $note = '준비 중'; $noteBrush = $C.Off }
    elseif (-not $a.error -and $a.observedAt) {
      $ob = ConvertTo-LocalTime $a.observedAt
      if ($ob) {
        $age = (Get-Date) - $ob
        $noteBrush = $C.Sub
        if ($age.TotalDays -ge 1) { $note = ('{0}일 전 기록' -f [int][math]::Floor($age.TotalDays)) }
        elseif ($age.TotalHours -ge 1) { $note = ('{0}시간 전 기록' -f [int][math]::Floor($age.TotalHours)) }
        elseif ($age.TotalMinutes -ge 20) { $note = ('{0}분 전 기록' -f [int][math]::Floor($age.TotalMinutes)) }
      }
    }
    elseif ($a.error) {
      if ($a.stale -and @($a.stale.windows).Count -gt 0) {
        $wins = @($a.stale.windows)
        $stale = $true
        $st = ConvertTo-LocalTime $a.stale.readAt
        $note = (Get-SafeError $a.error) + $(if ($st) { ' · ' + $st.ToString('HH:mm') + ' 값' } else { '' })
      } else { $note = Get-SafeError $a.error; $noteBrush = $C.Low }
    }
    if ($note) {
      $n = New-Text $note $noteBrush 11
      $n.HorizontalAlignment = 'Right'
      $n.MaxWidth = 260
      $n.ToolTip = $note
      $hdr.Children.Add($n) | Out-Null
    }
    $Body.Children.Add($hdr) | Out-Null
    foreach ($w in $wins) {
      if ($script:activeTab -eq 'pace') {
        $Body.Children.Add((New-PaceRow $w $stale)) | Out-Null
      } else {
        $Body.Children.Add((New-UsageRow $w $stale)) | Out-Null
      }
    }
  }
}

function Update-Footer {
  Set-RefreshControls
  $reading = ($null -ne $script:proc) -or [bool]$ForceReading
  if ($reading) {
    $base = ''
    if ($script:lastRefreshedAt) {
      $base = '방금 갱신 · ' + $script:lastRefreshedAt.ToString('HH:mm:ss')
    } elseif ($script:data -and $script:data.readAt) {
      $t = ConvertTo-LocalTime $script:data.readAt
      if ($t) { $base = $t.ToString('HH:mm') + ' 읽음' }
    }
    $Footer.Text = if ($base) { $base + ' · 읽는 중…' } else { '읽는 중…' }
    $Footer.Foreground = $C.Reading
    return
  }
  if ($script:readError) {
    $prev = ''
    if ($script:data -and $script:data.readAt) {
      $t = ConvertTo-LocalTime $script:data.readAt
      if ($t) { $prev = $t.ToString('HH:mm') + ' 읽음' }
    }
    $Footer.Text = if ($prev) { '갱신 실패 (' + $script:readError + ') · ' + $prev } else { '갱신 실패 · ' + $script:readError }
    $Footer.Foreground = $C.Low
    return
  }
  if ($script:lastRefreshedAt) {
    $Footer.Text = '방금 갱신 · ' + $script:lastRefreshedAt.ToString('HH:mm:ss')
    $Footer.Foreground = $C.Fresh
    return
  }
  $s = ''
  if ($script:data -and $script:data.readAt) {
    $t = ConvertTo-LocalTime $script:data.readAt
    if ($t) { $s = $t.ToString('HH:mm') + ' 읽음' }
  }
  $Footer.Text = $s
  $Footer.Foreground = $C.Sub
}

$script:okErrorText = @(
  '세션 폴더 없음', '최근 한도 기록 없음', '접근 거부', '로그 사용 중 · 잠시 뒤 다시', '실행 파일·파일 없음',
  '실행 실패', '읽기 시간 초과', '사용량 항목 없음', '읽기 실패',
  '폴더 없음', '로그인 정보 없음', '토큰 만료 · 그 계정 CLI 켜면 갱신', '네트워크 오류',
  '인증 만료 · 그 계정 CLI 켜면 갱신', '조회 제한 · 잠시 뒤 다시', '응답 해석 실패',
  '읽기 스크립트 실행 실패', '읽기 결과 해석 실패'
)
function Get-SafeError($e) {
  $t = [string]$e
  if ($script:okErrorText -ccontains $t) { return $t }
  if ($t -cmatch '^조회 실패 \(\d{3}\)$') { return $t }
  return '읽기 실패'
}

function Import-Usage {
  if (-not (Test-Path $usagePath)) { return }
  try {
    $script:data = (Get-Content -Path $usagePath -Raw -Encoding UTF8) | ConvertFrom-Json
  } catch { Write-Log ('usage.json 읽기 실패: ' + $_.Exception.Message) }
}

function Start-Read {
  if ($script:proc -or $ForceReading) { return }
  if (-not $node) { $script:readError = 'node.exe를 찾지 못함'; Update-Footer; return }
  if (-not (Test-Path $resolvedReader)) { $script:readError = '실행 파일·파일 없음'; Update-Footer; return }
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $node
    $psi.Arguments = '"' + $resolvedReader + '"'
    $psi.WorkingDirectory = $here
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $script:proc = [System.Diagnostics.Process]::Start($psi)
    $script:readStartedAt = Get-Date
    $script:readError = $null
  } catch {
    $script:proc = $null
    $script:readError = '읽기 시작 실패'
    Write-Log ('읽기 시작 실패: ' + $_.Exception.Message)
  }
  Update-Footer
}

function Test-Read {
  if (-not $script:proc) { return }
  if ($script:proc.HasExited) {
    $code = $script:proc.ExitCode
    $script:proc.Dispose()
    $script:proc = $null
    if ($code -ne 0) {
      $script:readError = '읽기 실패'
      Write-Log ('read-all.mjs 종료 코드 ' + $code)
    } else {
      $script:readError = $null
      $script:lastRefreshedAt = Get-Date
    }
    Import-Usage
    Show-Usage
    Update-Footer
  } elseif (((Get-Date) - $script:readStartedAt).TotalSeconds -gt 60) {
    try { $script:proc.Kill() } catch {}
    $script:proc.Dispose()
    $script:proc = $null
    $script:readError = '읽기 시간 초과'
    Update-Footer
  }
}

function Set-PinLook {
  if ($win.Topmost) { $PinBtn.Opacity = 1.0; $PinBtn.Foreground = $C.Pin; $PinBtn.ToolTip = '항상 위: 켜짐 (누르면 끔)' }
  else { $PinBtn.Opacity = 0.45; $PinBtn.Foreground = $C.Label; $PinBtn.ToolTip = '항상 위: 꺼짐 (누르면 켬)' }
}

function Save-Settings {
  try {
    $o = [ordered]@{ left = [int]$win.Left; top = [int]$win.Top; topmost = [bool]$win.Topmost }
    Set-Content -Path $settingsPath -Value ($o | ConvertTo-Json) -Encoding UTF8
  } catch {}
}

$wa = [System.Windows.SystemParameters]::WorkArea
$win.Left = $wa.Right - $WIDTH - 8
$win.Top = $wa.Top + 8
if (Test-Path $settingsPath) {
  try {
    $s = (Get-Content -Path $settingsPath -Raw -Encoding UTF8) | ConvertFrom-Json
    $vl = [System.Windows.SystemParameters]::VirtualScreenLeft
    $vt = [System.Windows.SystemParameters]::VirtualScreenTop
    $vw = [System.Windows.SystemParameters]::VirtualScreenWidth
    $vh = [System.Windows.SystemParameters]::VirtualScreenHeight
    $maxLeft = $vl + $vw - $WIDTH - 8
    if ($s.left -ge $vl -and $s.left -le ($vl + $vw - 120) -and $s.top -ge $vt -and $s.top -le ($vt + $vh - 60)) {
      $win.Left = [math]::Max([double]$vl, [math]::Min([double]$s.left, [double]$maxLeft))
      $win.Top = $s.top
    }
    if ($null -ne $s.topmost) { $win.Topmost = [bool]$s.topmost }
  } catch {}
}
if ($Tab -eq 'pace' -or $Tab -eq 'usage') { $script:activeTab = $Tab.ToLowerInvariant() }
Set-PinLook
Set-TabLook

$TitleBar.Add_MouseLeftButtonDown({
  try { $win.DragMove(); Save-Settings } catch {}
})
$PinBtn.Add_Click({ $win.Topmost = -not $win.Topmost; Set-PinLook; Save-Settings })
$CloseBtn.Add_Click({ $win.Close() })
$RefreshBtn.Add_Click({ Start-Read })
$TabUsageBtn.Add_Click({
  if ($script:activeTab -ne 'usage') { $script:activeTab = 'usage'; Set-TabLook; Show-Usage }
})
$TabPaceBtn.Add_Click({
  if ($script:activeTab -ne 'pace') { $script:activeTab = 'pace'; Set-TabLook; Show-Usage }
})
$win.Add_KeyDown({
  param($s, $e)
  if ($e.Key -eq 'F5') { Start-Read }
  elseif ($e.Key -eq 'Tab') {
    $script:activeTab = if ($script:activeTab -eq 'usage') { 'pace' } else { 'usage' }
    Set-TabLook
    Show-Usage
  }
  elseif ($e.Key -eq 'Escape') { $win.Close() }
})

$script:ticks = 0
$timer = New-Object System.Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromSeconds(1)
$timer.Add_Tick({
  try {
    $script:ticks++
    Test-Read
    if (($script:ticks % $REDRAW_SEC) -eq 0 -and -not $script:proc) { Show-Usage }
    if (($script:ticks % $REFRESH_SEC) -eq 0) { Start-Read }
  } catch { Write-Log ('타이머 오류: ' + $_.Exception.Message) }
})

$win.Add_Closing({
  $timer.Stop()
  if (-not $Snapshot) { Save-Settings }
  if ($script:proc) { try { $script:proc.Kill() } catch {} }
})

Import-Usage
Show-Usage
Update-Footer
if ($Snapshot) {
  $win.ShowInTaskbar = $false
  $win.ShowActivated = $false
  $win.Left = -4000
  $win.Top = -4000
  $saveSnap = {
    $win.Dispatcher.BeginInvoke([Action]{
      try {
        $root = $win.FindName('Root')
        $root.UpdateLayout()
        $w = [int][math]::Ceiling($root.ActualWidth)
        $h = [int][math]::Ceiling($root.ActualHeight)
        $rtb = New-Object System.Windows.Media.Imaging.RenderTargetBitmap(($w * 2), ($h * 2), 192, 192, [System.Windows.Media.PixelFormats]::Pbgra32)
        $rtb.Render($root)
        $enc = New-Object System.Windows.Media.Imaging.PngBitmapEncoder
        $enc.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($rtb))
        $fs = [System.IO.File]::Create($Snapshot)
        $enc.Save($fs)
        $fs.Close()
      } catch { Write-Log ('스냅샷 실패: ' + $_.Exception.Message) }
      $win.Close()
    }, [System.Windows.Threading.DispatcherPriority]::ApplicationIdle) | Out-Null
  }
  if ($ForceReading -or ($UsageFile -and -not $ReaderScript)) {
    $win.Add_ContentRendered($saveSnap)
  } else {
    $win.Add_ContentRendered({ Start-Read })
    $snapTimer = New-Object System.Windows.Threading.DispatcherTimer
    $snapTimer.Interval = [TimeSpan]::FromMilliseconds(250)
    $snapTimer.Add_Tick({
      Test-Read
      if (-not $script:proc -and ($script:readStartedAt -or $script:readError)) { $snapTimer.Stop(); & $saveSnap }
    })
    $snapTimer.Start()
  }
} else {
  $win.Add_ContentRendered({ Start-Read })
  $timer.Start()
}
try { $win.ShowDialog() | Out-Null }
catch { Write-Log ('창 오류: ' + $_.Exception.Message) }
finally { try { $mutex.ReleaseMutex() } catch {}; $mutex.Dispose() }

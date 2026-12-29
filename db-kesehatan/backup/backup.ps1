# Jalankan di host MySQL khusus klinik. Lihat recovery.md untuk penjadwalan.
[CmdletBinding()]
param(
    [ValidateSet('Full', 'Binlog')] [string]$Mode = 'Full',
    [string]$Config = "$HOME\backup-klinik\client.cnf",
    [string]$Tujuan = "$HOME\backup-klinik\arsip",
    [string]$Bin = 'C:\laragon\bin\mysql\mysql-8.0.30-winx64\bin',
    [ValidateRange(1,365)] [int]$RetensiHari = 7
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$repo = [IO.Path]::GetFullPath("$PSScriptRoot\..\..").TrimEnd('\') + '\'
$Config = (Resolve-Path -LiteralPath $Config).Path
$Tujuan = [IO.Path]::GetFullPath($Tujuan)
foreach ($path in @($Config, $Tujuan)) {
    if (($path.TrimEnd('\') + '\').StartsWith($repo, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Simpan konfigurasi dan arsip di luar repositori.'
    }
}

function Invoke-KlinikQuery([string]$Sql) {
    $result = & "$Bin\mysql.exe" "--defaults-file=$Config" --batch --raw --skip-column-names --execute $Sql
    if ($LASTEXITCODE -ne 0) { throw 'Perintah MySQL gagal.' }
    $result
}

$info = (Invoke-KlinikQuery 'SELECT @@log_bin, @@binlog_format, @@log_bin_basename, @@server_uuid') -split '\t'
if ($info[0] -ne '1' -or $info[1] -ne 'ROW') { throw 'Aktifkan log_bin dengan format ROW.' }
$logDir = Split-Path -Parent $info[2]
$arsip = Join-Path $Tujuan $info[3]
[IO.Directory]::CreateDirectory($arsip) | Out-Null
# Satu proses per server agar rotasi tidak berbarengan dengan penyalinan log.
$lock = [IO.File]::Open("$arsip\backup.lock",'OpenOrCreate','ReadWrite','None')
try {
    if ($Mode -eq 'Full') {
        $nama = 'full-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
        $temp = Join-Path $arsip "$nama.partial"
        New-Item -ItemType Directory -Path $temp | Out-Null
        $durasi = [Diagnostics.Stopwatch]::StartNew()
        & "$Bin\mysqldump.exe" "--defaults-file=$Config" --single-transaction --routines --triggers --events --hex-blob --no-tablespaces --skip-add-drop-table --set-gtid-purged=OFF --source-data=2 "--result-file=$temp\full.sql" --databases db_kesehatan
        if ($LASTEXITCODE -ne 0) { throw "Dump gagal. Pisahkan arsip yang belum lengkap di $temp." }
        $durasi.Stop()
        # MySQL 8.0.30 masih menulis MASTER_LOG_FILE saat memakai --source-data.
        $pos = Get-Content -LiteralPath "$temp\full.sql" -TotalCount 100 | Select-String "(?:MASTER|SOURCE)_LOG_FILE='([^']+)', (?:MASTER|SOURCE)_LOG_POS=(\d+)" | Select-Object -First 1
        if (!$pos) { throw 'Koordinat binlog tidak ada di awal dump.' }
        $meta = [ordered]@{
            file = $pos.Matches[0].Groups[1].Value
            posisi = [long]$pos.Matches[0].Groups[2].Value
            byte = (Get-Item -LiteralPath "$temp\full.sql").Length
            detik = [math]::Round($durasi.Elapsed.TotalSeconds,3)
            sha256 = (Get-FileHash -LiteralPath "$temp\full.sql").Hash
        }
        $meta | ConvertTo-Json | Set-Content -LiteralPath "$temp\info.json" -Encoding UTF8
        Rename-Item -LiteralPath $temp -NewName $nama
        Write-Output "Full $nama | $($meta.byte) byte | $($meta.detik) s | $($meta.file) posisi $($meta.posisi)"

        # Hapus hanya set lama yang dikenali setelah full baru berhasil.
        $batas = (Get-Date).AddDays(-$RetensiHari)
        foreach ($lama in Get-ChildItem -LiteralPath $arsip -Directory) {
            if ($lama.Name -notmatch '^full-\d{8}-\d{6}-\d{3}$' -or $lama.LastWriteTime -ge $batas) { continue }
            if ($lama.Name -eq $nama -or ($lama.Attributes -band [IO.FileAttributes]::ReparsePoint)) { continue }
            $lokasi = [IO.Path]::GetFullPath($lama.FullName)
            if ((Split-Path -Parent $lokasi) -ne $arsip -or !(Test-Path -LiteralPath "$lokasi\info.json")) { continue }
            $isi = @(Get-ChildItem -LiteralPath $lokasi -Force)
            if ($isi | Where-Object { $_.PSIsContainer -or ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $_.Name -notmatch '^(full\.sql|info\.json|[A-Za-z0-9_.-]+\.\d{6,})$' }) { continue }
            foreach ($berkas in $isi) { Remove-Item -LiteralPath $berkas.FullName }
            [IO.Directory]::Delete($lokasi)
        }
    } else {
        $set = Get-ChildItem -LiteralPath $arsip -Directory | Where-Object {
            $_.Name -match '^full-\d{8}-\d{6}-\d{3}$' -and !($_.Attributes -band [IO.FileAttributes]::ReparsePoint)
        } | Sort-Object Name -Descending | Select-Object -First 1
        if (!$set) { throw 'Jalankan Full terlebih dahulu.' }
        $meta = Get-Content -LiteralPath "$($set.FullName)\info.json" -Raw | ConvertFrom-Json
        Invoke-KlinikQuery 'FLUSH BINARY LOGS'
        $logs = @(Invoke-KlinikQuery 'SHOW BINARY LOGS')
        $mulai = $false
        # File terakhir masih aktif. Salin semua log tertutup sejak posisi dump.
        for ($i = 0; $i -lt $logs.Count - 1; $i++) {
            $file, $size = ($logs[$i] -split '\t')[0,1]
            if ($file -eq $meta.file) { $mulai = $true }
            if (!$mulai) { continue }
            if ($file -notmatch '^[A-Za-z0-9_.-]+\.\d{6,}$') { throw 'Nama binlog tidak valid.' }
            $target = Join-Path $set.FullName $file
            if (Test-Path -LiteralPath $target) {
                if ((Get-Item -LiteralPath $target).Length -ne [long]$size) { throw "Ukuran $file berubah." }
                continue
            }
            Copy-Item -LiteralPath (Join-Path $logDir $file) -Destination "$target.partial"
            if ((Get-Item -LiteralPath "$target.partial").Length -ne [long]$size) { throw "Salinan $file terpotong." }
            Rename-Item -LiteralPath "$target.partial" -NewName $file
            Write-Output "Binlog $file | $size byte"
        }
        if (!$mulai) { throw 'Log awal tidak tersedia. Buat full baru dan periksa retensi server.' }
    }
} finally {
    $lock.Dispose()
}

# Envoie un pack généré (out/pets/<id>/*) vers la carte SD de la tablette par
# le serveur de fichiers (/api/up crée les dossiers manquants), puis liste le
# dossier distant pour contrôle.
#   pwsh tools/pet_gen/upload.ps1 -Ip 192.168.1.158 -Pet bloup [-Out out]
param(
  [Parameter(Mandatory)] [string]$Ip,
  [Parameter(Mandatory)] [string]$Pet,
  [string]$Out = (Join-Path $PSScriptRoot 'out')
)
$ErrorActionPreference = 'Stop'
if ($Pet -notmatch '^[a-z0-9_]+$') { throw "id de pet invalide : $Pet" }
$dir = Join-Path (Join-Path $Out 'pets') $Pet
if (-not (Test-Path $dir)) { throw "pack absent : $dir (node build.js --out out --pet $Pet)" }

$files = Get-ChildItem $dir -File
$i = 0
foreach ($f in $files) {
  $i++
  $url = "http://$Ip/api/up?path=/sdcard/pets/$Pet/$($f.Name)"
  # curl.exe : Invoke-WebRequest charge le fichier entier en mémoire et gère mal
  # les corps binaires.
  $resp = & curl.exe -sS -f -X POST --data-binary "@$($f.FullName)" $url
  if ($LASTEXITCODE -ne 0) { throw "échec d'envoi de $($f.Name) (curl $LASTEXITCODE) : $resp" }
  Write-Host ("[{0}/{1}] {2} ({3} Ko)" -f $i, $files.Count, $f.Name, [math]::Round($f.Length / 1KB))
}

$ls = & curl.exe -sS -f "http://$Ip/api/ls?dir=/sdcard/pets/$Pet"
$remote = ($ls | ConvertFrom-Json).files
Write-Host "Sur la carte : $(@($remote).Count) fichier(s) pour $($files.Count) envoyé(s)"
if (@($remote).Count -ne $files.Count) { throw 'le nombre de fichiers distants ne correspond pas' }

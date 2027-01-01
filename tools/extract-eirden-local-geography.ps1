param([Parameter(Mandatory=$true)][string]$SourceZip,[string]$OutputDir=(Join-Path $PSScriptRoot '../juego/mundo/data/worlds/eirden'))
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$sourceSha='9e7cb3e05c39d3dd98326c3c32fc83baca57516a6b398c2a8c7c6e487d17a969'
$calibrationSha='91aac6ba4644a1775cac3e38339f4da3da3f3ec673da80b2768e177b79c0b5cf'
$terrainSha='3c6587f5f9e56759cb06e94cf3ccd6dc3094231dcb2f27794166d7438c809a11'
function Hash([byte[]]$b){[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($b)).ToLowerInvariant()}
function ReadEntry($zip,[string]$name){$e=$zip.GetEntry($name);if(!$e){throw "Missing source entry $name"};$m=[IO.MemoryStream]::new();$s=$e.Open();try{$s.CopyTo($m);return ,$m.ToArray()}finally{$s.Dispose();$m.Dispose()}}
function Npy($zip,$name,$descr,$bytes){$b=ReadEntry $zip $name;if($b[0]-ne 147-or [Text.Encoding]::ASCII.GetString($b,1,5)-ne 'NUMPY'-or $b[6]-ne 1){throw "NPY header $name"};$n=[BitConverter]::ToUInt16($b,8);$h=[Text.Encoding]::ASCII.GetString($b,10,$n);if(!$h.Contains("'descr': '$descr'")-or !$h.Contains("'fortran_order': False")-or !$h.Contains("'shape': (1024, 1536)")-or $b.Length-ne (10+$n+1536*1024*$bytes)){throw "NPY schema $name"};return ,$b[(10+$n)..($b.Length-1)]}
function JsonBytes($obj){return ,[Text.UTF8Encoding]::new($false).GetBytes((ConvertTo-Json -InputObject $obj -Depth 100 -Compress))}
function WriteNew($name,[byte[]]$b){$p=Join-Path $OutputDir $name;if(Test-Path -LiteralPath $p){throw "Existing output $p; refuse overwrite"};[IO.File]::WriteAllBytes($p,$b)}
if((Get-FileHash -LiteralPath $SourceZip).Hash.ToLowerInvariant()-ne $sourceSha){throw 'Unexpected original source SHA'}
$z=[IO.Compression.ZipFile]::OpenRead($SourceZip)
try{
  $model=ConvertFrom-Json ([Text.Encoding]::UTF8.GetString((ReadEntry $z 'V2.1/Modelo.json'))) -AsHashtable
  $traces=ConvertFrom-Json ([Text.Encoding]::UTF8.GetString((ReadEntry $z 'V2.1/trazos.json'))) -AsHashtable
  $raw=ReadEntry $z 'V2.1/naturaleza.npz';$ms=[IO.MemoryStream]::new($raw);$nz=[IO.Compression.ZipArchive]::new($ms)
  try{$temp=Npy $nz 'temperatura_c.npy' '|i1' 1;$rain=Npy $nz 'lluvia_mm.npy' '<u2' 2;$lake=Npy $nz 'lago.npy' '|u1' 1}finally{$nz.Dispose();$ms.Dispose()}
  $roads=@($traces.caminos|ForEach-Object{[ordered]@{id=$_.id;class=$_.clase;from=$_.a;to=$_.b;pts=$_.pts}})
  $rivers=@($model.rios|ForEach-Object{[ordered]@{id=$_.id;widthM=$_.ancho_m;flowM3s=$_.caudal_m3_s;dryFlowM3s=$_.caudal_seco_m3_s;regime=$_.corre;pts=$_.pts}})
  $lakes=@($model.lagos|ForEach-Object{[ordered]@{id=$_.id;atlasCenter=@($_.x,$_.y);rasterLabel=[int]$lake[1536*$_.y+$_.x];areaKm2=$_.area_km2;depthM=$_.profundidad_m;levelM=$_.altura_m;waterType=$_.agua}})
  $names=@{};foreach($r in $model.rios){if(!$names.ContainsKey($r.nombre)){$names[$r.nombre]=$r.id}else{$names[$r.nombre]=$null}}
  $crossings=@($model.cruces|ForEach-Object{[ordered]@{id=$_.id;atlasPoint=@($_.x,$_.y);type=$_.tipo;riverId=$names[$_.rio];widthM=$_.ancho_m;roadIds=@($_.caminos)}})
  if($roads.Count-ne 91-or $rivers.Count-ne 99-or $lakes.Count-ne 39-or $crossings.Count-ne 140){throw 'Source count mismatch'}
  $vectors=[ordered]@{version=1;worldId='eirden';sourceSha256=$sourceSha;calibrationId='eirden21-scale4687.5-v2';coordinates='atlas-x-y';roads=$roads;rivers=$rivers;lakes=$lakes;crossings=$crossings}
  $vec=JsonBytes $vectors
  $pack=[IO.MemoryStream]::new();$tiles=@()
  for($ty=0;$ty-lt 8;$ty++){for($tx=0;$tx-lt 12;$tx++){
    $bytes=[byte[]]::new(128*128*3)
    for($y=0;$y-lt 128;$y++){for($x=0;$x-lt 128;$x++){$i=(128*$ty+$y)*1536+128*$tx+$x;$j=($y*128+$x)*3;$bytes[$j]=$temp[$i];$bytes[$j+1]=$rain[2*$i];$bytes[$j+2]=$rain[2*$i+1]}}
    $gz=[IO.MemoryStream]::new();$stream=[IO.Compression.GZipStream]::new($gz,[IO.Compression.CompressionLevel]::Optimal,$true);$stream.Write($bytes);$stream.Dispose();$compressed=$gz.ToArray();$gz.Dispose()
    $tiles+= [ordered]@{tx=$tx;ty=$ty;offset=$pack.Length;length=$compressed.Length;sha256=(Hash $compressed);rawSha256=(Hash $bytes)};$pack.Write($compressed)
  }}
  $climate=$pack.ToArray();$pack.Dispose()
  $manifest=[ordered]@{version=1;format='eirden21-local-geography-v1';worldId='eirden';sourceSha256=$sourceSha;calibrationId='eirden21-scale4687.5-v2';calibrationSha256=$calibrationSha;terrainSha256=$terrainSha;coordinates='atlas-x-y';width=1536;height=1024;tileSize=128;bytesPerCell=3;climateFields=@('temperatureMeanC:int8','annualPrecipitationMm:uint16le');compression='gzip-per-tile';climateFile='local_geo_v1_climate.bin';climateBytes=$climate.Length;climateSha256=(Hash $climate);vectorsFile='local_geo_v1_vectors.json';vectorsBytes=$vec.Length;vectorsSha256=(Hash $vec);counts=[ordered]@{roads=91;rivers=99;lakes=39;crossings=140};tiles=$tiles}
  $manifestBytes=JsonBytes $manifest
  foreach($n in @('local_geo_v1_vectors.json','local_geo_v1_climate.bin','local_geo_v1_manifest.json')){if(Test-Path -LiteralPath (Join-Path $OutputDir $n)){throw "Existing output $n"}}
  WriteNew 'local_geo_v1_vectors.json' $vec;WriteNew 'local_geo_v1_climate.bin' $climate;WriteNew 'local_geo_v1_manifest.json' $manifestBytes
  [ordered]@{manifestSha256=(Hash $manifestBytes);vectorsSha256=(Hash $vec);vectorsBytes=$vec.Length;climateSha256=(Hash $climate);climateBytes=$climate.Length;lakeLabelsUnique=(@($lakes.rasterLabel|Sort-Object -Unique).Count);lakeCenterLabelZero=(@($lakes|Where-Object {$_.rasterLabel-eq 0}).Count)}|ConvertTo-Json -Compress
}finally{$z.Dispose()}

param([string]$Evidence = (Join-Path $PSScriptRoot '..\Engineering\ui-evidence'))
$ErrorActionPreference = 'Stop'
foreach ($name in 'WINWORD','EXCEL') {
    if (Get-Process -Name $name -ErrorAction SilentlyContinue) {
        throw "$name is already running. The check leaves the existing Office session open."
    }
}
$docPath = (Resolve-Path -LiteralPath (Join-Path $Evidence 'crosscut-smoke.docx')).Path
$bookPath = (Resolve-Path -LiteralPath (Join-Path $Evidence 'crosscut-smoke.xlsx')).Path
$word = $null
$doc = $null
$excel = $null
$book = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.DisplayAlerts = 0
    $doc = $word.Documents.Open($docPath, $false, $true)
    $pages = $doc.ComputeStatistics(2)
    if ($doc.Tables.Count -lt 1 -or $pages -lt 1) { throw 'Missing Word table or page' }
    "PASS Microsoft Word $($word.Version) opened DOCX: $pages page(s), $($doc.Tables.Count) native table(s)"
    $excel = New-Object -ComObject Excel.Application
    $excel.DisplayAlerts = $false
    $book = $excel.Workbooks.Open($bookPath, 0, $true)
    $native = 0
    $photos = 0
    $numeric = $false
    foreach ($sheet in $book.Worksheets) {
        $native += $sheet.ChartObjects().Count
        if ($sheet.Name -eq 'Фотографии') { $photos += $sheet.Shapes.Count }
        if ($sheet.Name -eq 'Таблицы') {
            $cells = $sheet.UsedRange.Value2
            foreach ($value in $cells) {
                if ($value -is [double] -and [Math]::Abs($value-15) -lt 0.01) { $numeric = $true }
            }
        }
    }
    if ($book.Worksheets.Count -lt 3 -or $native -lt 1 -or $photos -lt 1 -or !$numeric) { throw 'Missing Excel sheets, charts, photos or numeric area' }
    "PASS Microsoft Excel $($excel.Version) opened XLSX: $($book.Worksheets.Count) worksheets, $native native chart(s), $photos photo(s), numeric area"
}
finally {
    if ($book) { $book.Close($false) }
    if ($excel) { $excel.Quit() }
    if ($doc) { $doc.Close(0) }
    if ($word) { $word.Quit() }
}

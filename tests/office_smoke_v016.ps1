param([string]$Evidence)
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class CrossCutOfficeRot {
    [DllImport("ole32.dll", CharSet=CharSet.Unicode)]
    private static extern int CLSIDFromProgID(string name, out Guid id);
    [DllImport("oleaut32.dll")]
    private static extern int GetActiveObject(ref Guid id, IntPtr reserved, [MarshalAs(UnmanagedType.IUnknown)] out object value);
    public static object Open(string progId) {
        Marshal.ThrowExceptionForHR(CLSIDFromProgID(progId, out Guid id));
        Marshal.ThrowExceptionForHR(GetActiveObject(ref id, IntPtr.Zero, out object value));
        return value;
    }
}
"@

function Test-OfficeApplication($ProcessName,$ProgID,$Path,$Inspect) {
    $app=$null
    $doc=$null
    $ownedApp=$false
    try {
        if (Get-Process -Name $ProcessName -ErrorAction SilentlyContinue) {
            $app=[CrossCutOfficeRot]::Open($ProgID)
        } else {
            $app=New-Object -ComObject $ProgID
            $ownedApp=$true
        }
        if ($ProcessName -eq 'WINWORD') { $collection=$app.Documents } else { $collection=$app.Workbooks }
        foreach ($existing in $collection) {
            if ($existing.FullName -eq $Path) { throw 'Test file is already open; no changes made' }
        }
        if ($ProcessName -eq 'WINWORD') {
            $doc=$collection.Open($Path,$false,$true,$false)
        } else {
            $doc=$collection.Open($Path,0,$true)
        }
        & $Inspect $app $doc
    } catch {
        "OPEN $ProgID verification incomplete: $($_.Exception.Message)"
    } finally {
        if ($doc) {
            if ($ProcessName -eq 'WINWORD') { $doc.Close(0) } else { $doc.Close($false) }
        }
        if ($ownedApp -and $app) { $app.Quit() }
    }
}
$docPath=(Resolve-Path -LiteralPath (Join-Path $Evidence 'crosscut-smoke.docx')).Path
$bookPath=(Resolve-Path -LiteralPath (Join-Path $Evidence 'crosscut-smoke.xlsx')).Path
Test-OfficeApplication 'WINWORD' 'Word.Application' $docPath {
    param($word,$doc)
    $pages=$doc.ComputeStatistics(2)
    if ($pages -lt 1 -or $doc.Tables.Count -lt 1) { throw 'Missing Word table or page' }
    "PASS Microsoft Word $($word.Version): $pages page(s), $($doc.Tables.Count) native table(s)"
}
Test-OfficeApplication 'EXCEL' 'Excel.Application' $bookPath {
    param($excel,$book)
    $charts=0
    $photos=0
    $numeric=$false
    foreach ($sheet in $book.Worksheets) {
        $charts+=$sheet.ChartObjects().Count
        if ($sheet.Name -eq 'Фотографии') { $photos+=$sheet.Shapes.Count }
        if ($sheet.Name -eq 'Таблицы') {
            foreach ($value in $sheet.UsedRange.Value2) {
                if ($value -is [double] -and [Math]::Abs($value-15) -lt .01) { $numeric=$true }
            }
        }
    }
    if ($charts -lt 1 -or $photos -lt 1 -or !$numeric) { throw 'Missing Excel chart, photos or numeric area' }
    "PASS Microsoft Excel $($excel.Version): $($book.Worksheets.Count) worksheets, $charts chart(s), $photos photo(s), numeric area"
}

param(
  [string]$ProjectRoot = (Get-Location).Path
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = (Resolve-Path -LiteralPath $ProjectRoot).Path
$required = @(
  'KTPT_AllocationService.js',
  'KTPT_DataSource.js',
  'KTPT_PlanService.js',
  'KTPT_Plan.html',
  'KTPT_ReportService.js',
  'KTPT_Report.html'
)

foreach ($file in $required) {
  $path = Join-Path $root $file
  if (-not (Test-Path -LiteralPath $path)) {
    throw "Missing required KTPT file: $file"
  }
}

Push-Location $root
try {
  foreach ($file in @('KTPT_AllocationService.js', 'KTPT_DataSource.js', 'KTPT_PlanService.js', 'KTPT_ReportService.js')) {
    & node --check $file
    if ($LASTEXITCODE -ne 0) { throw "Syntax check failed: $file" }
  }

  foreach ($file in @('KTPT_Plan.html', 'KTPT_Report.html')) {
    & node -e "const fs=require('fs');const h=fs.readFileSync(process.argv[1],'utf8');const blocks=[...h.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];if(!blocks.length)throw new Error('Missing script block');blocks.forEach((m,i)=>new Function(m[1]));" $file
    if ($LASTEXITCODE -ne 0) { throw "$file script check failed" }
  }

  foreach ($test in @('tests/ktpt_allocation.test.js', 'tests/ktpt_report.test.js', 'tests/ktpt_contract.test.js')) {
    if (Test-Path -LiteralPath $test) {
      & node $test
      if ($LASTEXITCODE -ne 0) { throw "Test failed: $test" }
    }
  }

  if (Test-Path -LiteralPath (Join-Path $root '.git')) {
    & git -C $root diff --check -- 'KTPT_AllocationService.js' 'KTPT_DataSource.js' 'KTPT_PlanService.js' 'KTPT_Plan.html' 'KTPT_ReportService.js' 'KTPT_Report.html'
    if ($LASTEXITCODE -ne 0) { throw 'git diff --check failed for KTPT files' }
  }

  if (Get-Command 'clasp.cmd' -ErrorAction SilentlyContinue) {
    $status = & clasp.cmd status 2>&1
    if ($LASTEXITCODE -ne 0) { throw 'clasp status failed' }
    if ($status -match '(?m)^.*Tracked files:([\s\S]*?)Untracked files:' -and $Matches[1] -match '(tests|skills)\\') {
      throw 'tests or skills directory is tracked by clasp; update .claspignore'
    }
  }

  Write-Output 'KTPT local verification: OK'
}
finally {
  Pop-Location
}

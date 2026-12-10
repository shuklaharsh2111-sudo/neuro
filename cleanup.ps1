# Neuro cleanup - removes files verified as unused.
# Put this file in the project root (the folder that contains "backend" and "frontend"),
# then run:  powershell -ExecutionPolicy Bypass -File .\cleanup.ps1
# Nothing else is touched. Git will show the deletions so you can review or undo them.

$root = $PSScriptRoot

$remove = @(
  # Old HR page that is not in the router, plus everything only it used
  'frontend\src\pages\AdminHR.jsx',
  'frontend\src\styles\adminhr.css',
  'frontend\src\components\admin\hr',

  # Components nobody imports
  'frontend\src\components\admin\users\AccountModal.jsx',
  'frontend\src\components\admin\users\UserCard.jsx',
  'frontend\src\components\hr\HrAttention.jsx',
  'frontend\src\components\hr\HrDepartments.jsx',
  'frontend\src\components\hr\HrOverview.jsx',

  # Default Vite/React assets and an unreferenced icon sheet
  'frontend\src\assets\react.svg',
  'frontend\src\assets\vite.svg',
  'frontend\src\assets\hero.png',
  'frontend\public\icons.svg',

  # Backend: model that is never imported, and generated Python cache
  'backend\models\Attendance.js',
  'backend\utils\recruitment\python\__pycache__',

  # Stray file listing command, not application code
  'neuro.txt'
)

foreach ($item in $remove) {
  $full = Join-Path $root $item
  if (Test-Path -LiteralPath $full) {
    Remove-Item -LiteralPath $full -Recurse -Force
    Write-Host "Removed  $item"
  } else {
    Write-Host "Skipped  $item (not found)"
  }
}

Write-Host "`nDone. Run 'npm run dev' in frontend and backend to confirm everything still starts."

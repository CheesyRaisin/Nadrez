# CrossCut Analyzer - исходный кандидат v0.22

Изменения по замечаниям и обсуждению v0.21 (22.12.2026). Активные исходники и ресурсы готовы к проверочной сборке; EXE в этой среде не построен. В комплекте нет устаревшего исполняемого файла. Вся история Engineering сохранена.

## Сборка Windows x64
Go 1.23+ и Python 3 в PATH. Распаковать ZIP, выполнить build_windows.bat из корня. Скрипт проверяет Go, генерирует ресурсы по BUILD_SOURCES.txt, запускает Go-тесты и строит CrossCut_Analyzer_v022.exe. Иконки rsrc_windows_amd64.syso перенесены без изменения. Не редактировать runtime.crosscut.js вручную.

## Проверки
- npm install --no-save @napi-rs/canvas jszip; node tests/input_v022.cjs; node tests/chart_axes_v020.cjs; node tests/metrics_v022.cjs; node tests/chart_hits_v022.cjs; node tests/histogram_v022.cjs. Изолированные вычислительные и геометрические проверки, исходные проекты CC015 в Engineering/v017/inputs.
- Engineering/v022/CHANGELOG_v022.md, CHECKLIST_v022.md, RELEASE_GATE_v022.json, metrics.log, histogram.log, input.log, build.log.
- После получения EXE выполнить целевую приёмку на копии CC015. Старые UI/Office логи и тесты хранятся как история, не подтверждают v0.22.
- Сохранения .ccproj/.ccbank остаются в прежнем формате. Проверка повторного сохранения на новом EXE открыта.

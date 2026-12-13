# Otto-tyan-work

Рабочая мастерская бота Otto-тян (Music Otto). Бот пишет сюда файлы, GitHub их собирает или запускает,
готовое возвращается в чат Telegram.

- `projects/<имя>/index.html` — игра на HTML/JS. Сценарий **Build APK** упаковывает её в Android-приложение
  (оболочка `template/webview-game`) и кладёт `<номер>__<имя>.apk` в релиз `results`.
- `runs/<номер>/main.py|main.js|main.sh` — скрипт. Сценарий **Run code** запускает его (до 10 минут),
  вывод кладёт в `<номер>__output.txt`, файлы из `out/` — в `<номер>__out.zip`.
- Всё запускается только вручную (`workflow_dispatch`) ключом владельца. Код из `projects/` и `runs/` работает
  без доступа к секретам: ключ релиза есть только у отдельного шага публикации.

Ключ GitHub для бота: fine-grained token только на этот репозиторий, права Contents: Read and write,
Actions: Read and write. Вводится только в приложении Music Otto на телефоне.

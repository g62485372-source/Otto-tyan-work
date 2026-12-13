"""Запуск агента внутри GitHub Actions.

Этап 1: только сухой прогон (проверка всей цепочки без ИИ).
Режим run (настоящий агент) появится на этапе 2.
"""
import os
import pathlib

job = os.environ["JOB"]
mode = os.environ.get("MODE", "dry")
task = pathlib.Path(os.environ["TASK_FILE"]).read_text(encoding="utf-8")
out = pathlib.Path(os.environ["OUT_DIR"])
out.mkdir(parents=True, exist_ok=True)

if mode == "dry":
    pathlib.Path("agent_dry_run.txt").write_text("Задача: " + task + "\n", encoding="utf-8")
    report = (
        "# Сухой прогон\n\n"
        "Цепочка работает: задача получена, файл создан, изменения собраны в ветку.\n\n"
        "Задача:\n\n" + task + "\n"
    )
else:
    report = "Режим run появится на следующем этапе: агент пока не подключён к модели.\n"

(out / f"{job}__report.md").write_text(report, encoding="utf-8")
print(report)

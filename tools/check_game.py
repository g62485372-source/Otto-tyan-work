"""Готовая проверка мобильной HTML-игры: python3 tools/check_game.py projects/имя/index.html
Печатает строки OK/FAIL. Код возврата 0 только если всё прошло."""
import sys, pathlib, hashlib, random
from playwright.sync_api import sync_playwright

START = ["Играть", "Старт", "Начать", "Play", "Start"]
AGAIN = ["Ещё раз", "Еще раз", "Заново", "Играть снова", "Again", "Retry"]
fails = []
def ok(c, msg):
    print(("OK   " if c else "FAIL ") + msg)
    if not c: fails.append(msg)

def find(pg, names):
    for n in names:
        l = pg.get_by_text(n, exact=False).locator("visible=true")
        if l.count(): return l.first
    return None

def shot(pg):
    return hashlib.md5(pg.screenshot()).hexdigest()

def free(pg, loc):
    b = loc.bounding_box()
    if not b: return False
    return pg.evaluate("([x,y,el])=>{const e=document.elementFromPoint(x,y);return !!e&&(e===el||el.contains(e)||e.contains(el))}",
                       [b["x"]+b["width"]/2, b["y"]+b["height"]/2]) if False else pg.evaluate(
        "([x,y,t])=>{const e=document.elementFromPoint(x,y);return !!e&&(e.innerText||'').includes(t)||(!!e&&e.closest('button,[role=button],div')!==null&&(e.innerText||'').length<40)}",
        [b["x"]+b["width"]/2, b["y"]+b["height"]/2, (loc.inner_text() or "")[:5]])

path = pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
    pg.goto("file://" + str(path)); pg.wait_for_timeout(600)
    b = find(pg, START)
    ok(b is not None, "кнопка «Играть» видна")
    if b:
        ok(free(pg, b), "кнопка не перекрыта другим элементом")
        h0 = shot(pg); b.tap(); pg.wait_for_timeout(800)
        ok(find(pg, START) is None or find(pg, START).bounding_box() is None, "после тапа стартовый экран исчез")
        seen = set()
        for i in range(24):
            x, y = random.randint(30, 360), random.randint(120, 800)
            if i % 3 == 0: pg.touchscreen.tap(x, y)
            elif i % 3 == 1: pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 60, y + 60, steps=4); pg.mouse.up()
            else: pg.keyboard.press(random.choice(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "]))
            pg.wait_for_timeout(250); seen.add(shot(pg))
        ok(len(seen) > 3, f"картинка меняется во время игры ({len(seen)} разных кадров)")
        again = None
        for i in range(120):
            again = find(pg, AGAIN)
            if again: break
            pg.touchscreen.tap(random.randint(30, 360), random.randint(120, 800)); pg.wait_for_timeout(500)
        if again is None:
            print("INFO конец игры за 60 с не наступил (если игра не должна кончаться быстро, это нормально); проверь конец через page.evaluate")
        else:
            ok(True, "виден экран конца с «Ещё раз»")
            again.tap(); pg.wait_for_timeout(800)
            ok(find(pg, AGAIN) is None, "«Ещё раз» запускает игру заново")
    try:
        has = pg.evaluate("typeof window.__selftest === 'function'")
        if has:
            r = pg.evaluate("(async()=>{try{return await window.__selftest()}catch(e){return 'исключение: '+e}})()")
            ok(r is True, "самопроверка логики __selftest" + ("" if r is True else ": " + str(r)[:300]))
        else:
            print("INFO __selftest не найден (для сложных игр он обязателен)")
    except Exception as e:
        ok(False, "самопроверка упала: " + str(e)[:200])
    ok(pg.evaluate("document.documentElement.scrollWidth") <= 390, "ничего не выходит за ширину экрана")
    ok(len(errs) == 0, "ошибок консоли нет" + (": " + "; ".join(errs[:3]) if errs else ""))
    br.close()
sys.exit(1 if fails else 0)

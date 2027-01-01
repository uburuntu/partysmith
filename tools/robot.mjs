// How a robot plays: what it writes, where it taps, and how it finds words that left the screen. Used by tools/play.mjs and e2e/.
/** `fun`: everybody has an emoji in the name and in the answers, and some answers are nothing else. */
export function robot(game, ru, fun = false) {
  const NAMES = ru ? ["Катя", "Мама", "Папа", "Даша", "Лёша", "Вера", "Игорь", "Александрина", "Гость", "Тимур", "Юля", "Борис", "Нина", "Глеб", "Инна", "Марк", "Соня", "Олег", "Рита", "Стас", "Женя", "Эля", "Артём", "Последний"] : ["Kate", "Mum", "Dad", "Priya", "Tom", "Vera", "Igor", "Christopher", "Guest", "Olu", "Julie", "Ben", "Nina", "Hugo", "Ines", "Mark", "Sofia", "Oleg", "Rita", "Stan", "Jen", "Ella", "Ahmed", "Latecomer"];
  const ONE = ru ? ["Горячее", "Вкусно", "Бабушка", "Громко", "Круглое", "Мокрое", "Вкусно", "Дорого"] : ["Hot", "Tasty", "Granny", "Loud", "Round", "Wet", "Tasty", "Pricey"];
  const EMO = ["🥒🧦", "👻🚪", "👨‍👩‍👧", "😹", "🐟", "🤷🏽‍♀️✌️", "🪗💃🏿", "🥟"], dress = (s, i) => (!fun ? s : i % 3 ? `${s} ${EMO[i % 8]}` : EMO[i % 8]);
  const SAY = (game === "great-minds" || game === "impostor" ? ONE : ru ? ["Огурец в носке", "Очень громкий шёпот из шкафа", "Дядя Валера", "Кот всё видел и никому не скажет", "Селёдка", "Ничего, и сразу два", "Танцы до утра на табуретке с гармошкой", "Пельмени судьбы"] : ["A pickle in a sock", "Very loud whispering in the wardrobe", "Uncle Keith", "The cat saw everything and will never tell", "Soup", "Nothing, and two of them", "Dancing on a chair until dawn with an accordion", "The dumplings of fate"]).map(dress);
  /** What is wrong with the texts on a screen right now: English words in Russian, and words outside of it. */
  const look = (p, tv) => p.evaluate(({ ru, tv }) => {
    const out = [], W = innerWidth, H = innerHeight, strip = tv && document.querySelector(".strip")?.getBoundingClientRect();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const s = n.data.trim(), e = n.parentElement; if (!s || !e || /^(SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName)) continue;
      const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (!b.width || getComputedStyle(e).visibility === "hidden") continue;
      if (ru && /[A-Za-z]{3}/.test(s) && !/localhost|partysmith|GIF|^[IVX]+$/i.test(s)) out.push("english: " + s.slice(0, 60));
      if (tv && (b.left < -4 || b.right > W + 4 || b.top < -4 || b.bottom > H + 4)) out.push("off the screen: " + s.slice(0, 40));
      else if (strip && strip.height && !e.closest(".strip, .unlock") && b.bottom > strip.top + 6 && b.top < strip.bottom && b.right > strip.left && b.left < strip.right) out.push("under the players: " + s.slice(0, 40));
      if (!tv && (b.right > W + 4 || b.left < -4)) out.push("wider than the phone: " + s.slice(0, 40));
    }
    return out;
  }, { ru, tv }).catch(() => []);
  async function act(p, i) {
    try {
      if (await p.locator(".answer textarea").count()) { const max = Number(await p.locator(".answer textarea").getAttribute("maxlength").catch(() => 0)) || 99, all = SAY.filter((x) => x.length <= max), one = all[(i + Math.floor(Math.random() * 8)) % all.length], two = one + (ru ? " и " : " and ") + NAMES[i]; await p.fill(".answer textarea", Math.random() < .3 && two.length <= max && !["great-minds", "impostor"].includes(game) ? two : one, { timeout: 1500 }); await p.locator(".answer .btn").first().click({ timeout: 1500 }); return; }
      if (await p.locator(".tp input").count()) { // three obvious answers
        const pool = ru ? ["Телефон", "Ключи", "Кот", "Зонт", "Дети", "Старый носок", "Сыр"] : ["Phone", "the phone", "Keys", "Cat", "Coffee", "Kids", "An old sock", "Cheese"], from = Math.floor(Math.random() * pool.length);
        for (let n = 0; n < 3; n++) await p.locator(".tp input").nth(n).fill(pool[(from + n * 2) % pool.length], { timeout: 1000 });
        await p.locator(".tp .btn").click({ timeout: 1000 }); return;
      }
      if (await p.locator(".pad-c").count()) {
        const r = await p.locator(".pad-c").boundingBox();
        for (let k = 0; k < 5; k++) { await p.locator(".pad-inks button").nth((i + k * 2) % 9).click({ timeout: 800 }); const x = r.x + r.width * (.2 + Math.random() * .5), y = r.y + r.height * (.2 + Math.random() * .5); await p.mouse.move(x, y); await p.mouse.down(); for (let a = 0; a < 14; a++) await p.mouse.move(x + Math.cos(a / 2) * (20 + k * 12), y + Math.sin(a / 2) * (20 + k * 9)); await p.mouse.up(); }
        if (Math.random() < .8 || i === 0) await p.locator(".pad > .btn").click({ timeout: 1000 }); return;
      }
      const c = p.locator(".choice:not(:disabled):not(.is-on)"), n = await c.count(), on = await p.locator(".choice.is-on").count();
      if (n && !on) { await c.nth(Math.floor(Math.random() * n)).click({ timeout: 1000 }); return; }
      const t = p.locator("[data-tap]:not(:disabled)"), m = await t.count(); // arcade buttons mark themselves for the robot
      if (m) await t.nth(Math.floor(Math.random() * m)).click({ timeout: 500, force: true });
      else if (game === "impostor" && Math.random() < .3) await p.locator(".phone .btn.b-main:not(:disabled)").first().click({ timeout: 500 });
    } catch { /* the phase moved on under the finger */ }
  }
  return { NAMES, look, act };
}

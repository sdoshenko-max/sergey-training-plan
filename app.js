(function () {
  "use strict";

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const planData = window.TRAINING_PLAN;
  if (!planData || !window.WorkoutSession) {
    $("#plan").textContent = "Не удалось загрузить план. Обнови страницу.";
    return;
  }
  const workouts = planData.workouts;
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const plural = (n, forms) => forms[n % 100 >= 11 && n % 100 <= 14 ? 2 :
    n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2];
  const { create, scheduleAt, formatTime } = window.WorkoutSession;
  const motionPref = window.matchMedia("(prefers-reduced-motion: reduce)");
  let session = create(workouts);
  let today = session.calendarDay;
  let dayIndex = today.index;
  let itemIndex = 0;
  let expandedIndex = -1;
  let layout = "list";
  let inlineGuide, playerGuide, scrollFrame;
  let timer, holdEnd = 0, holdLength = 15, heldSides = 0;
  let lastMarked = null;
  const selected = () => session.planFor(workouts[dayIndex]);
  const current = () => selected().exercises[itemIndex];
  const sheet = $("#exercise-dialog");
  const list = $("#exercise-list");
  const days = $("#days");
  const controls = $("#work-controls");
  const labelSets = n => n + " " + plural(n, ["подход", "подхода", "подходов"]);
  const announce = msg => { $(sheet.open ? "#session-announce" : "#announce").textContent = msg; };
  const pad = n => String(n).padStart(2, "0");
  const button = (action, label, shape, inner) =>
    `<button type="button" data-action="${action}" class="${shape}" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${inner}</button>`;

  function renderDays() {
    days.innerHTML = workouts.map((day, i) => `
      <button class="day-toggle" type="button" data-day="${i}" aria-pressed="${i === dayIndex}"
        aria-label="${day.weekday}, ${day.title}${day.optional ? ', по желанию' : ''}${day.footballTime ? ', футбол в ' + day.footballTime : ''}" aria-controls="session exercises">
        <span class="weekday">${day.weekdayShort}</span>
        <strong>${day.title}</strong>
      </button>`).join("") + '<span class="indicator" aria-hidden="true"></span>';
    updateSelection();
  }

  function updateSelection() {
    days.style.setProperty("--selected", dayIndex);
    days.querySelectorAll("[data-day]").forEach((el, i) => {
      el.setAttribute("aria-pressed", String(i === dayIndex));
      if (!today.sunday && i === today.index) el.setAttribute("aria-current", "date");
      else el.removeAttribute("aria-current");
    });
  }

  function renderDay(workout) {
    const count = session.total(workout);
    const football = workout.footballTime ? `<span class="football-time">${icon("ball")}Футбол в ${workout.footballTime}</span>` : "";
    const recovery = workout.recovery;
    const recoveryAction = recovery && (workout.short ? "Вернуть полный план" :
      "Оставить " + labelSets(recovery.sets.reduce((total,n) => total+n, 0)));
    const label = dayIndex === today.index ? (today.sunday ? "Завтра" : "Сегодня") : "";
    return `<article class="workout ${workout.id}${workout.short ? " short" : ""}" aria-labelledby="day-title">
      <div class="hero-art" aria-hidden="true">
        <img fetchpriority="high" src="assets/covers/${workout.id}.webp" width="1774" height="887" alt="">
      </div>
      <div class="hero-copy wrap">
        <p class="session-day">
          ${label ? `<span>${label}</span>` : ""}${workout.weekday}${workout.optional ? " · По желанию" : ", " + workout.time}
        </p>
        <h1 id="day-title">${workout.title}</h1>
        <div class="workout-meta">
          <span>${workout.short ? icon("bolt")+"Короткий план" : icon("clock")+workout.duration}</span>
          <span>${icon("weight")}${workout.exercises.length} упражнения</span>
          <span>${icon("stack")}${labelSets(count)}</span>
        </div>
        <div class="hero-actions">
          <button type="button" class="primary" data-start aria-haspopup="dialog"></button>
          ${football}
        </div>
      </div>
    </article>
    ${today.sunday && dayIndex === 0 ? `<p class="notice wrap">${icon("calendar")}Сегодня отдых. Здесь план на понедельник.</p>` : ""}
    ${recovery ? `<div class="notice recovery wrap">
      ${icon("ball")}<div><span>${escapeHtml(workout.short ? recovery.short : recovery.hint)}</span>
      <button type="button" data-length>${recoveryAction} ${icon(workout.short ? "undo" : "arrow")}</button></div>
    </div>` : ""}`;
  }

  function thumbnail(item) {
    return window.MovementGuide?.preview?.(item.id) || icon("weight");
  }

  function renderExercises(workout) {
    list.classList.toggle("cards", layout === "cards");
    list.classList.toggle("three", workout.exercises.length === 3);
    list.style.setProperty("--count", workout.exercises.length);
    list.innerHTML = workout.exercises.map((item, i) => {
      const [reps, side] = item.reps.split(" на ");
      const name = escapeHtml(item.name);
      return `<li class="exercise" style="--order:${i}">
        <h3>
          <button type="button" class="exercise-toggle" data-exercise="${i}" aria-expanded="false"
            aria-controls="detail-${i}" aria-label="${i+1}. ${name}. ${item.sets} × ${item.reps}. Отдых ${item.rest}">
            <span class="order" aria-hidden="true">${pad(i + 1)}</span>
            <span class="thumbnail" aria-hidden="true">${thumbnail(item)}</span>
            <span class="exercise-label">
              <span class="exercise-name">${name}</span>
              <span class="cue">${escapeHtml(item.cue)}</span>
            </span>
            <span class="prescription">
              <span class="sets">
                <span>${item.sets} <b>×</b> ${reps}</span>
                ${side ? `<small>на ${side}</small>` : ""}
              </span>
              <span class="rest">${icon("timer")}${item.rest}</span>
            </span>
            <span class="open-item">${icon("down")}</span>
          </button>
        </h3>
        <div class="fold" id="detail-${i}" aria-hidden="true" inert><div class="fold-in"></div></div>
      </li>`;
    }).join("");
  }

  function syncProgress() {
    const day = selected();
    const total = session.total(day);
    const done = session.completed(day);
    const complete = done === total;
    const action = $("[data-start]");
    action.innerHTML = icon(complete ? "check" : "play") + (complete ? "Итоги тренировки" : done ? "Продолжить тренировку" : "Начать тренировку");
    $(".day-progress").hidden = !done;
    const lengthButton = $("[data-length]");
    if (lengthButton) lengthButton.hidden = done > 0;
    $("#progress-copy").textContent = `${done} из ${total} подходов${complete ? " выполнено" : ""}`;
    $(".track i").style.transform = `scaleX(${done/total})`;
    list.querySelectorAll(".exercise-toggle").forEach((toggle, i) => {
      const item = day.exercises[i];
      const n = session.done(item);
      toggle.classList.toggle("completed", n === item.sets);
      $(".order", toggle).innerHTML = n === item.sets ? icon("check") : pad(i+1);
      toggle.setAttribute("aria-label", `${i+1}. ${item.name}. ${item.sets} × ${item.reps}. Отдых ${item.rest}${n ? ". Выполнено подходов: "+n : ""}`);
    });
  }

  function rules(bodyweight = false) {
    const tips = bodyweight
      ? `<li><b>Разминка.</b> Немного походи. Затем попробуй каждое движение медленно, в комфортной амплитуде.</li>
        <li><b>Свой вес.</b> Начни с нижней границы повторов или времени. Дыши ровно и заканчивай подход, пока можешь удерживать положение.</li>
        <li><b>Прогресс.</b> Когда все подходы даются уверенно, добавь один повтор или пару секунд в пределах диапазона.</li>`
      : `<li><b>Разминка.</b> Начни с 5–10 минут лёгкой ходьбы. Перед первым тяжёлым упражнением сделай 2–3 разминочных подхода с постепенным увеличением веса. Они не входят в рабочие подходы.</li>
        <li><b>Рабочий вес.</b> Оставляй в запасе 2–3 повтора с хорошей техникой.</li>
        <li><b>Прибавка.</b> Если достиг верхней границы повторов во всех подходах с тем же запасом, в следующий раз можно немного увеличить вес.</li>`;
    return `<ul>${tips}<li><b>Самочувствие.</b> При боли остановись. Не пытайся выполнить все повторы через боль.</li></ul>`;
  }

  function renderTechnique(item) {
    return `<section class="instructions" aria-label="Техника">
      <h4>Как выполнять</h4>
      <ol class="technique-list">${item.technique.slice(0, 3).map(([label, note], i) =>
        `<li><span class="step-number">${i+1}</span><div><strong>${label}</strong><p>${escapeHtml(note)}</p></div></li>`
      ).join("")}</ol>
      <p class="caution">${icon("info")}<span>${escapeHtml(item.technique[3][1])}</span></p>
    </section>`;
  }

  // Both the expanded row and the training view use the same guide and instructions.
  function detail(item, player = false) {
    return `<div class="exercise-content">
      <div class="visual">
        <div class="segments media-modes" role="group" aria-label="Показ упражнения" ${item.image ? "" : "hidden"}>
          <button type="button" data-mode="motion" aria-pressed="true">${icon("move")}Движение</button>
          <button type="button" data-mode="photo" aria-pressed="false">${icon("photo")}Мой зал</button>
        </div>
        <div class="guide"></div>
      </div>
      <div class="technique">
        ${renderTechnique(item)}
        ${player ? "" : `<button class="secondary start-here" type="button" data-here aria-haspopup="dialog">Начать отсюда ${icon("arrow")}</button>`}
      </div>
    </div>`;
  }

  function attachGuide(container, item) {
    const media = $(".guide", container);
    const tabs = $(".media-modes", container);
    let mode = "motion";
    let guide;
    function show(nextMode) {
      guide?.destroy();
      mode = nextMode;
      tabs.querySelectorAll("button").forEach(el => el.setAttribute("aria-pressed", String(el.dataset.mode === mode)));
      tabs.classList.toggle("photo", mode === "photo");
      if (window.MovementGuide?.supports(item.id)) {
        const steps = container.querySelectorAll(".technique-list li");
        guide = window.MovementGuide.mount(media, item, mode, icon, phase => {
          steps.forEach((step,i) => step.classList.toggle("current-step", i === phase));
        });
      } else {
        tabs.hidden = true;
        media.innerHTML = item.image ? `<a target="_blank" rel="noopener" href="${item.image}"><img class="fallback" src="${item.image}" alt="${escapeHtml(item.imageAlt)}"></a><p>${escapeHtml(item.equipment)}</p>` : "";
      }
    }
    function change(event) {
      const choice = event.target.closest("[data-mode]");
      if (choice && choice.dataset.mode !== mode) show(choice.dataset.mode);
    }
    tabs.addEventListener("click", change);
    show(mode);
    return {
      destroy() {
        guide?.destroy();
        tabs.removeEventListener("click", change);
      },
      hold: fraction => guide?.hold?.(fraction),
    };
  }

  function fold(toggle, panel, open) {
    toggle.setAttribute("aria-expanded", String(open));
    panel.inert = !open;
    panel.setAttribute("aria-hidden", String(!open));
    panel.classList.toggle("opened", open);
  }

  // A native smooth scroll clamps its target before the accordion has grown.
  // Move with the opening panel, and yield immediately to a manual gesture.
  function cancelScroll() {
    cancelAnimationFrame(scrollFrame);
  }
  function alignPanel(toggle, above = []) {
    cancelScroll();
    const rect = toggle.getBoundingClientRect();
    if (!above.length && rect.top >= 0 && rect.bottom + 430 <= innerHeight) return;
    const from = window.scrollY;
    const closing = above.reduce((sum, panel) => sum + panel.getBoundingClientRect().height, 0);
    const target = Math.max(0, from + rect.top - closing - 14);
    if (motionPref.matches) return window.scrollTo(0, target);
    let start;
    function move(time) {
      start ??= time;
      const t = Math.min(1, (time - start) / 330);
      window.scrollTo(0, from + (target - from) * (1 - (1-t)**3));
      if (t < 1) scrollFrame = requestAnimationFrame(move);
    }
    scrollFrame = requestAnimationFrame(move);
  }

  function collapse() {
    cancelScroll();
    if (expandedIndex < 0) return;
    const el = list.children[expandedIndex];
    inlineGuide?.destroy();
    inlineGuide = undefined;
    const panel = $(".fold", el);
    fold($(".exercise-toggle", el), panel, false);
    // Let the still frame stay while the panel closes. A rapid reopen replaces it.
    const content = $(".fold-in", panel);
    const old = content.firstElementChild;
    if (old) window.setTimeout(() => { if (panel.inert && old === content.firstElementChild) old.remove(); }, motionPref.matches ? 0 : 320);
    expandedIndex = -1;
  }

  function revealRow(index, focus = false) {
    const el = list.children[index];
    if (!el) return;
    const toggle = $(".exercise-toggle", el);
    const isOpen = expandedIndex === index;
    collapse();
    if (isOpen) return;
    const item = selected().exercises[index];
    const panel = $(".fold", el);
    const inner = $(".fold-in", panel);
    inner.innerHTML = detail(item);
    inlineGuide = attachGuide(inner, item);
    expandedIndex = index;
    fold(toggle, panel, true);
    if (focus) toggle.focus({preventScroll:true});
    const above = [...list.children].slice(0, index).map(row => $(".fold", row))
      .filter(p => p.getBoundingClientRect().height > 0);
    alignPanel(toggle, above);
  }

  function updateLayout() {
    list.classList.toggle("cards", layout === "cards");
    document.querySelectorAll("[data-view]").forEach(el => el.setAttribute("aria-pressed", String(el.dataset.view === layout)));
    list.querySelectorAll(".exercise-toggle").forEach((el, i) => {
      if (layout === "cards") {
        el.removeAttribute("aria-expanded");
        el.removeAttribute("aria-controls");
        el.setAttribute("aria-haspopup", "dialog");
      } else {
        el.removeAttribute("aria-haspopup");
        el.setAttribute("aria-expanded", "false");
        el.setAttribute("aria-controls", "detail-" + i);
      }
    });
  }

  function renderPlan() {
    const workout = selected();
    updateSelection();
    const old = $(".hero-art img");
    if (old && !motionPref.matches) old.style.objectPosition = getComputedStyle(old).objectPosition;
    $("#session").innerHTML = renderDay(workout);
    if (old && !motionPref.matches) {
      old.className = "outgoing";
      $(".hero-art").append(old);
      old.addEventListener("animationend", () => old.remove(), {once:true});
    }
    $("#exercise-count").textContent = workout.exercises.length;
    renderExercises(workout);
    updateLayout();
    syncProgress();
    $("#training-note").innerHTML = icon("bolt") + `<span>${escapeHtml(workout.note)}</span>`;
    $("#rule-title").textContent = workout.bodyweight ? "Разминка и нагрузка" : "Разминка и рабочий вес";
    $("#rules").innerHTML = rules(workout.bodyweight);
    announce(`${workout.weekday}. ${workout.title}.${workout.optional ? " По желанию." : ""}`);
  }

  function changeDay(day, focus = false) {
    if (!workouts[day]) return;
    if (day !== dayIndex) {
      collapse();
      lastMarked = null;
      dayIndex = day;
      renderPlan();
    }
    if (focus) $(`[data-day="${day}"]`).focus({preventScroll:true});
  }

  function bindNavigation() {
    for (const event of ["pointerdown", "touchstart", "wheel", "keydown"]) {
      window.addEventListener(event, cancelScroll, {passive:true, capture:true});
    }
    days.addEventListener("click", event => {
      const choice = event.target.closest("[data-day]");
      if (choice) changeDay(Number(choice.dataset.day));
    });
    days.addEventListener("keydown", event => {
      const delta = {ArrowLeft:-1, ArrowRight:1}[event.key];
      if (!delta) return;
      event.preventDefault();
      changeDay((dayIndex + delta + workouts.length) % workouts.length, true);
    });
    $(".brand").addEventListener("click", () => changeDay(today.index));
    $(".layout").addEventListener("click", event => {
      const choice = event.target.closest("[data-view]");
      if (!choice || layout === choice.dataset.view) return;
      collapse();
      layout = choice.dataset.view;
      updateLayout();
    });
    list.addEventListener("click", e => {
      const toggle = e.target.closest("[data-exercise]");
      if (toggle) {
        const i = Number(toggle.dataset.exercise);
        if (layout === "cards") showExercise(i);
        else revealRow(i);
      }
      if (e.target.closest("[data-here]")) showExercise(expandedIndex);
    });
    list.addEventListener("keydown", e => {
      if (expandedIndex < 0 || e.altKey || e.ctrlKey || e.metaKey || e.target.matches("input")) return;
      if (e.key === "Escape") {
        $(".exercise-toggle", list.children[expandedIndex]).focus();
        collapse();
      }
      const delta = {ArrowLeft:-1, ArrowRight:1}[e.key];
      if (delta) {
        e.preventDefault();
        revealRow(expandedIndex + delta, true);
      }
    });
    const showRules = $("#show-rules");
    showRules.addEventListener("click", () => {
      const open = showRules.getAttribute("aria-expanded") !== "true";
      fold(showRules, $("#rule-panel"), open);
      if (open) alignPanel(showRules);
    });
    $(".about").addEventListener("click", () => {
      $("#about-dialog").showModal();
      $("#about-dialog .sheet-scroll").scrollTop = 0;
    });
    $("#schedule").innerHTML = workouts.map((day, i) =>
      `<button type="button" data-pick="${i}"><span>${day.weekday}</span><b>${day.title}</b><small>${day.footballTime ? "Футбол в " + day.footballTime : day.optional ? "По желанию" : day.duration}</small>${icon("next")}</button>`
    ).join("");
    $("#schedule").addEventListener("click", e => {
      const hit = e.target.closest("[data-pick]");
      if (!hit) return;
      $("#about-dialog").close();
      changeDay(+hit.dataset.pick, true);
    });
    $("#about-rules").innerHTML = rules();
    $("[data-reset]").addEventListener("click", () => {
      $("#reset-note").textContent = `${selected().weekday}, ${selected().title.toLowerCase()}. Сбросятся только отметки и отдых этой тренировки.`;
      $("#reset-dialog").showModal();
    });
    $("#clear-sets").addEventListener("click", () => {
      session.reset(selected());
      lastMarked = null;
      $("#reset-dialog").close();
      syncProgress();
      announce("Отметки сброшены");
      $("[data-start]").focus({preventScroll:true});
    });
  }

  function stopTimers() {
    clearInterval(timer);
    timer = undefined;
    holdEnd = 0;
  }

  function exerciseStats(item) {
    const [reps, side] = item.reps.split(" на ");
    const target = side ? "На " + side.split(" ").at(-1) : "Повторы";
    const caption = (full, compact) => `<small class="wide-label">${full}</small><small class="short-label">${compact}</small>`;
    return `<div class="exercise-stats">
      <span>${icon("stack")}<b>${item.sets}</b>${caption(plural(item.sets, ["подход","подхода","подходов"]), "Подходы")}</span>
      <span>${icon("weight")}<b>${reps}</b>${caption(side ? "на " + side : "повторов", target)}</span>
      <span>${icon("timer")}<b>${item.rest}</b><small>Отдых</small></span>
    </div>`;
  }

  function showExercise(index) {
    const day = selected();
    const item = day.exercises[index];
    if (!item) return;
    const opening = !sheet.open;
    if (opening) {
      cancelScroll();
      inlineGuide?.destroy();
      inlineGuide = undefined;
      lastMarked = null;
    }
    $("#session-announce").textContent = "";
    playerGuide?.destroy();
    stopTimers();
    heldSides = 0;
    itemIndex = index;
    const scroll = $("#exercise-body");
    sheet.classList.remove("summary");
    $("#item-index").innerHTML = `<b>${day.title}</b><span>Упражнение ${index+1} из ${day.exercises.length}</span>`;
    const first = day.bodyweight ? "Начни с лёгкой разминки." : "Сначала разомнись. Сделай 2–3 лёгких подхода с постепенным увеличением веса.";
    const oneSide = item.reps.includes(" на ");
    scroll.innerHTML = `<div class="player-info">
      <h2 id="item-name" tabindex="-1">${escapeHtml(item.name)}</h2>
      ${exerciseStats(item)}
      ${oneSide ? '<p class="side-hint">Один подход — обе стороны. Отдыхай после второй.</p>' : ""}
      ${index === 0 && !session.done(item) ? `<p class="warmup">${icon("bolt")}${first}</p>` : ""}
      ${detail(item, true)}
    </div>`;
    if (opening) sheet.showModal();
    playerGuide = attachGuide(scroll, item);
    scroll.scrollTop = 0;
    renderControls();
    $("#item-name").focus({preventScroll:true});
  }

  function finish() {
    const day = selected();
    if (session.next(day) !== -1) return;
    if (!day.exercises.includes(lastMarked)) lastMarked = null;
    inlineGuide?.destroy();
    inlineGuide = undefined;
    playerGuide?.destroy();
    playerGuide = undefined;
    stopTimers();
    sheet.classList.add("summary");
    $("#item-index").textContent = day.weekday + " · " + day.title;
    $("#position").replaceChildren();
    $("#exercise-body").innerHTML = `<div class="result">
      <span class="finish-icon">${icon("check")}</span>
      <h2 tabindex="-1" id="item-name">Тренировка завершена</h2>
      <p>Все ${labelSets(session.total(day))} выполнены</p>
      <ul>${day.exercises.map((x,i)=>`<li><button type="button" data-review="${i}">${icon("check")}<span>${escapeHtml(x.name)}</span><b>${x.sets}/${x.sets}</b>${icon("next")}</button></li>`).join("")}</ul>
    </div>`;
    controls.innerHTML = `<div class="control-row">
      ${lastMarked ? button("undo", "Отменить последний подход", "round", icon("undo")) : ""}
      ${button("close", "К плану", "primary", "К плану" + icon("arrow"))}
    </div>`;
    if (!sheet.open) sheet.showModal();
    $("#exercise-body").scrollTop = 0;
    $("#item-name").focus({preventScroll:true});
    announce("Все подходы выполнены");
  }

  function holdTools() {
    if (holdEnd) {
      return `<div class="hold-tools"><span>${heldSides ? "Вторая" : "Первая"} сторона</span>
        <b role="timer" id="countdown">${formatTime(holdLength)}</b>${button("cancel-hold","Остановить отсчёт","quiet","Остановить")}</div>`;
    }
    if (heldSides === 2) return `<div class="hold-tools">Обе стороны готовы ${button("repeat-hold","Повторить отсчёт","quiet","Повторить")}</div>`;
    return `<div class="hold-tools">
      <div class="segments" role="group" aria-label="Время на сторону">${[15,20].map(n=>`<button type="button" data-duration="${n}" aria-pressed="${holdLength===n}">${n} с</button>`).join("")}</div>
      ${button("hold","Начать отсчёт для " + (heldSides ? "второй" : "первой") + " стороны","secondary",icon("timer")+(heldSides ? "Вторая сторона" : "Первая сторона"))}</div>`;
  }

  function tick() {
    const item = current();
    const seconds = holdEnd ? Math.max(0, Math.ceil((holdEnd - Date.now()) / 1000)) : session.remaining(item);
    const clock = $("#countdown");
    if (!clock || !sheet.open) return stopTimers();
    if (holdEnd && seconds) playerGuide?.hold(1 - seconds / holdLength);
    if (seconds) {
      const text = formatTime(seconds);
      if (clock.textContent !== text) clock.textContent = text;
      return;
    }
    const isHold = Boolean(holdEnd);
    if (isHold) {
      heldSides += 1;
      playerGuide?.hold(null);
    }
    stopTimers();
    if (!isHold) session.changeRest(item);
    renderControls();
    announce(isHold ? (heldSides === 1 ? "Смени сторону" : "Удержание закончено") : "Отдых закончен");
  }

  function renderControls() {
    const focused = controls.contains(document.activeElement);
    const day = selected(), item = current();
    const count = session.done(item);
    const rest = session.remaining(item);
    const next = session.next(day, itemIndex + 1);
    const complete = count === item.sets;
    clearInterval(timer);
    $("#position").innerHTML = day.exercises.map((x, i) => {
      const cls = session.done(x) === x.sets ? "done" : i === itemIndex ? "here" : "";
      return `<i class="${cls}"></i>`;
    }).join("");
    const setStatus = `<div class="set-status">
      <div class="set-label">${Array.from({length:item.sets},(_,j)=>`<i class="${j<count?"done":""}"></i>`).join("")} ${count} из ${item.sets} ${item.sets === 1 ? "подхода" : "подходов"}</div>
      ${count ? button("undo", "Отменить подход", "quiet", icon("undo")+"Отменить") : ""}
    </div>`;
    const prevBtn = `<button class="round" type="button" data-action="prev" aria-label="Предыдущее упражнение" ${itemIndex === 0 ? "disabled" : ""}>${icon("prev")}</button>`;
    const nextBtn = `<button class="round" type="button" data-action="next" aria-label="Следующее упражнение" ${itemIndex+1 === day.exercises.length ? "disabled" : ""}>${icon("next")}</button>`;
    const submit = complete ? (next === -1 ? "К итогам" : "Дальше") : "Готово · подход " + (count+1);
    if (rest) {
      controls.innerHTML = setStatus + `<div class="control-row resting">
        <span class="time-label">Отдых <b role="timer" id="countdown">${formatTime(rest)}</b></span>
        ${button("extend", "Добавить 15 секунд отдыха", "secondary", "+15 с")}
        ${button("skip","Пропустить отдых","secondary","Пропустить" + icon("next-track"))}
      </div>`;
    } else {
      controls.innerHTML = setStatus + (item.hold && !complete ? holdTools() : "") + `<div class="control-row">
        ${prevBtn}${button(complete?"advance":"done", submit,"primary",icon(complete?"arrow":"check")+submit)}${nextBtn}
      </div>`;
    }
    if (holdEnd) {
      for (const el of controls.querySelectorAll('button:not([data-action="cancel-hold"])')) el.disabled = true;
    }
    if (rest || holdEnd) timer = setInterval(tick, 200);
    if (focused) {
      const nextAction = holdEnd ? "cancel-hold" : rest ? "skip" : heldSides === 1 ? "hold" : null;
      const button = nextAction ? $('[data-action="' + nextAction + '"]', controls) : $(".primary", controls);
      button?.focus({preventScroll:true});
    }
  }

  function handlePlayerClick(event) {
    const b = event.target.closest("button");
    if (!b || b.disabled) return;
    if (b.hasAttribute("data-review")) return showExercise(+b.dataset.review);
    if (b.hasAttribute("data-duration")) {
      holdLength = +b.dataset.duration;
      renderControls();
      $(`[data-duration="${holdLength}"]`, controls).focus({preventScroll:true});
      return;
    }
    const action = b.dataset.action;
    const day = selected(), item = current();
    if (action === "prev") return showExercise(itemIndex-1);
    if (action === "next") return showExercise(itemIndex+1);
    if (action === "close") return closeDialog(sheet);
    if (action === "advance") {
      const next = session.next(day, itemIndex+1);
      return next < 0 ? finish() : showExercise(next);
    }
    if (action === "undo") {
      const target = sheet.classList.contains("summary") ? lastMarked : item;
      if (!target) return;
      session.undo(target);
      lastMarked = null;
      heldSides = 0;
      stopTimers();
      syncProgress();
      if (sheet.classList.contains("summary")) showExercise(day.exercises.indexOf(target));
      else renderControls();
      announce("Отметка снята");
      return;
    }
    if (action === "done") {
      stopTimers();
      heldSides = 0;
      session.mark(day, item);
      lastMarked = item;
      syncProgress();
      if (session.next(day) < 0) return finish();
      announce(`Подход выполнен. Отдых ${session.remaining(item)} секунд.`);
    } else if (action === "extend") {
      session.changeRest(item, 15);
      tick();
      return;
    } else if (action === "skip") {
      session.changeRest(item);
      if (session.done(item) === item.sets) return showExercise(session.next(day, itemIndex+1));
    } else if (action === "hold") {
      holdEnd = Date.now() + holdLength * 1000;
      playerGuide?.hold(0);
      announce(heldSides ? "Вторая сторона" : "Первая сторона");
    } else if (action === "cancel-hold") {
      playerGuide?.hold(null);
      stopTimers();
      announce("Отсчёт остановлен");
    } else if (action === "repeat-hold") heldSides = 0;
    else return;
    renderControls();
  }

  function closeDialog(dialog) {
    if (!dialog.open || dialog.classList.contains("closing")) return;
    if (motionPref.matches) return dialog.close();
    dialog.classList.add("closing");
    const animation = dialog.getAnimations().find(a => a.animationName === "close-sheet");
    const close = () => {
      if (!dialog.classList.contains("closing")) return;
      dialog.classList.remove("closing");
      dialog.close();
    };
    if (animation) animation.finished.then(close, close);
    else close();
  }

  function bindViewer() {
    $("#session").addEventListener("click", e => {
      if (e.target.closest("[data-length]")) {
        collapse();
        session.switchLength(workouts[dayIndex]);
        renderPlan();
        $("[data-length]").focus({ preventScroll: true });
        const workout = selected();
        announce(`${workout.short ? "Короткий" : "Полный"} план. ${labelSets(session.total(workout))}.`);
        return;
      }
      if (!e.target.closest("[data-start]")) return;
      const index = session.resume(selected());
      if (index < 0) finish();
      else showExercise(index);
    });
    sheet.addEventListener("click", handlePlayerClick);
    sheet.addEventListener("keydown", event => {
      if (sheet.classList.contains("summary") || holdEnd || session.remaining(current())) return;
      if (event.target.matches("input") || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft") showExercise(itemIndex - 1);
      if (event.key === "ArrowRight") showExercise(itemIndex + 1);
    });
    sheet.addEventListener("close", () => {
      if (sheet.open) return;
      stopTimers();
      $("#session-announce").textContent = "";
      playerGuide?.destroy();
      playerGuide = undefined;
      $("#exercise-body").replaceChildren();
      controls.replaceChildren();
      if (expandedIndex >= 0) {
        const row = list.children[expandedIndex];
        inlineGuide = attachGuide(row, selected().exercises[expandedIndex]);
      }
      refreshDay();
    });
    document.querySelectorAll("dialog").forEach(dialog => {
      $("[data-close]", dialog).addEventListener("click", () => closeDialog(dialog));
      dialog.addEventListener("cancel", e => { e.preventDefault(); closeDialog(dialog); });
      dialog.addEventListener("click", e => {
        if (e.target !== dialog) return;
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(dialog);
      });
    });
  }

  function refreshDay() {
    if (document.hidden || $("dialog[open]")) return;
    const now = scheduleAt(new Date());
    if (now.index === today.index && now.sunday === today.sunday && now.week === today.week) return;
    if (now.week !== today.week) {
      session = create(workouts);
      lastMarked = null;
    }
    collapse();
    today = now;
    dayIndex = today.index;
    renderPlan();
  }

  renderDays();
  bindNavigation();
  bindViewer();
  renderPlan();
  document.addEventListener("visibilitychange", () => {
    refreshDay();
    if (!document.hidden && sheet.open && $("#countdown")) tick();
  });
  window.addEventListener("pageshow", refreshDay);
  // Load the small remaining covers only after today's workout is ready.
  window.addEventListener("load", () => {
    if (navigator.connection?.saveData) return;
    for (const day of workouts) {
      if (day.id === selected().id) continue;
      const photo = new Image();
      photo.fetchPriority = "low";
      photo.src = "assets/covers/" + day.id + ".webp";
    }
  }, { once: true });
})();

/**
 * مساعد الخدمات v6 — «مركز الأنشطة»: كل الأنشطة الثمانية في مكان واحد.
 *
 * الفكرة (بتوجيه محمد): الأنشطة كلها معروضة معًا في أول شاشة، وكل نشاط
 * يضم كل ما يخصه في مكان واحد. مثال: «الاستيراد والتصدير والعبور» يفتح
 * مساحة واحدة فيها الاستيراد والفسح، التصدير، العبور والدخول والخروج،
 * ورخص المزاولة، ثم يختار المستفيد خطوة بخطوة:
 * نشاط ← فئة ← تصنيف وسيط (عند الحاجة) ← خدمة ← إجراء فرعي ←
 * الشروط والرسوم والأهلية والتقديم.
 *
 * الشجرة والتصنيفات من activity-tree.js (مستخرجة من v5 المُدققة):
 * مجموع عدّادات الأنشطة = 463 وكل خدمة تظهر مرة واحدة في نشاطها.
 * البحث بالاسم مسار ثانوي سريع يصل لأي خدمة، و«تصفح كل الخدمات» احتياطي.
 *
 * القاعدة الموحدة يمين/يسار (بتوجيه محمد): المستطيل اليمين ثابت مكانه
 * ودوره دائمًا = المستوى قبل الأخير/الأب، خياراته ظاهرة والمختار مضلّل
 * وقابل للتبديل؛ والمستطيل اليسار ثابت = المستوى الأحدث/الأخير المفتوح
 * من اختيار اليمين. شرائح المسار تبدأ من اليمين وتتقدم يسارًا حتى
 * الخدمة وما بعدها. فعند اختيار خدمة: الخدمة يمينًا وإجراءاتها يسارًا،
 * وعند اختيار إجراء فرعي ينتقل مستوى الإجراءات نفسه إلى اليمين
 * (مضلّلًا وقابلًا للتبديل) وتفتح تفاصيل الإجراء يسارًا.
 */
(function () {
  "use strict";

  const data = window.NAAMA_DATA;
  const tree = window.NaamaActivityTree;
  const app = document.getElementById("finder-app");
  if (!data || !tree || !app) return;

  const { createElement, safeUrl, urlOrPlatform } = window.NaamaDom;
  const { describeFee, questionsFor } = window.NaamaEligibility;
  const services = data.services.filter((s) => s.published);
  const searchIndex = window.NaamaSearch.createIndex(services);
  const stageLabels = data.licenseStages || {};

  /* ---------- بناء الشجرة: نشاط ← فئة ← خدمات ---------- */
  const activities = tree.ACTIVITY_DOMAINS.map((dom) => ({
    ...dom,
    categories: dom.subGroups.map((sub) => ({ ...sub, services: [] })),
  }));
  const activityById = new Map(activities.map((a) => [a.id, a]));
  const servicePlace = new Map(); // serviceId -> {activity, category}
  for (const service of services) {
    const { domainId, subId } = tree.classifyService(service);
    const activity = activityById.get(domainId);
    const category = activity.categories.find((c) => c.id === subId);
    category.services.push(service);
    servicePlace.set(service.id, { activity, category });
  }
  for (const activity of activities) {
    activity.categories = activity.categories.filter((c) => c.services.length);
    activity.count = activity.categories.reduce((n, c) => n + c.services.length, 0);
    for (const category of activity.categories) {
      category.services.sort((a, b) => a.name.localeCompare(b.name, "ar"));
    }
  }

  const ACTIVITY_ICONS = {
    "act-import-export": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z"/>',
    "act-projects": '<path d="M4 21V10l5 3v-3l5 3V6h6v15Z"/><path d="M2.5 21h19"/>',
    "act-water": '<path d="M12 3c3 3.5 6 7 6 11a6 6 0 1 1-12 0c0-4 3-7.5 6-11Z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
    "act-farms": '<path d="M12 21v-8"/><path d="M12 13c0-3.5-2.5-5.5-7-5.5 0 4 2.5 6 7 5.5Z"/><path d="M12 11c0-3.5 2.5-5.5 7-5.5 0 4-2.5 6-7 5.5Z"/>',
    "act-livestock": '<circle cx="7" cy="8" r="2"/><circle cx="12" cy="5.5" r="2"/><circle cx="17" cy="8" r="2"/><path d="M12 11c3.2 0 5.5 2.4 5.5 5 0 1.8-1.4 3-3.2 3-1 0-1.5-.4-2.3-.4s-1.3.4-2.3.4c-1.8 0-3.2-1.2-3.2-3 0-2.6 2.3-5 5.5-5Z"/>',
    "act-fisheries": '<path d="M3 12c3-4 7-6 11-6 3 0 5 2 7 6-2 4-4 6-7 6-4 0-8-2-11-6Z"/><circle cx="16.5" cy="11" r=".9" fill="currentColor"/><path d="M3 12 2 8m1 4-1 4"/>',
    "act-env": '<path d="M5 19C5 10 11 4.5 20 4c.5 9-5 15-14 15"/><path d="M5 19c2-5 5.5-8.5 10-11"/>',
    "act-support": '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M15 9.2c-.7-.9-1.8-1.3-3-1.3-1.7 0-3 .9-3 2.1 0 2.9 6 1.6 6 4 0 1.2-1.3 2.1-3 2.1-1.2 0-2.3-.5-3-1.4"/>',
  };

  /* ---------- الحالة ---------- */
  const state = {
    view: "home", // home | activity | search | browse | service
    serviceId: null, // الخدمة المفتوحة: رئيسية يمينًا وإجراءاتها يسارًا
    serviceOrigin: null, // الشاشة التي فُتحت منها الخدمة للرجوع إليها كما كانت
    servicePhase: "actions", // actions: خدمة يمينًا/إجراءات يسارًا | detail: إجراءات يمينًا/تفاصيل يسارًا
    selectedStage: null, // نوع الترخيص المختار داخل الخدمة المفتوحة
    selectedActionKey: null, // مفتاح الإجراء المختار «النوع|الإجراء» (لا id للإجراءات في البيانات، والمفتاح فريد لكل 847)
    focusDetail: false, // تركيز وانتقال هادئ عند فتح تفاصيل الإجراء يسارًا
    actionsQuery: "", // بحث سريع داخل إجراءات الخدمة المفتوحة
    activityId: null,
    categoryId: null,
    typeId: null, // التصنيف الوسيط المختار
    query: "",
    resultsQuery: "", // بحث سريع داخل قائمة النتائج الحية فقط
    resultsScope: null, // نطاق الاختيارات الذي يخصه البحث السريع
    browseActivityId: "all",
    shown: 30,
    showResultsMobile: false,
  };

  const $ = (sel) => document.querySelector(sel);
  const el = createElement;

  function toast(message) {
    const node = $("#toast");
    node.textContent = message;
    node.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { node.hidden = true; }, 3200);
  }

  function currentActivity() { return activityById.get(state.activityId) || null; }
  function currentCategory() {
    const activity = currentActivity();
    return activity ? activity.categories.find((c) => c.id === state.categoryId) || null : null;
  }
  function typeGroups(category) {
    const config = tree.classificationForSub(category.id);
    if (!config) return null;
    return config.types
      .map((type) => ({
        type,
        services: category.services.filter((s) => tree.classifySubGroup(category.id, s) === type.id),
      }))
      .filter((g) => g.services.length);
  }
  /** الخدمات المتبقية حسب الاختيارات الحالية داخل النشاط. */
  function remainingServices() {
    const activity = currentActivity();
    if (!activity) return services;
    const category = currentCategory();
    if (!category) return activity.categories.flatMap((c) => c.services);
    if (!state.typeId || state.typeId === "__all__") return category.services;
    return category.services.filter((s) => tree.classifySubGroup(category.id, s) === state.typeId);
  }
  function publishedActions(service) {
    return (service.actions || []).filter((a) => a.published);
  }

  /* ---------- مكوّنات مشتركة ---------- */
  function resultRow(service, why) {
    const row = el("button", "f-result-row");
    row.type = "button";
    row.dataset.serviceId = service.id;
    const main = el("span", "f-result-main");
    main.append(el("span", "f-result-name", service.name));
    if (why) main.append(el("span", "f-result-why", why));
    row.append(main);
    const actions = publishedActions(service);
    if (actions.length > 1) {
      row.append(el("span", "f-result-actions-badge", `${actions.length} إجراءات فرعية`));
    }
    row.append(el("span", "f-result-pick", "اختيار ←"));
    row.addEventListener("click", () => openService(service));
    return row;
  }

  /** تطبيع عربي خفيف للبحث السريع: همزات وتاء مربوطة وألف مقصورة وتشكيل. */
  function normalizeArabic(text) {
    return String(text || "")
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[إأآا]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/ء/g, "")
      .toLowerCase()
      .trim();
  }
  function matchesResultsQuery(service, query) {
    const tokens = normalizeArabic(query).split(/\s+/).filter(Boolean);
    if (!tokens.length) return true;
    const place = servicePlace.get(service.id);
    const haystack = normalizeArabic([
      service.name,
      place ? place.activity.title : "",
      place ? place.category.title : "",
      service.category || "",
      service.sector || "",
    ].join(" "));
    return tokens.every((token) => haystack.includes(token));
  }

  function resultsPanel(list, label, options) {
    const quickSearch = Boolean(options && options.quickSearch);
    const panel = el("section", "f-results" + (options && options.pinned ? " f-results-pinned" : ""));
    panel.setAttribute("aria-label", "الخدمات المتبقية");
    const head = el("div", "f-results-head");
    const countNode = el("span", "f-results-count", String(list.length));
    const labelNode = el("span", "f-results-label", label);
    labelNode.setAttribute("aria-live", "polite");
    head.append(countNode, labelNode);
    panel.append(head);

    const body = el("div", "f-results-body");
    let searchInput = null;
    let clearBtn = null;

    const filteredList = () => quickSearch && state.resultsQuery.trim()
      ? list.filter((service) => matchesResultsQuery(service, state.resultsQuery))
      : list;

    const updateHead = (filtered) => {
      if (quickSearch && state.resultsQuery.trim()) {
        countNode.textContent = `${filtered.length} من ${list.length}`;
        labelNode.textContent = label;
      } else {
        countNode.textContent = String(list.length);
        labelNode.textContent = label;
      }
      if (clearBtn) clearBtn.hidden = !state.resultsQuery;
    };

    const buildBody = () => {
      const filtered = filteredList();
      updateHead(filtered);
      body.replaceChildren();
      if (!filtered.length) {
        const empty = el("div", "f-empty");
        if (quickSearch && state.resultsQuery.trim()) {
          empty.append(
            el("strong", null, `لا نتائج عن «${state.resultsQuery.trim()}»`),
            el("span", null, "لا توجد خدمة بهذا الاسم داخل اختياراتك الحالية. جرّب كلمة أخرى أو امسح البحث."),
          );
          const actions = el("div", "f-empty-actions");
          const clear = el("button", "f-ghost-btn", "مسح البحث");
          clear.type = "button";
          clear.addEventListener("click", () => {
            state.resultsQuery = "";
            state.shown = 30;
            if (searchInput) searchInput.value = "";
            buildBody();
            if (searchInput) searchInput.focus();
          });
          actions.append(clear);
          empty.append(actions);
        } else {
          empty.append(
            el("strong", null, "لا توجد خدمات مطابقة"),
            el("span", null, "جرّب تغيير اختيارك أو ابحث باسم الخدمة."),
          );
        }
        body.append(empty);
        return;
      }
      const listNode = el("div", "f-results-list");
      const visible = filtered.slice(0, state.shown);
      for (const service of visible) {
        const place = servicePlace.get(service.id);
        listNode.append(resultRow(service, place ? `${place.activity.title} ← ${place.category.title}` : service.category));
      }
      body.append(listNode);
      if (filtered.length > visible.length) {
        const more = el("div", "f-results-more");
        const btn = el("button", "f-ghost-btn", `عرض المزيد (${filtered.length - visible.length} خدمة أخرى)`);
        btn.type = "button";
        btn.addEventListener("click", () => { state.shown += 40; buildBody(); });
        more.append(btn);
        body.append(more);
      }
    };

    if (quickSearch) {
      const searchWrap = el("div", "f-results-search");
      searchWrap.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
      searchInput = el("input");
      searchInput.type = "search";
      searchInput.className = "f-results-search-input";
      searchInput.placeholder = "بحث سريع في هذه الخدمات…";
      searchInput.setAttribute("aria-label", "بحث سريع في الخدمات المعروضة حاليًا");
      searchInput.value = state.resultsQuery;
      clearBtn = el("button", "f-results-search-clear", "×");
      clearBtn.type = "button";
      clearBtn.setAttribute("aria-label", "مسح البحث السريع");
      clearBtn.hidden = !state.resultsQuery;
      // تحديث القائمة والعدّاد فقط دون إعادة رسم الصفحة، حتى لا يضيع التركيز أو موضع الكتابة.
      searchInput.addEventListener("input", () => {
        state.resultsQuery = searchInput.value;
        state.shown = 30;
        buildBody();
      });
      clearBtn.addEventListener("click", () => {
        state.resultsQuery = "";
        state.shown = 30;
        searchInput.value = "";
        buildBody();
        searchInput.focus();
      });
      searchWrap.append(searchInput, clearBtn);
      panel.append(searchWrap);
    }

    panel.append(body);
    buildBody();
    return panel;
  }

  function chipsRow() {
    // شرائح المسار تبدأ من اليمين (أول اختيار) وتتقدم يسارًا حتى الخدمة
    // والإجراء الفرعي، بأسهم بينها توضح اتجاه التقدم. حذف أي شريحة يرجع
    // بالمستفيد إلى ما قبل ذلك المستوى مباشرة وبقية المسار كما هو.
    const wrap = el("div", "f-chips");
    wrap.setAttribute("aria-label", "مسار اختياراتك");
    const activity = currentActivity();
    let first = true;
    const addChip = (label, title, onRemove, extraClass) => {
      if (first) {
        wrap.append(el("span", "f-chips-label", "المسار:"));
        first = false;
      } else {
        const sep = el("span", "f-chip-sep", "←");
        sep.setAttribute("aria-hidden", "true");
        wrap.append(sep);
      }
      const chip = el("button", "f-chip" + (extraClass ? " " + extraClass : ""));
      chip.type = "button";
      chip.title = title;
      chip.append(el("span", "f-chip-label", label), el("span", "f-chip-x", "×"));
      chip.addEventListener("click", onRemove);
      wrap.append(chip);
    };
    if (activity) addChip(activity.title, "تغيير النشاط", () => {
      resetServiceState();
      state.activityId = null; state.categoryId = null; state.typeId = null;
      state.view = "home"; state.shown = 30; render();
    });
    const category = currentCategory();
    if (category) {
      addChip(category.title, "تغيير الفئة", () => {
        resetServiceState();
        state.categoryId = null; state.typeId = null; state.shown = 30;
        state.view = activity ? "activity" : "home"; render();
      });
    }
    if (category && state.typeId) {
      const config = tree.classificationForSub(category.id);
      const type = config && config.types.find((t) => t.id === state.typeId);
      if (type) {
        addChip(type.short || type.title, "تغيير التصنيف", () => {
          resetServiceState();
          state.typeId = null; state.shown = 30;
          state.view = "activity"; render();
        });
      }
    }
    if (state.view === "service" && state.serviceId) {
      const service = services.find((s) => s.id === state.serviceId);
      if (service) {
        addChip(service.name, "عودة إلى الخدمات", closeService);
        if (state.servicePhase === "detail" && publishedActions(service).length) {
          const action = publishedActions(service)
            .find((a) => ((a.stage || "general") + "|" + (a.operation || "إجراء آخر")) === state.selectedActionKey) || null;
          const stageShort = { initial: "مبدئي", construction: "إنشائي", operational: "تشغيلي", general: "إجراءات أخرى" };
          const stage = action ? (action.stage || "general") : state.selectedStage;
          if (stage) {
            const label = action
              ? `${stage === "general" ? "إجراءات أخرى" : "ترخيص " + stageShort[stage]} — ${action.operation || "إجراء آخر"}`
              : (stage === "general" ? "إجراءات أخرى" : `ترخيص ${stageShort[stage]}`);
            addChip(label, "عودة إلى الخدمة وإجراءاتها", () => {
              state.servicePhase = "actions";
              render();
            }, "f-chip-action");
          }
        }
      }
    }
    return wrap;
  }

  function progressBar(step, total, label) {
    const wrap = el("div", "f-progress");
    const track = el("div", "f-progress-track");
    const fill = el("div", "f-progress-fill");
    fill.style.width = `${Math.round((step / total) * 100)}%`;
    track.append(fill);
    wrap.append(track, el("span", "f-progress-label", label));
    return wrap;
  }

  function optionButton(title, desc, count, onPick, selected) {
    const btn = el("button", "f-option" + (selected ? " f-option-selected" : ""));
    btn.type = "button";
    btn.setAttribute("aria-pressed", String(Boolean(selected)));
    const main = el("span", "f-option-main");
    main.append(el("span", "f-option-title", title));
    if (desc) main.append(el("span", "f-option-desc", desc));
    btn.append(main);
    if (selected) btn.append(el("span", "f-option-selected-badge", "المختار ✓"));
    btn.append(el("span", "f-option-count", `${count} خدمة`));
    btn.addEventListener("click", onPick);
    return btn;
  }

  /* ---------- الشاشة الأولى: مركز الأنشطة ---------- */
  function renderHome() {
    const frag = document.createDocumentFragment();
    const hero = el("section", "f-hero");
    hero.append(el("h1", null, "اختر نشاطك، وسنوصلك إلى خدمتك"));
    hero.append(el("p", "f-hero-sub",
      `463 خدمة موزعة على 8 أنشطة.`));

    const searchForm = el("form", "f-quick-search");
    searchForm.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
    const input = el("input");
    input.type = "search";
    input.placeholder = "أعرف اسم الخدمة… مثال: رخصة بئر، استيراد أسمدة، دعم ريف";
    input.setAttribute("aria-label", "ابحث باسم الخدمة");
    input.value = state.query;
    const go = el("button", null, "بحث");
    go.type = "submit";
    searchForm.append(input, go);
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      state.query = input.value.trim();
      state.view = "search"; state.shown = 30; render();
    });
    hero.append(searchForm);
    hero.append(el("p", "f-hero-or", "أو ابدأ من النشاط:"));
    frag.append(hero);

    const grid = el("div", "f-activities");
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", "أنشطة نما الثمانية");
    for (const activity of activities) {
      const card = el("button", "f-activity-card");
      card.type = "button";
      card.dataset.activityId = activity.id;
      const icon = el("span", "f-goal-icon");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = `<svg viewBox="0 0 24 24">${ACTIVITY_ICONS[activity.id] || ""}</svg>`;
      card.append(icon);
      card.append(el("span", "f-goal-title", activity.title));
      card.append(el("span", "f-goal-examples",
        activity.categories.map((c) => c.title).join(" · ")));
      const meta = el("span", "f-goal-meta");
      meta.append(
        el("span", "f-goal-count", `${activity.count} خدمة`),
        el("span", "f-goal-arrow", "ادخل النشاط ←"),
      );
      card.append(meta);
      card.addEventListener("click", () => {
        state.activityId = activity.id;
        state.categoryId = null; state.typeId = null;
        state.view = "activity"; state.shown = 30; state.showResultsMobile = false;
        render();
      });
      grid.append(card);
    }
    frag.append(grid);

    const fallback = el("p", "f-hero-fallback");
    fallback.append(document.createTextNode("لا تعرف نشاط خدمتك؟ "));
    const browseBtn = el("button", "f-link-btn", "تصفح كل الخدمات الـ463");
    browseBtn.type = "button";
    browseBtn.addEventListener("click", () => {
      state.view = "browse"; state.browseActivityId = "all"; state.shown = 40; render();
    });
    fallback.append(browseBtn);
    frag.append(fallback);
    return frag;
  }

  /* ---------- مساحة النشاط: قرار واحد في كل خطوة + نتائج حية ---------- */
  function renderActivity() {
    const activity = currentActivity();
    if (!activity) { state.view = "home"; return renderHome(); }
    const category = currentCategory();
    const config = category ? tree.classificationForSub(category.id) : null;
    const groups = category ? typeGroups(category) : null;
    const remaining = remainingServices();
    // البحث السريع يخص نطاق الاختيارات الحالي؛ عند تغيير أي اختيار يُمسح
    // تلقائيًا حتى لا يخفي خدمات النطاق الجديد دون أن ينتبه المستفيد.
    const scope = `${state.activityId}|${state.categoryId || ""}|${state.typeId || ""}`;
    if (state.resultsScope !== scope) {
      state.resultsScope = scope;
      state.resultsQuery = "";
    }

    // الخطوة الحالية: 1 فئة، 2 تصنيف وسيط (إن وجد)، 3 خدمة.
    // عند اختيار خيار في المستوى الأخير نبقى واقفين على نفس المستوى:
    // نفس السؤال ونفس الخيارات، والمختار مضلّل، والقائمة الجانبية المثبتة
    // تتحدث بجانبه — دون رسالة اكتمال «تبقّى X خدمة تناسبك» إطلاقًا.
    // والضغط على خيار آخر من نفس المستوى يبدّله في مكانه.
    let step = 1, totalSteps = 2, question = null, isFinal = false;
    const categoryQuestion = (selectedId) => ({
      kicker: `داخل نشاط «${activity.title}»`,
      title: "ما الذي تريد إنجازه داخل هذا النشاط؟",
      options: activity.categories.map((c) => ({
        title: c.title, desc: c.desc, count: c.services.length,
        selected: c.id === selectedId,
        pick: () => {
          // تبديل فئة أخيرة من نفس المستوى يبقي المستفيد واقفًا مكانه.
          if (selectedId) state.preserveScrollY = window.scrollY;
          state.categoryId = c.id; state.typeId = null; state.shown = 30;
          state.showResultsMobile = false; render();
        },
      })),
    });
    if (!category) {
      totalSteps = activity.categories.some((c) => tree.classificationForSub(c.id)) ? 3 : 2;
      question = categoryQuestion(null);
    } else if (config && groups && groups.length > 1) {
      step = 2; totalSteps = 3;
      isFinal = Boolean(state.typeId);
      question = {
        kicker: category.title,
        title: `${config.question}؟`,
        options: groups.map((g) => ({
          title: g.type.title, desc: g.type.desc, count: g.services.length,
          selected: state.typeId === g.type.id,
          pick: () => {
            state.preserveScrollY = window.scrollY;
            state.typeId = g.type.id; state.shown = 30;
            state.showResultsMobile = false; render();
          },
        })),
        skip: () => {
          state.preserveScrollY = window.scrollY;
          state.typeId = "__all__"; state.shown = 30;
          state.showResultsMobile = false; render();
        },
        skipLabel: `عرض كل خدمات «${category.title}» (${category.services.length})`,
        skipSelected: state.typeId === "__all__",
      };
    } else {
      // فئة بلا تصنيف أعمق: مستوى الفئات هو المستوى الأخير نفسه.
      step = 2; totalSteps = 2; isFinal = true;
      question = categoryQuestion(category.id);
    }
    const goHome = () => {
      state.view = "home"; state.activityId = null; state.categoryId = null;
      state.typeId = null; state.showResultsMobile = false; render();
    };

    const frag = document.createDocumentFragment();
    const head = el("div", "f-finder-head");
    const back = el("button", "f-back-btn", "→ كل الأنشطة");
    back.type = "button";
    back.addEventListener("click", goHome);
    head.append(back);
    head.append(el("h1", "f-finder-title", activity.title));
    head.append(el("p", "f-finder-sub", activity.desc));
    head.append(progressBar(isFinal ? totalSteps : step, totalSteps,
      `خطوة ${isFinal ? totalSteps : step} من ${totalSteps}`));
    head.append(chipsRow());
    frag.append(head);

    const grid = el("div", "f-finder-grid"
      + (isFinal ? " f-finder-final" : "")
      + (state.showResultsMobile ? " show-results" : ""));
    const questionWrap = el("div", "f-question-wrap");
    const card = el("section", "f-question-card");
    card.append(el("div", "f-question-kicker", question.kicker));
    const title = el("h2", "f-question-title", question.title);
    title.tabIndex = -1;
    card.append(title);
    const options = el("div", "f-options");
    for (const option of question.options) {
      options.append(optionButton(option.title, option.desc, option.count, option.pick, option.selected));
    }
    card.append(options);
    if (question.skip) {
      const actions = el("div", "f-question-actions");
      const skipBtn = el("button",
        "f-ghost-btn" + (question.skipSelected ? " f-ghost-btn-selected" : ""),
        question.skipLabel + (question.skipSelected ? " ✓" : ""));
      skipBtn.type = "button";
      skipBtn.setAttribute("aria-pressed", String(Boolean(question.skipSelected)));
      skipBtn.addEventListener("click", question.skip);
      actions.append(skipBtn);
      card.append(actions);
    }
    questionWrap.append(card);
    grid.append(questionWrap);
    grid.append(resultsPanel(remaining,
      remaining.length === 1 ? "خدمة واحدة تناسبك" : "خدمة تناسبك حتى الآن",
      { quickSearch: true, pinned: isFinal }));
    frag.append(grid);

    const bar = $("#mobile-results-bar");
    bar.hidden = false;
    bar.textContent = state.showResultsMobile
      ? "→ عودة إلى الاختيارات"
      : `عرض ${remaining.length} خدمة تناسبك`;
    bar.onclick = () => { state.showResultsMobile = !state.showResultsMobile; render(); };
    return frag;
  }

  /* ---------- البحث بالاسم ---------- */
  function renderSearch() {
    const frag = document.createDocumentFragment();
    const head = el("div", "f-page-head");
    const back = el("button", "f-back-btn", "→ كل الأنشطة");
    back.type = "button";
    back.addEventListener("click", () => { state.view = "home"; render(); });
    head.append(back);
    head.append(el("h1", null, "ابحث باسم الخدمة"));
    head.append(el("p", null, "اكتب اسم الخدمة أو كلمة منها."));
    const form = el("form", "f-big-search");
    const input = el("input");
    input.type = "search";
    input.placeholder = "مثال: رخصة بئر، استيراد أسمدة، سجل مربي…";
    input.setAttribute("aria-label", "ابحث باسم الخدمة");
    input.value = state.query;
    input.addEventListener("input", () => {
      state.query = input.value; state.shown = 30;
      const listWrap = $("#search-results");
      if (listWrap) listWrap.replaceChildren(searchResultsNode());
    });
    form.addEventListener("submit", (e) => e.preventDefault());
    form.append(input);
    head.append(form);
    const popular = el("div", "f-popular");
    popular.append(el("span", null, "الأكثر بحثًا:"));
    for (const q of ["رخصة بئر", "استيراد", "دعم ريف", "سجل مربي", "تجديد ترخيص"]) {
      const chip = el("button", "f-pop-chip", q);
      chip.type = "button";
      chip.addEventListener("click", () => { state.query = q; state.shown = 30; render(); });
      popular.append(chip);
    }
    head.append(popular);
    frag.append(head);
    const wrap = el("div", "f-list-wrap");
    wrap.id = "search-results";
    wrap.append(searchResultsNode());
    frag.append(wrap);
    requestAnimationFrame(() => input.focus());
    return frag;
  }

  function searchResultsNode() {
    const q = state.query.trim();
    if (q.length < 2) {
      const card = el("div", "f-list-card");
      const empty = el("div", "f-empty");
      empty.append(el("strong", null, "ابدأ الكتابة للبحث"),
        el("span", null, "أو عد إلى الأنشطة."));
      card.append(empty);
      return card;
    }
    const results = window.NaamaSearch.search(searchIndex, q).map((r) => r.service);
    if (!results.length) {
      const card = el("div", "f-list-card");
      const empty = el("div", "f-empty");
      empty.append(el("strong", null, `لا نتائج عن «${q}»`),
        el("span", null, "جرّب كلمات أبسط، أو تصفح الأنشطة الثمانية في الصفحة الأولى."));
      const btn = el("button", "f-ghost-btn", "→ كل الأنشطة");
      btn.type = "button";
      btn.addEventListener("click", () => { state.view = "home"; render(); });
      empty.append(el("div", "f-empty-actions"), );
      empty.lastChild.append(btn);
      card.append(empty);
      return card;
    }
    return resultsPanel(results, `نتيجة عن «${q}»`);
  }

  /* ---------- تصفح كل الخدمات ---------- */
  function renderBrowse() {
    const frag = document.createDocumentFragment();
    const head = el("div", "f-page-head");
    const back = el("button", "f-back-btn", "→ كل الأنشطة");
    back.type = "button";
    back.addEventListener("click", () => { state.view = "home"; render(); });
    head.append(back);
    head.append(el("h1", null, "كل الخدمات"));
    head.append(el("p", null, "463 خدمة. صفِّ حسب النشاط أو اختر خدمتك مباشرة."));
    frag.append(head);

    const filters = el("div", "f-domain-filters");
    const mkChip = (id, label, count) => {
      const chip = el("button", "f-domain-chip", `${label} (${count})`);
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(state.browseActivityId === id));
      chip.addEventListener("click", () => {
        state.browseActivityId = id; state.shown = 40; render();
      });
      return chip;
    };
    filters.append(mkChip("all", "كل الأنشطة", services.length));
    for (const activity of activities) filters.append(mkChip(activity.id, activity.title, activity.count));
    frag.append(filters);

    const list = state.browseActivityId === "all"
      ? [...services].sort((a, b) => a.name.localeCompare(b.name, "ar"))
      : activityById.get(state.browseActivityId).categories.flatMap((c) => c.services);
    const wrap = el("div", "f-list-wrap");
    wrap.append(resultsPanel(list, "خدمة"));
    frag.append(wrap);
    return frag;
  }

  /* ---------- شاشة الخدمة بقاعدة اليمين/اليسار الموحدة ----------
   * اليمين دائمًا المستوى قبل الأخير/الأب والمختار فيه مضلّل وقابل
   * للتبديل، واليسار دائمًا المستوى الأحدث/الأخير، ولا درج منبثق:
   * 1) اختيار خدمة لها إجراءات: الخدمة الرئيسية يمينًا مكان مستوى
   *    الاختيارات، وإجراءاتها يسارًا (نوع الترخيص أولًا ثم الإجراء).
   * 2) اختيار إجراء فرعي من اليسار: ينتقل مستوى الإجراءات نفسه إلى
   *    المستطيل اليمين (نوع وإجراء مضلّلان وقابلان للتبديل من اليمين،
   *    مع اسم الخدمة ومسارها ورجوع واضح) وتفتح تفاصيل الإجراء يسارًا
   *    (الاسم الكامل والشروط والرسوم والأهلية والتقديم). تبديل الإجراء
   *    من اليمين يحدّث التفاصيل يسارًا فورًا دون اختفاء المستوى.
   * 3) الرجوع خطوة خطوة: تفاصيل ← خدمة يمينًا/إجراءات يسارًا ← مستوى
   *    الاختيارات السابق مضلّلًا وقائمة الخدمات. شرائح المسار تبدأ من
   *    اليمين وتتقدم يسارًا وحذفها متسق مع كل مرحلة.
   * 4) 2-4 إجراءات صفوف مباشرة بنفس القاعدة؛ إجراء واحد: قائمته يمينًا
   *    وتفاصيله يسارًا مباشرة؛ بلا إجراءات: الخدمة يمينًا وتفاصيل
   *    التقديم المباشر يسارًا. */
  const OP_ORDER = ["إصدار جديد", "تجديد", "نقل ملكية", "تغيير نشاط", "توسعة مشروع",
    "تحويل رخصة ورقية إلى إلكترونية", "تحديث بيانات", "نقل", "استبدال", "تغيير محرك", "إلغاء"];
  const STAGE_ORDER = ["initial", "construction", "operational", "general"];
  const STAGE_SHORT = { initial: "مبدئي", construction: "إنشائي", operational: "تشغيلي", general: "عام" };
  const opOf = (a) => a.operation || "إجراء آخر";
  const stageOf = (a) => a.stage || "general";
  const stageFull = (stage) => stageLabels[stage] || stage;
  const stageChipLabel = (stage) => stage === "general" ? "إجراءات أخرى" : `ترخيص ${STAGE_SHORT[stage]}`;
  const actionsCountText = (n) => n === 1 ? "إجراء واحد" : n === 2 ? "إجراءان" : `${n} إجراءات`;
  const sortOps = (list) => [...list].sort((a, b) => {
    const ia = OP_ORDER.indexOf(a), ib = OP_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b, "ar");
  });

  function resetServiceState() {
    state.serviceId = null;
    state.serviceOrigin = null;
    state.servicePhase = "actions";
    state.selectedStage = null;
    state.selectedActionKey = null;
    state.focusDetail = false;
    state.actionsQuery = "";
  }

  function openService(service) {
    if (state.view !== "service") state.serviceOrigin = state.view;
    const actions = publishedActions(service);
    const stages = STAGE_ORDER.filter((stage) => actions.some((a) => stageOf(a) === stage));
    state.serviceId = service.id;
    state.actionsQuery = "";
    state.view = "service";
    state.showResultsMobile = false;
    if (actions.length === 1) {
      // إجراء واحد مباشر: قائمته/ملخصه يمينًا وتفاصيله يسارًا من أول مرة.
      state.servicePhase = "detail";
      state.selectedStage = stageOf(actions[0]);
      state.selectedActionKey = stageOf(actions[0]) + "|" + opOf(actions[0]);
      state.focusDetail = true;
    } else if (actions.length === 0) {
      // بلا إجراءات: الخدمة يمينًا وتفاصيل التقديم المباشر يسارًا.
      state.servicePhase = "detail";
      state.selectedStage = null;
      state.selectedActionKey = null;
      state.focusDetail = true;
    } else {
      // خدمة لها إجراءات: الخدمة الرئيسية يمينًا وإجراءاتها يسارًا.
      state.servicePhase = "actions";
      state.selectedStage = actions.length > 4 ? stages[0] : null;
      state.selectedActionKey = null;
      state.focusDetail = false;
    }
    render();
  }

  function closeService() {
    const origin = state.serviceOrigin || (state.activityId ? "activity" : "home");
    resetServiceState();
    state.view = origin === "service" ? "home" : origin;
    state.showResultsMobile = false;
    render();
  }

  function renderService() {
    const service = services.find((s) => s.id === state.serviceId);
    if (!service) { state.view = "home"; return renderHome(); }
    const place = servicePlace.get(service.id);
    const actions = publishedActions(service);
    const stages = STAGE_ORDER.filter((stage) => actions.some((a) => stageOf(a) === stage));
    const opsFor = (stage) => sortOps(new Set(
      actions.filter((a) => stageOf(a) === stage).map(opOf)));
    const actionFor = (stage, op) => actions.find((a) =>
      stageOf(a) === stage && opOf(a) === op) || null;

    // مرحلة الخدمة: actions (خدمة يمينًا/إجراءات يسارًا) ثم detail
    // (إجراءات يمينًا/تفاصيل يسارًا). الاختيار محفوظ في state حتى تظل
    // شرائح المسار والرجوع خطوة خطوة متسقة مع المرحلة المعروضة.
    let phase = state.servicePhase;
    if (!actions.length) phase = "detail";
    if (actions.length > 1 && phase === "detail"
      && !state.selectedActionKey && !state.selectedStage) phase = "actions";
    state.servicePhase = phase;
    let selectedStage = state.selectedStage;
    if (actions.length > 4 && !stages.includes(selectedStage)) selectedStage = stages[0];
    let selectedAction = actions.find((a) => (stageOf(a) + "|" + opOf(a)) === state.selectedActionKey) || null;
    if (actions.length === 1) {
      selectedStage = stageOf(actions[0]);
      selectedAction = actions[0];
    }
    const enteringDetail = phase === "detail" && state.focusDetail;

    const syncState = () => {
      state.selectedStage = selectedStage;
      state.selectedActionKey = selectedAction ? stageOf(selectedAction) + "|" + opOf(selectedAction) : null;
    };
    syncState();

    const backToActions = () => {
      // رجوع خطوة واحدة: خدمة يمينًا وإجراءات يسارًا، والمختار مضلّل كما كان.
      state.servicePhase = "actions";
      state.focusDetail = false;
      render();
    };
    const openDetail = (action) => {
      // اختيار إجراء من اليسار ينقل مستوى الإجراءات نفسه إلى اليمين
      // ويفتح تفاصيل الإجراء المختار في اليسار.
      selectedStage = stageOf(action);
      selectedAction = action;
      syncState();
      state.servicePhase = "detail";
      state.focusDetail = true;
      render();
    };

    const frag = document.createDocumentFragment();

    /* ----- الترويسة: رجوع خطوة خطوة + شرائح المسار من اليمين ----- */
    const head = el("div", "f-finder-head");
    const back = el("button", "f-back-btn",
      phase === "detail" && actions.length
        ? "→ عودة إلى الخدمة وإجراءاتها"
        : "→ عودة إلى الخدمات");
    back.type = "button";
    back.addEventListener("click",
      phase === "detail" && actions.length ? backToActions : closeService);
    head.append(back);
    const activity = currentActivity();
    if (state.serviceOrigin === "activity" && activity) {
      head.append(el("h1", "f-finder-title", activity.title));
      head.append(el("p", "f-finder-sub", activity.desc));
      head.append(progressBar(3, 3, "خطوة 3 من 3"));
    } else {
      head.append(el("h1", "f-finder-title", "تفاصيل الخدمة"));
    }
    head.append(chipsRow());
    frag.append(head);

    const grid = el("div", "f-finder-grid f-finder-final f-service-grid"
      + (enteringDetail ? " f-phase-enter" : ""));

    /* ----- مكوّنات الإجراءات المشتركة بين اليسار (قبل الاختيار)
           واليمين (بعد اختيار إجراء): نوع الترخيص أولًا ثم الإجراء ----- */
    let actionsBody = null;
    let actionsCountEl = null;
    let actionsCountSuffix = "";
    let searchInput = null;
    let clearBtn = null;
    let detailBox = null;
    let summaryBox = null;

    function syncActionChip() {
      const label = document.querySelector(".f-chip-action .f-chip-label");
      if (!label) return;
      if (selectedAction) {
        label.textContent = `${stageChipLabel(stageOf(selectedAction))} — ${opOf(selectedAction)}`;
      } else if (selectedStage) {
        label.textContent = stageChipLabel(selectedStage);
      }
    }

    function actionRow(action, label, sub) {
      const row = el("button", "f-result-row f-action-row"
        + (selectedAction === action ? " f-action-row-selected" : ""));
      row.type = "button";
      row.dataset.actionKey = stageOf(action) + "|" + opOf(action);
      row.setAttribute("aria-pressed", String(selectedAction === action));
      const main = el("span", "f-result-main");
      main.append(el("span", "f-result-name", label));
      if (sub) main.append(el("span", "f-result-why", sub));
      row.append(main);
      if (selectedAction === action) {
        row.append(el("span", "f-option-selected-badge", "المختار ✓"));
      }
      row.append(el("span", "f-result-pick", phase === "detail" ? "عرض ←" : "اختيار ←"));
      row.addEventListener("click", () => {
        if (phase === "detail") {
          // تبديل الإجراء من اليمين يحدّث التفاصيل يسارًا فورًا في مكانها،
          // دون اختفاء مستوى الإجراءات ودون قفز في التمرير.
          selectedStage = stageOf(action);
          selectedAction = action;
          syncState();
          buildActionsBody();
          renderDetails(detailBox, true);
          syncActionChip();
        } else {
          openDetail(action);
        }
      });
      return row;
    }

    function buildActionsBody() {
      if (!actionsBody) return;
      const scrollTop = actionsBody.scrollTop;
      actionsBody.replaceChildren();
      if (clearBtn) clearBtn.hidden = !state.actionsQuery;
      const setCount = (text) => {
        if (actionsCountEl) actionsCountEl.textContent = text + actionsCountSuffix;
      };

      if (!actions.length) {
        setCount("0");
        return;
      }

      const query = state.actionsQuery.trim();
      if (query) {
        // البحث يمر على كل الإجراءات بكل أنواع الترخيص، والعدّاد X من Y.
        const tokens = normalizeArabic(query).split(/\s+/).filter(Boolean);
        const matched = actions.filter((a) => {
          const haystack = normalizeArabic(
            `${a.name} ${opOf(a)} ${stageChipLabel(stageOf(a))} ${stageFull(stageOf(a))}`);
          return tokens.every((token) => haystack.includes(token));
        });
        setCount(`${matched.length} من ${actions.length}`);
        if (!matched.length) {
          const empty = el("div", "f-empty");
          empty.append(
            el("strong", null, `لا نتائج عن «${query}»`),
            el("span", null, "لا يوجد إجراء بهذا الاسم في هذه الخدمة. جرّب كلمة أخرى أو امسح البحث."),
          );
          const actionsWrap = el("div", "f-empty-actions");
          const clear = el("button", "f-ghost-btn", "مسح البحث");
          clear.type = "button";
          clear.addEventListener("click", () => {
            state.actionsQuery = "";
            if (searchInput) searchInput.value = "";
            buildActionsBody();
            if (searchInput) searchInput.focus();
          });
          actionsWrap.append(clear);
          empty.append(actionsWrap);
          actionsBody.append(empty);
          return;
        }
        const list = el("div", "f-results-list");
        for (const action of matched) {
          list.append(actionRow(action, opOf(action),
            `${stageChipLabel(stageOf(action))} — ${action.name}`));
        }
        actionsBody.append(list);
        actionsBody.scrollTop = scrollTop;
        return;
      }
      setCount(String(actions.length));

      if (actions.length > 4) {
        // نوع الترخيص أولًا: شرائح، وتحتها إجراءات النوع فقط.
        const stageBox = el("div", "f-actions-stages");
        stageBox.append(el("div", "f-actions-stages-title", "ما نوع الترخيص؟"));
        const stageGrid = el("div", "f-op-grid f-stage-grid");
        for (const stage of stages) {
          const btn = el("button", "f-op-chip");
          btn.type = "button";
          btn.dataset.stage = stage;
          btn.setAttribute("aria-pressed", String(selectedStage === stage));
          btn.append(el("span", "f-op-chip-title", stageChipLabel(stage)));
          btn.append(el("span", "f-op-chip-sub",
            actionsCountText(actions.filter((a) => stageOf(a) === stage).length)));
          btn.addEventListener("click", () => {
            // تبديل نوع الترخيص يبقي المستوى في مكانه (يسارًا قبل الاختيار
            // ويمينًا بعده) وينتظر اختيار الإجراء صراحة من قائمته.
            selectedStage = stage;
            selectedAction = null;
            syncState();
            buildActionsBody();
            if (phase === "detail") {
              renderDetails(detailBox, true);
              syncActionChip();
            } else {
              renderDetails(summaryBox, false);
            }
          });
          stageGrid.append(btn);
        }
        stageBox.append(stageGrid);
        stageBox.append(el("div", "f-actions-stages-title", "ما الإجراء؟"));
        actionsBody.append(stageBox);
        const list = el("div", "f-results-list");
        for (const op of opsFor(selectedStage)) {
          const action = actionFor(selectedStage, op);
          if (action) list.append(actionRow(action, op, action.name));
        }
        actionsBody.append(list);
      } else {
        // 2-4 إجراءات (أو واحد): صفوف مباشرة دون خطوة نوع ترخيص زائدة.
        const list = el("div", "f-results-list");
        for (const action of actions) {
          const stage = stageOf(action);
          list.append(actionRow(action,
            stage === "general" ? opOf(action) : `${STAGE_SHORT[stage]} — ${opOf(action)}`,
            action.name));
        }
        actionsBody.append(list);
      }
      actionsBody.scrollTop = scrollTop;
      // الإجراء المختار ظاهر مضلّلًا دون بحث عنه داخل القائمة الممرّرة،
      // خصوصًا بعد انتقال مستوى الإجراءات إلى اليمين.
      const selectedRow = actionsBody.querySelector(".f-action-row-selected");
      if (selectedRow) {
        const list = selectedRow.closest(".f-results-list");
        if (list && list.scrollHeight > list.clientHeight) {
          list.scrollTop = Math.max(0, selectedRow.offsetTop - list.offsetTop - 8);
        }
        if (actionsBody.scrollHeight > actionsBody.clientHeight) {
          actionsBody.scrollTop = Math.max(0, selectedRow.offsetTop - 160);
        }
      }
    }

    function actionsSearchWrap() {
      const searchWrap = el("div", "f-results-search");
      searchWrap.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
      searchInput = el("input");
      searchInput.type = "search";
      searchInput.className = "f-results-search-input";
      searchInput.placeholder = "بحث سريع في الإجراءات…";
      searchInput.setAttribute("aria-label", "بحث سريع في الإجراءات الفرعية");
      searchInput.value = state.actionsQuery;
      clearBtn = el("button", "f-results-search-clear", "×");
      clearBtn.type = "button";
      clearBtn.setAttribute("aria-label", "مسح بحث الإجراءات");
      clearBtn.hidden = !state.actionsQuery;
      searchInput.addEventListener("input", () => {
        state.actionsQuery = searchInput.value;
        buildActionsBody();
      });
      clearBtn.addEventListener("click", () => {
        state.actionsQuery = "";
        searchInput.value = "";
        buildActionsBody();
        searchInput.focus();
      });
      searchWrap.append(searchInput, clearBtn);
      return searchWrap;
    }

    /* ----- التفاصيل: اسم كامل ونوع وإجراء وشروط ورسوم وأزرار ----- */
    function renderDetails(box, isDetailPanel) {
      if (!box) return;
      box.replaceChildren();
      if (actions.length > 1 && !selectedAction) {
        const pending = el("div", "f-selected-box f-selected-pending");
        pending.append(el("strong", null, "اختر الإجراء الفرعي"));
        box.append(pending);
        const cta = el("div", "f-drawer-cta f-service-cta");
        const disabled = el("button", "f-cta-primary", "اختر الإجراء الفرعي أولًا");
        disabled.type = "button";
        disabled.disabled = true;
        cta.append(disabled);
        box.append(cta);
        return;
      }

      if (selectedAction) {
        const selected = el("div", "f-selected-box");
        selected.append(el("strong", null,
          `اخترت: ${stageFull(stageOf(selectedAction))} — ${opOf(selectedAction)}`));
        selected.append(el("span", "f-selected-full f-detail-fullname", selectedAction.name));
        box.append(selected);
      }

      const questionIds = [...new Set([
        ...(service.eligibility || []),
        ...((selectedAction && selectedAction.eligibility) || []),
      ])];
      let questions = [];
      try { questions = questionsFor(questionIds, null, data.questions || {}); } catch (e) { questions = []; }
      if (questions.length) {
        box.append(el("h3", "f-service-h3", "الشروط الأساسية"));
        const list = el("ul", "f-conditions");
        for (const q of questions) list.append(el("li", null, q.reason || q.text));
        box.append(list);
      }
      box.append(el("h3", "f-service-h3", "الرسوم"));
      box.append(el("p", "f-fee-line", describeFee(service.fee)));

      const cta = el("div", "f-drawer-cta f-service-cta");
      const applyUrl = urlOrPlatform((selectedAction && selectedAction.url) || service.url);
      const eligibilityBtn = el("button", "f-cta-secondary", "التحقق من الأهلية والرسوم");
      eligibilityBtn.type = "button";
      eligibilityBtn.addEventListener("click", () => {
        try {
          window.NaamaEligibilityDialog.open({
            title: service.name,
            subtitle: selectedAction ? selectedAction.name : undefined,
            url: applyUrl,
            questions,
            fee: service.fee,
            service,
            action: selectedAction || undefined,
            services,
          });
        } catch (error) {
          toast("تعذر فتح نافذة الأهلية لهذه الخدمة.");
        }
      });
      const apply = el("a", "f-cta-primary", "التقديم على الخدمة ←");
      apply.href = applyUrl;
      apply.target = "_blank";
      apply.rel = "noopener noreferrer";
      cta.append(eligibilityBtn, apply);
      box.append(cta);
      if (!safeUrl((selectedAction && selectedAction.url) || service.url)) {
        box.append(el("p", "f-cta-note", "لا يوجد رابط تقديم مباشر في الدليل؛ سيفتح زر التقديم منصة نما."));
      }
      if (isDetailPanel) {
        // وميض هادئ عند تحديث التفاصيل بالتبديل من اليمين.
        box.classList.remove("f-detail-flash");
        void box.offsetWidth;
        box.classList.add("f-detail-flash");
      }
    }

    function serviceTags() {
      const tags = el("div", "f-drawer-tags");
      if (place) {
        tags.append(el("span", "f-tag", place.activity.title));
        tags.append(el("span", "f-tag", place.category.title));
      }
      if (service.sector) tags.append(el("span", "f-tag", service.sector));
      if (actions.length > 1) {
        tags.append(el("span", "f-tag f-tag-actions", `${actions.length} إجراءات فرعية`));
      } else if (actions.length === 1) {
        tags.append(el("span", "f-tag f-tag-actions", "إجراء فرعي واحد"));
      }
      return tags;
    }

    if (phase === "actions") {
      /* ----- يمينًا: الخدمة الرئيسية (المستوى قبل الأخير) ----- */
      const mainWrap = el("div", "f-question-wrap");
      const card = el("section", "f-question-card f-service-card");
      card.setAttribute("aria-label", "الخدمة الرئيسية");
      card.append(el("div", "f-question-kicker",
        place ? `${place.activity.title} ← ${place.category.title}` : (service.category || "خدمة نما")));
      const title = el("h2", "f-question-title f-service-title", service.name);
      title.tabIndex = -1;
      card.append(title);
      card.append(serviceTags());
      if (service.desc) card.append(el("p", "f-drawer-desc", service.desc));
      summaryBox = el("div", "f-service-summary");
      card.append(summaryBox);
      const backRow = el("div", "f-question-actions");
      const backBtn = el("button", "f-ghost-btn", "→ عودة إلى الخدمات");
      backBtn.type = "button";
      backBtn.addEventListener("click", closeService);
      backRow.append(backBtn);
      card.append(backRow);
      mainWrap.append(card);
      grid.append(mainWrap);

      /* ----- يسارًا: إجراءات الخدمة (المستوى الأخير) ----- */
      const panel = el("section", "f-results f-results-pinned f-actions-panel");
      panel.setAttribute("aria-label", "الإجراءات الفرعية للخدمة");
      const panelHead = el("div", "f-results-head");
      actionsCountEl = el("span", "f-results-count", String(actions.length));
      const labelNode = el("span", "f-results-label",
        "إجراء فرعي — اختر من القائمة");
      labelNode.setAttribute("aria-live", "polite");
      panelHead.append(actionsCountEl, labelNode);
      panel.append(panelHead);
      if (actions.length > 4) panel.append(actionsSearchWrap());
      actionsBody = el("div", "f-results-body f-actions-body");
      panel.append(actionsBody);
      grid.append(panel);
      frag.append(grid);

      buildActionsBody();
      renderDetails(summaryBox, false);
    } else if (actions.length) {
      /* ----- يمينًا: مستوى الإجراءات الفرعية نفسه بعد انتقاله ----- */
      const mainWrap = el("div", "f-question-wrap");
      const card = el("section", "f-question-card f-service-card f-actions-card");
      card.setAttribute("aria-label", "الإجراءات الفرعية");
      card.append(el("div", "f-question-kicker",
        place ? `${place.activity.title} ← ${place.category.title}` : (service.category || "خدمة نما")));
      const title = el("h2", "f-question-title f-service-title", "الإجراءات الفرعية");
      title.tabIndex = -1;
      card.append(title);
      const serviceLine = el("p", "f-service-subtitle");
      serviceLine.append(el("strong", null, service.name));
      actionsCountEl = el("span", "f-tag f-tag-actions", String(actions.length));
      actionsCountSuffix = " إجراء";
      serviceLine.append(actionsCountEl);
      card.append(serviceLine);
      if (actions.length > 4) card.append(actionsSearchWrap());
      actionsBody = el("div", "f-actions-body f-actions-in-card");
      card.append(actionsBody);
      const backRow = el("div", "f-question-actions");
      const backBtn = el("button", "f-ghost-btn", "→ عودة إلى الخدمة وإجراءاتها");
      backBtn.type = "button";
      backBtn.addEventListener("click", backToActions);
      backRow.append(backBtn);
      card.append(backRow);
      mainWrap.append(card);
      grid.append(mainWrap);

      /* ----- يسارًا: تفاصيل الإجراء المختار (المستوى الأخير) ----- */
      const panel = el("section", "f-results f-results-pinned f-actions-panel f-detail-panel");
      panel.setAttribute("aria-label", "تفاصيل الإجراء");
      const panelHead = el("div", "f-results-head f-detail-head");
      const detailTitle = el("h2", "f-detail-title", "تفاصيل الإجراء");
      detailTitle.tabIndex = -1;
      panelHead.append(detailTitle);
      panel.append(panelHead);
      const panelBody = el("div", "f-results-body f-detail-body");
      detailBox = el("div", "f-service-summary f-detail-summary");
      panelBody.append(detailBox);
      panel.append(panelBody);
      grid.append(panel);
      frag.append(grid);

      buildActionsBody();
      renderDetails(detailBox, true);
      if (enteringDetail) {
        requestAnimationFrame(() => {
          state.focusDetail = false;
          detailTitle.focus({ preventScroll: window.innerWidth > 960 });
        });
      }
    } else {
      /* ----- بلا إجراءات: الخدمة يمينًا والتقديم المباشر يسارًا ----- */
      const mainWrap = el("div", "f-question-wrap");
      const card = el("section", "f-question-card f-service-card");
      card.setAttribute("aria-label", "الخدمة الرئيسية");
      card.append(el("div", "f-question-kicker",
        place ? `${place.activity.title} ← ${place.category.title}` : (service.category || "خدمة نما")));
      const title = el("h2", "f-question-title f-service-title", service.name);
      title.tabIndex = -1;
      card.append(title);
      card.append(serviceTags());
      if (service.desc) card.append(el("p", "f-drawer-desc", service.desc));
      const backRow = el("div", "f-question-actions");
      const backBtn = el("button", "f-ghost-btn", "→ عودة إلى الخدمات");
      backBtn.type = "button";
      backBtn.addEventListener("click", closeService);
      backRow.append(backBtn);
      card.append(backRow);
      mainWrap.append(card);
      grid.append(mainWrap);

      const panel = el("section", "f-results f-results-pinned f-actions-panel f-detail-panel");
      panel.setAttribute("aria-label", "تفاصيل التقديم المباشر");
      const panelHead = el("div", "f-results-head f-detail-head");
      const detailTitle = el("h2", "f-detail-title", "تفاصيل التقديم المباشر");
      detailTitle.tabIndex = -1;
      panelHead.append(detailTitle);
      panel.append(panelHead);
      const panelBody = el("div", "f-results-body f-detail-body");
      detailBox = el("div", "f-service-summary f-detail-summary");
      panelBody.append(detailBox);
      panel.append(panelBody);
      grid.append(panel);
      frag.append(grid);

      renderDetails(detailBox, true);
      if (enteringDetail) {
        requestAnimationFrame(() => {
          state.focusDetail = false;
          detailTitle.focus({ preventScroll: window.innerWidth > 960 });
        });
      }
    }

    $("#mobile-results-bar").hidden = true;
    return frag;
  }

  /* ---------- التنقل العلوي والعرض ---------- */
  $("#nav-search-btn").addEventListener("click", () => {
    resetServiceState();
    state.view = "search"; state.shown = 30; render();
  });
  $("#nav-browse-btn").addEventListener("click", () => {
    resetServiceState();
    state.view = "browse"; state.browseActivityId = "all"; state.shown = 40; render();
  });

  function render() {
    if (state.view !== "activity") $("#mobile-results-bar").hidden = true;
    if (state.view === "service") $("#mobile-results-bar").hidden = true;
    const node =
      state.view === "service" ? renderService() :
      state.view === "activity" ? renderActivity() :
      state.view === "search" ? renderSearch() :
      state.view === "browse" ? renderBrowse() :
      renderHome();
    app.replaceChildren(node);
    if (typeof state.preserveScrollY === "number") {
      // تبديل خيار في المستوى الأخير: يبقى المستفيد واقفًا في مكانه.
      window.scrollTo({ top: state.preserveScrollY });
      state.preserveScrollY = null;
    } else if (state.view !== "search") {
      window.scrollTo({ top: 0 });
    }
  }

  // دعم الروابط القادمة من صفحات الموقع الأخرى (مثل ?q=... أو ?service=...)
  const urlParams = new URLSearchParams(location.search);
  const initialQuery = (urlParams.get("q") || "").trim();
  const initialServiceId = (urlParams.get("service") || "").trim();
  if (initialServiceId) {
    const targetSvc = services.find((s) => s.id === initialServiceId);
    if (targetSvc) {
      openService(targetSvc);
    } else {
      render();
    }
  } else if (initialQuery) {
    state.query = initialQuery;
    state.view = "search";
    state.shown = 30;
    render();
  } else {
    render();
  }

  // واجهة للاختبار الآلي والتحقق من التغطية
  window.NaamaActivityHubV6 = {
    activities: activities.map((a) => ({
      id: a.id, title: a.title, count: a.count,
      categories: a.categories.map((c) => ({ id: c.id, title: c.title, count: c.services.length })),
    })),
    total: services.length,
    state,
    openServiceByName(name) {
      const service = services.find((s) => s.name === name);
      if (service) openService(service);
      return Boolean(service);
    },
  };
})();

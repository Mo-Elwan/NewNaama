/**
 * صفحة دليل الخدمات الإلكترونية (مطابقة لـ naama.sa/services) مع مدخل بارز لرحلة المستفيد.
 * بطاقات الخدمات تفتح صفحة التفاصيل (الشروط والمستندات والخدمات المرتبطة)،
 * ومنها ينتقل المستفيد إلى التقديم أو التحقق من الأهلية.
 */
(function () {
  "use strict";

  const PAGE_SIZE = 10;
  const MAX_PAGE_LINKS = 5;
  const URGENT_DAYS = 14;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const RENEWAL_OPERATION = "تجديد";
  // تراخيص مستفيد افتراضي للعرض فقط؛ في المنصة الفعلية تأتي من حساب المستفيد بعد تسجيل الدخول.
  const PROACTIVE_SAMPLES = [
    { serviceId: "0cba1840-b7bf-4160-89f1-59cf3ff97974", licenseNo: "BK-1447-20381", daysLeft: 9 },
    { serviceId: "0c21f3d2-6dc7-4db7-b815-ba9bdc30800a", licenseNo: "FS-1446-77215", daysLeft: 27 },
    { serviceId: "87239420-5e31-4564-8162-6b1a84e9d4b8", licenseNo: "PL-1445-10954", daysLeft: 48, stage: "operational" },
  ];

  const list = document.getElementById("guide-list");
  const data = window.NAAMA_DATA;
  if (!data || !data.taxonomy || !Array.isArray(data.services)) {
    list.textContent = "تعذر تحميل بيانات الخدمات (data.js). شغّل build_journeys.py لإنشائها.";
    return;
  }

  const { createElement, iconCircle, icon, journeyUrl, serviceUrl, JOURNEY_PAGE } = window.NaamaDom;
  const { tokenize, trackQuery, renderPopularChips } = window.NaamaSearch;
  const services = data.services.filter((s) => s.published);
  const searchIndex = window.NaamaSearch.createIndex(services);
  const typesOf = (service) => new Set(service.paths.map((path) => path.split("/")[0]));
  const FILTER_GROUPS = [
    { key: "type", title: "فئات المستفيدين", valuesOf: typesOf, labelOf: (key) => data.taxonomy[key].label },
    { key: "sector", title: "القطاعات", valuesOf: (s) => new Set(s.sector ? [s.sector] : []) },
    { key: "category", title: "تصنيف الخدمات", valuesOf: (s) => new Set(s.category ? [s.category] : []) },
  ];

  const el = {
    search: document.getElementById("guide-search"),
    sort: document.getElementById("sort-select"),
    count: document.getElementById("results-count"),
    filters: document.getElementById("filter-groups"),
    clear: document.getElementById("clear-filters"),
    pagination: document.getElementById("pagination"),
    journeyTypes: document.getElementById("journey-types"),
    proactive: document.getElementById("proactive-list"),
    lifeEvents: document.getElementById("life-events-list"),
    lifeEventTypes: document.getElementById("life-event-types"),
    suggestions: document.getElementById("search-suggestions"),
    dropdown: document.getElementById("live-search-dropdown"),
    stepBanner: document.getElementById("step-context-banner"),
  };
  const state = { query: "", page: 1, stepFilter: null, selected: Object.fromEntries(FILTER_GROUPS.map((g) => [g.key, new Set()])) };

  // ---------- الرحلة ----------

  function countByType() {
    const counts = new Map();
    for (const service of services) {
      for (const type of typesOf(service)) counts.set(type, (counts.get(type) || 0) + 1);
    }
    return counts;
  }

  function renderJourneyTypes() {
    if (!el.journeyTypes) return;
    const counts = countByType();
    for (const [typeKey, type] of Object.entries(data.taxonomy)) {
      const link = createElement("a", "journey-type");
      link.href = `${JOURNEY_PAGE}#/${typeKey}`;
      link.append(icon(typeKey), createElement("span", "title", type.label),
        createElement("span", "count", `${counts.get(typeKey) || 0} خدمة`));
      el.journeyTypes.append(link);
    }
  }

  // ---------- التصفية ----------

  function countValues(group) {
    const counts = new Map();
    for (const service of services) {
      for (const value of group.valuesOf(service)) counts.set(value, (counts.get(value) || 0) + 1);
    }
    return counts;
  }

  function filterOption(group, value, count) {
    const label = createElement("label", "filter-option");
    const checkbox = createElement("input");
    checkbox.type = "checkbox";
    checkbox.addEventListener("change", () => {
      const selected = state.selected[group.key];
      if (checkbox.checked) selected.add(value); else selected.delete(value);
      state.page = 1;
      render();
    });
    const text = group.labelOf ? group.labelOf(value) : value;
    label.append(checkbox, createElement("span", "filter-label", text), createElement("span", "filter-count", `(${count})`));
    return label;
  }

  function renderFilters() {
    for (const group of FILTER_GROUPS) {
      const entries = [...countValues(group)].sort((a, b) => b[1] - a[1]);
      const fieldset = createElement("fieldset", "filter-group");
      fieldset.append(createElement("legend", null, group.title));
      const options = createElement("div", "filter-options");
      for (const [value, count] of entries) options.append(filterOption(group, value, count));
      fieldset.append(options);
      el.filters.append(fieldset);
    }
  }

  /** داخل المجموعة الواحدة يكفي تطابق أي اختيار، وبين المجموعات يجب تطابقها كلها. */
  function matchesFilters(service) {
    return FILTER_GROUPS.every((group) => {
      const selected = state.selected[group.key];
      if (!selected.size) return true;
      const values = group.valuesOf(service);
      return [...selected].some((value) => values.has(value));
    });
  }

  function visibleServices() {
    let hits = window.NaamaSearch.search(searchIndex, state.query).filter((hit) => matchesFilters(hit.service));
    if (state.stepFilter) {
      const orderMap = state.stepFilter.orderMap;
      hits = hits.filter((hit) => orderMap.has(hit.service.id));
      if (!tokenize(state.query).length) {
        return hits.map((hit) => hit.service).sort((a, b) => orderMap.get(a.id) - orderMap.get(b.id));
      }
      return hits.map((hit) => hit.service);
    }
    if (!tokenize(state.query).length) {
      const direction = el.sort.value === "za" ? -1 : 1;
      return hits.map((hit) => hit.service).sort((a, b) => direction * a.name.localeCompare(b.name, "ar"));
    }
    return hits.map((hit) => hit.service);
  }

  function applyQuery(query) {
    state.query = query.trim();
    el.search.value = query;
    state.page = 1;
    render();
    renderLiveSearchDropdown(query);
  }

  function emptyResults() {
    const box = createElement("div", "empty");
    const searching = tokenize(state.query).length > 0;
    box.append(createElement("p", null, searching
      ? `لم نجد خدمات تطابق «${state.query}». جرّب كلمة أخرى أو اختر من الأكثر بحثًا.`
      : "لا توجد خدمات مطابقة. جرّب كلمات أخرى أو امسح التصفية."));
    if (searching) {
      const hints = createElement("div", "search-suggestions");
      renderPopularChips(hints, applyQuery);
      box.append(hints);
    }
    return box;
  }

  function renderSuggestions() {
    if (!el.suggestions) return;
    const searching = tokenize(state.query).length > 0;
    el.suggestions.hidden = searching;
    if (!searching) renderPopularChips(el.suggestions, applyQuery);
  }

  // ---------- البطاقات ----------

  // ---------- أحداث الحياة والأعمال ----------

  function lifeEventChip(event, activeType) {
    const link = createElement("a", "life-event-chip");
    const targetType = activeType && activeType !== "all" ? activeType : event.type;
    link.href = `events.html#/${targetType}/${event.id}`;
    const top = createElement("div", "life-event-chip-top");
    top.append(icon(targetType), createElement("span", "life-event-code", event.code || event.id));
    link.append(
      top,
      createElement("span", "title", event.title),
      createElement("span", "count", `${event.steps.length} خطوات · ${event.unifiedCount || event.steps.length} خدمة`)
    );
    return link;
  }

  /** المستفيد يختار نوعه أولًا، ثم تظهر رحلات هذا النوع مع إمكانية عرض الكل. */
  function renderLifeEvents() {
    if (!el.lifeEvents) return;
    if (!window.NaamaLifeEvents) {
      console.warn("لم يُحمَّل life-events.js؛ سيُخفى قسم رحلات الحياة.");
      const sec = el.lifeEvents.closest("section");
      if (sec) sec.hidden = true;
      return;
    }
    const { LIFE_EVENTS, eventsForType } = window.NaamaLifeEvents;
    const types = Object.keys(data.taxonomy).filter((typeKey) => eventsForType(typeKey).length);
    const sec = el.lifeEvents.closest("section");
    if (sec) sec.hidden = !LIFE_EVENTS.length;

    const MAX_HERO_CARDS = 8;
    const showType = (typeKey) => {
      if (el.lifeEventTypes) {
        el.lifeEventTypes.querySelectorAll("button").forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.type === typeKey))
        );
      }
      const list = typeKey === "all" ? LIFE_EVENTS : eventsForType(typeKey);
      const visible = list.length > MAX_HERO_CARDS ? list.slice(0, MAX_HERO_CARDS - 1) : list;
      const cards = visible.map((event) => lifeEventChip(event, typeKey));
      if (list.length > MAX_HERO_CARDS) {
        const more = createElement("a", "life-event-chip life-event-more");
        more.href = typeKey === "all" ? "events.html" : `events.html#/${typeKey}`;
        more.append(
          createElement("span", "more-plus", `+${list.length - visible.length}`),
          createElement("span", "title", "عرض باقي الرحلات"),
          createElement("span", "count", `${list.length} رحلة متاحة ←`)
        );
        cards.push(more);
      }
      el.lifeEvents.replaceChildren(...cards);
    };

    if (el.lifeEventTypes) {
      const allBtn = createElement("button", "hero-type-tab");
      allBtn.type = "button";
      allBtn.dataset.type = "all";
      allBtn.append(
        createElement("span", null, "الكل"),
        createElement("span", "count", String(LIFE_EVENTS.length))
      );
      allBtn.addEventListener("click", () => showType("all"));

      const typeBtns = types.map((typeKey) => {
        const button = createElement("button", "hero-type-tab");
        button.type = "button";
        button.dataset.type = typeKey;
        button.append(
          icon(typeKey),
          createElement("span", null, data.taxonomy[typeKey].label),
          createElement("span", "count", String(eventsForType(typeKey).length))
        );
        button.addEventListener("click", () => showType(typeKey));
        return button;
      });
      el.lifeEventTypes.replaceChildren(allBtn, ...typeBtns);
    }
    showType("all");
  }

  // ---------- الخدمات الاستباقية ----------

  function renewalAction(service, stage) {
    return service.actions.find((a) => a.operation === RENEWAL_OPERATION && (!stage || a.stage === stage));
  }

  /** صيغة العدد العربية: يوم واحد، يومين، 3-10 أيام، 11 فأكثر يومًا. */
  function daysText(days) {
    if (days === 1) return "يوم واحد";
    if (days === 2) return "يومين";
    return days <= 10 ? `${days} أيام` : `${days} يومًا`;
  }

  function formatDate(date) {
    return date.toLocaleDateString("ar-SA-u-ca-gregory-nu-latn", { year: "numeric", month: "long", day: "numeric" });
  }

  function proactiveCard(service, action, sample) {
    const isUrgent = sample.daysLeft <= URGENT_DAYS;
    const card = createElement("article", "proactive-card" + (isUrgent ? " urgent" : ""));
    const head = createElement("div", "proactive-card-head");
    head.append(icon("bell", "proactive-icon"), createElement("span", "badge " + (isUrgent ? "badge-danger" : "badge-warning"),
      isUrgent ? "عاجل" : "قريبًا"));
    const expiry = new Date(Date.now() + sample.daysLeft * DAY_MS);
    card.append(
      head,
      createElement("h3", null, action.name),
      createElement("p", "proactive-text", `تنتهي رخصتك خلال ${daysText(sample.daysLeft)}، في ${formatDate(expiry)}.`),
      createElement("span", "proactive-meta", `رقم الرخصة: ${sample.licenseNo}`),
    );
    const button = createElement("a", "btn btn-primary", "جدّد الآن ←");
    button.href = serviceUrl(service, action);
    card.append(button);
    return card;
  }

  function renderProactive() {
    if (!el.proactive) return;
    const servicesById = new Map(services.map((s) => [s.id, s]));
    const cards = PROACTIVE_SAMPLES.map((sample) => {
      const service = servicesById.get(sample.serviceId);
      const action = service && renewalAction(service, sample.stage);
      if (!action) {
        console.warn(`الخدمة الاستباقية غير موجودة أو بلا إجراء تجديد: ${sample.serviceId}`);
        return null;
      }
      return proactiveCard(service, action, sample);
    }).filter(Boolean);
    el.proactive.closest("section").hidden = !cards.length;
    el.proactive.replaceChildren(...cards);
  }

  function guideCard(service) {
    const card = createElement("article", "guide-card");
    const head = createElement("div", "guide-card-head");
    head.append(iconCircle("service"), createElement("h3", null, service.name));
    card.append(head);
    if (service.desc) {
      const desc = createElement("p", "desc", service.desc);
      desc.title = service.desc;
      card.append(desc);
    }
    const meta = createElement("div", "service-meta");
    if (state.stepFilter) {
      const isPrim = service.id === state.stepFilter.primaryId;
      meta.append(createElement("span", "badge " + (isPrim ? "badge-success" : ""), isPrim ? "خدمة أساسية في الخطوة" : "خدمة مساندة في الخطوة"));
    }
    for (const label of [service.sector, service.category]) if (label) meta.append(createElement("span", "badge", label));
    if (service.actions.length) meta.append(createElement("span", "badge badge-success", `${service.actions.length} خدمة فرعية`));
    card.append(meta);

    const button = createElement("a", "btn btn-primary guide-card-button", "تفاصيل الخدمة ←");
    button.href = serviceUrl(service);
    card.append(button);
    return card;
  }

  // ---------- ترقيم الصفحات ----------

  function pageButton(label, page, { current = false, disabled = false } = {}) {
    const button = createElement("button", "page-button" + (current ? " current" : ""), label);
    button.type = "button";
    button.disabled = disabled;
    if (current) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      state.page = page;
      render();
      list.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return button;
  }

  function renderPagination(pageCount) {
    el.pagination.replaceChildren();
    if (pageCount <= 1) return;
    const first = Math.max(1, Math.min(state.page - Math.floor(MAX_PAGE_LINKS / 2), pageCount - MAX_PAGE_LINKS + 1));
    const last = Math.min(pageCount, first + MAX_PAGE_LINKS - 1);
    el.pagination.append(pageButton("السابق", state.page - 1, { disabled: state.page === 1 }));
    for (let page = first; page <= last; page++) {
      el.pagination.append(pageButton(String(page), page, { current: page === state.page }));
    }
    el.pagination.append(pageButton("التالي", state.page + 1, { disabled: state.page === pageCount }));
  }

  // ---------- العرض ----------

  function renderCount(results) {
    const subCount = results.reduce((sum, s) => sum + s.actions.length, 0);
    el.count.replaceChildren(
      createElement("span", "badge badge-success", `(${results.length}) خدمة رئيسية`),
      createElement("span", "badge", `(${subCount}) خدمة فرعية`),
    );
  }

  function render() {
    const results = visibleServices();
    const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
    state.page = Math.min(state.page, pageCount);
    renderCount(results);
    el.clear.hidden = !Object.values(state.selected).some((set) => set.size);
    const pageItems = results.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
    list.replaceChildren(...(pageItems.length ? pageItems.map(guideCard) : [emptyResults()]));
    renderPagination(pageCount);
    renderSuggestions();
    if (tokenize(state.query).length) trackQuery(state.query, results.length);
  }

  function clearFilters() {
    Object.values(state.selected).forEach((set) => set.clear());
    el.filters.querySelectorAll("input[type=checkbox]").forEach((box) => { box.checked = false; });
    state.page = 1;
    render();
  }


  // ---------- القائمة الفورية الذكية للبحث السريع (Live Search Dropdown) ----------

  function closeLiveDropdown() {
    if (el.dropdown) {
      el.dropdown.hidden = true;
      el.dropdown.replaceChildren();
    }
  }

  function renderLiveSearchDropdown(query) {
    if (!el.dropdown) return;
    const cleanQuery = (query || "").trim();
    const tokens = tokenize(cleanQuery);
    if (!tokens.length || cleanQuery.length < 2) {
      closeLiveDropdown();
      return;
    }

    // 1. أبرز الخدمات المطابقة (حتى 5 خدمات)
    const hits = window.NaamaSearch.search(searchIndex, cleanQuery);
    const topServices = hits.slice(0, 5).map((h) => h.service);

    // 2. رحلات الحياة المرتبطة (تشمل اسم الرحلة، التجربة، الخطوات، والخدمات المساندة)
    const allEvents = (window.NaamaLifeEvents && window.NaamaLifeEvents.LIFE_EVENTS) || [];
    const normalizedQuery = window.NaamaDom.normalizeArabic(cleanQuery);
    const matchedEvents = allEvents.filter((ev) => {
      const headNorm = window.NaamaDom.normalizeArabic(
        `${ev.code || ""} ${ev.experience || ""} ${ev.title} ${ev.summary || ""}`
      );
      if (headNorm.includes(normalizedQuery)) return true;
      if (tokens.length > 0 && tokens.every((tok) => headNorm.includes(tok))) return true;
      return ev.steps.some((st) => {
        const suppText = (st.supportingServices || []).map((s) => `${s.label || ""} ${s.serviceName || ""}`).join(" ");
        const stepNorm = window.NaamaDom.normalizeArabic(
          `${st.title} ${st.service} ${st.serviceLabel || ""} ${suppText}`
        );
        return tokens.every((tok) => stepNorm.includes(tok)) || stepNorm.includes(normalizedQuery);
      });
    }).slice(0, 3);

    if (!topServices.length && !matchedEvents.length) {
      const emptyWrap = createElement("div", "live-dropdown-empty");
      emptyWrap.append(
        createElement("p", null, `لم نجد نتائج فورية مباشرة لـ «${cleanQuery}».`),
        createElement("span", "hint", "يمكنك الاستعانة بمساعد نما الذهبي لإرشادك وصياغة طلبك.")
      );
      const askBtn = createElement("button", "btn btn-assistant-pill", "🤖 اسأل مساعد نما الذهبي");
      askBtn.type = "button";
      askBtn.addEventListener("click", () => {
        closeLiveDropdown();
        if (window.NaamaAssistant && window.NaamaAssistant.openWithQuery) {
          window.NaamaAssistant.openWithQuery(cleanQuery);
        }
      });
      emptyWrap.append(askBtn);
      el.dropdown.replaceChildren(emptyWrap);
      el.dropdown.hidden = false;
      return;
    }

    const container = document.createDocumentFragment();

    // القسم 1: أبرز الخدمات والتقديم المباشر
    if (topServices.length) {
      const secServices = createElement("div", "live-dropdown-section");
      const secHead = createElement("div", "live-dropdown-head");
      secHead.append(createElement("span", "live-dropdown-title", "📋 أبرز الخدمات المطابقة (تقديم مباشر)"));
      secHead.append(createElement("span", "live-dropdown-count", `${hits.length} خدمة`));
      secServices.append(secHead);

      const itemsList = createElement("div", "live-dropdown-list");
      for (const service of topServices) {
        const row = createElement("div", "live-service-row");

        // بيانات الخدمة
        const info = createElement("div", "live-service-info");
        const titleLink = createElement("a", "live-service-name", service.name);
        titleLink.href = serviceUrl(service);
        const badges = createElement("div", "live-service-badges");
        if (service.sector) badges.append(createElement("span", "badge", service.sector));
        if (service.category) badges.append(createElement("span", "badge", service.category));
        info.append(titleLink, badges);

        // أزرار الإجراء السريع
        const actions = createElement("div", "live-service-actions");

        // 1. زر التقديم المباشر بنقرة واحدة
        const applyBtn = createElement("a", "btn btn-apply-direct", "⚡ تقديم مباشر");
        applyBtn.href = window.NaamaDom.urlOrPlatform(service.url);
        applyBtn.target = "_blank";
        applyBtn.rel = "noopener noreferrer";
        applyBtn.title = "الانتقال فوراً لتقديم الطلب عبر منصة نما";

        // 2. زر فحص الأهلية الذكي للشروط
        const eligBtn = createElement("button", "btn btn-elig-sm", "🔍 فحص الأهلية");
        eligBtn.type = "button";
        eligBtn.title = "فحص شروط الخدمة خطوة بخطوة في المساعد الذهبي";
        eligBtn.addEventListener("click", (e) => {
          e.preventDefault();
          closeLiveDropdown();
          if (window.NaamaAssistant && window.NaamaAssistant.openWithQuery) {
            window.NaamaAssistant.openWithQuery(`شروط ${service.name}`);
          }
        });

        // 3. زر التفاصيل
        const detailsBtn = createElement("a", "btn btn-light-sm", "التفاصيل 📄");
        detailsBtn.href = serviceUrl(service);

        actions.append(applyBtn, eligBtn, detailsBtn);
        row.append(info, actions);
        itemsList.append(row);
      }
      secServices.append(itemsList);
      container.append(secServices);
    }

    // القسم 2: رحلات الحياة المرتبطة
    if (matchedEvents.length) {
      const secEvents = createElement("div", "live-dropdown-section");
      const secHead = createElement("div", "live-dropdown-head");
      secHead.append(createElement("span", "live-dropdown-title", "🚀 رحلات الحياة المرتبطة بطلبك"));
      secEvents.append(secHead);

      const eventsList = createElement("div", "live-events-horizontal");
      for (const ev of matchedEvents) {
        const evCard = createElement("a", "live-event-chip-sm");
        evCard.href = `events.html#/${ev.type}/${ev.id}`;
        evCard.append(icon(ev.type));
        const evText = createElement("div", "live-event-sm-meta");
        evText.append(
          createElement("strong", null, `${ev.code ? ev.code + " · " : ""}${ev.title}`),
          createElement("span", null, `${ev.experience ? ev.experience + " · " : ""}${ev.steps.length} خطوات مرتبة`)
        );
        evCard.append(evText);
        eventsList.append(evCard);
      }
      secEvents.append(eventsList);
      container.append(secEvents);
    }

    // القسم 3: جسر المساعد الذهبي وفحص الأهلية
    const secAi = createElement("div", "live-dropdown-ai-bridge");
    const aiText = createElement("div", "live-ai-bridge-text");
    aiText.append(
      createElement("strong", null, "🤖 تريد التحقق من انطباق الشروط عليك؟"),
      createElement("span", null, `اسأل مساعد نما الذهبي فوراً عن «${cleanQuery}» وسيفحص أهليتك تفاعلياً`)
    );
    const aiAction = createElement("button", "btn btn-ai-bridge", "فحص الأهلية في الشات ←");
    aiAction.type = "button";
    aiAction.addEventListener("click", () => {
      closeLiveDropdown();
      if (window.NaamaAssistant && window.NaamaAssistant.openWithQuery) {
        window.NaamaAssistant.openWithQuery(cleanQuery);
      }
    });
    secAi.append(aiText, aiAction);
    container.append(secAi);

    // تذييل القائمة: عرض النتائج الكاملة بالأسفل
    const footer = createElement("div", "live-dropdown-footer");
    const seeAllBtn = createElement("button", "live-dropdown-see-all", `عرض جميع النتائج في الدليل (${hits.length} خدمة) ↓`);
    seeAllBtn.type = "button";
    seeAllBtn.addEventListener("click", () => {
      closeLiveDropdown();
      const listEl = document.getElementById("guide-list");
      if (listEl) listEl.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    footer.append(seeAllBtn);
    container.append(footer);

    el.dropdown.replaceChildren(container);
    el.dropdown.hidden = false;
  }

  function renderPopularDropdown() {
    if (!el.dropdown) return;
    const sec = createElement("div", "live-dropdown-section");
    const head = createElement("div", "live-dropdown-head");
    head.append(createElement("span", "live-dropdown-title", "🔥 الكلمات الأكثر بحثًا"));
    sec.append(head);
    const chipsWrap = createElement("div", "search-suggestions");
    renderPopularChips(chipsWrap, (q) => applyQuery(q));
    sec.append(chipsWrap);
    el.dropdown.replaceChildren(sec);
    el.dropdown.hidden = false;
  }

  function initStepFilter() {
    const params = new URLSearchParams(location.search);
    const jId = params.get("journey");
    const stepNum = parseInt(params.get("step") || "", 10);
    const typeKey = params.get("type");
    if (!jId || !stepNum || !window.NaamaLifeEvents) return;

    const event = window.NaamaLifeEvents.LIFE_EVENTS.find((e) => e.id === jId);
    if (!event) return;
    const { steps } = window.NaamaLifeEvents.resolveLifeEvent(event, data.services);
    const resolved = steps[stepNum - 1];
    if (!resolved) return;

    const orderMap = new Map();
    let idx = 0;
    if (resolved.service) orderMap.set(resolved.service.id, idx++);
    for (const sup of (resolved.supporting || [])) {
      if (sup.service && !orderMap.has(sup.service.id)) {
        orderMap.set(sup.service.id, idx++);
      }
    }

    state.stepFilter = {
      event,
      stepNumber: stepNum,
      stepTitle: resolved.step.title,
      typeKey: typeKey || event.type,
      primaryId: resolved.service ? resolved.service.id : null,
      orderMap,
    };

    if (el.stepBanner) {
      const info = createElement("div", "step-banner-info");
      info.append(
        createElement("span", "step-banner-kicker", `${event.code ? event.code + " · " : ""}${event.title}`),
        createElement("h3", null, `الخطوة ${stepNum}: ${resolved.step.title}`),
        createElement("p", null, `تمت تصفية الدليل لعرض جميع الخدمات المرتبطة بهذه الخطوة (${orderMap.size} خدمة أساسية ومساندة).`)
      );
      const btns = createElement("div", "step-banner-actions");
      const backBtn = createElement("a", "btn btn-outline", "العودة للرحلة ←");
      backBtn.href = `events.html#/${state.stepFilter.typeKey}/${event.id}`;
      const clearStepBtn = createElement("button", "btn btn-light", "عرض جميع خدمات الدليل");
      clearStepBtn.type = "button";
      clearStepBtn.addEventListener("click", () => {
        state.stepFilter = null;
        el.stepBanner.hidden = true;
        if (history.replaceState) {
          history.replaceState(null, "", "index.html#guide-results");
        }
        state.page = 1;
        render();
      });
      btns.append(backBtn, clearStepBtn);
      el.stepBanner.replaceChildren(info, btns);
      el.stepBanner.hidden = false;
    }
  }

  state.query = new URLSearchParams(location.search).get("q") || "";
  initStepFilter();
  el.search.value = state.query;
  el.search.addEventListener("input", () => {
    applyQuery(el.search.value);
    if (el.search.value.trim().length >= 2) {
      renderLiveSearchDropdown(el.search.value);
    } else {
      renderPopularDropdown();
    }
  });
  el.search.addEventListener("focus", () => {
    if (el.search.value.trim().length >= 2) {
      renderLiveSearchDropdown(el.search.value);
    } else {
      renderPopularDropdown();
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".search-holder")) {
      closeLiveDropdown();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLiveDropdown();
    }
  });

  el.sort.addEventListener("change", render);
  el.clear.addEventListener("click", clearFilters);
  renderJourneyTypes();
  renderLifeEvents();
  renderProactive();
  renderFilters();
  render();
  if (state.query && state.query.trim().length >= 2) {
    renderLiveSearchDropdown(state.query);
  }
})();

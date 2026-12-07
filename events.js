/**
 * صفحة رحلات المستفيد (24 رحلة عبر 8 تجارب رئيسية، 66 خطوة مرتبة):
 * #/ جميع الرحلات مصنفة بالتجربة ونوع المستفيد، #/نوع رحلات النوع، #/نوع/كود_الرحلة الخط الزمني والخدمات المساندة.
 * يُحفظ تقدم المستفيد في المتصفح فقط.
 */
(function () {
  "use strict";

  const content = document.getElementById("content");
  const data = window.NAAMA_DATA;
  if (!data || !Array.isArray(data.services) || !window.NaamaLifeEvents || !window.NaamaEligibility) {
    content.textContent = "تعذر تحميل بيانات الخدمات (data.js). شغّل build_journeys.py لإنشائها.";
    return;
  }

  const { createElement, icon, iconCircle, journeyUrl, serviceUrl, safeUrl, urlOrPlatform, normalizeArabic } = window.NaamaDom;
  const {
    LIFE_EVENTS, resolveLifeEvent, eventsForType, uniqueExperiences,
    progress, feeTotals, stepsLabel, eventsLabel,
  } = window.NaamaLifeEvents;
  const { describeFee, formatAmount } = window.NaamaEligibility;

  const STORAGE_PREFIX = "naama.lifeEvent.";
  const GUIDE_CRUMB = { label: "دليل الخدمات الإلكترونية", href: "index.html" };
  const EVENTS_CRUMB = { label: "رحلات الحياة", href: "#/" };
  const el = {
    breadcrumb: document.getElementById("breadcrumb"),
    title: document.getElementById("page-title"),
    hint: document.getElementById("page-hint"),
  };

  const viewFilter = { experience: "all", query: "" };

  // ---------- حفظ التقدم ----------

  function loadDone(eventId) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + eventId) || "[]");
      return Array.isArray(saved) ? saved.filter(Number.isInteger) : [];
    } catch (error) {
      console.warn("تعذر قراءة تقدم الرحلة المحفوظ:", error);
      return [];
    }
  }

  function saveDone(eventId, doneIndexes) {
    try {
      localStorage.setItem(STORAGE_PREFIX + eventId, JSON.stringify(doneIndexes));
    } catch (error) {
      console.warn("تعذر حفظ تقدم الرحلة:", error);
    }
  }

  // ---------- عناصر مشتركة ----------

  function typeLabel(typeKey) {
    return (data.taxonomy[typeKey] || {}).label || "";
  }

  function setHeader(title, hint, crumbs) {
    document.title = `نما | ${title}`;
    el.title.textContent = title;
    el.hint.textContent = hint;
    el.breadcrumb.replaceChildren();
    crumbs.forEach((crumb, index) => {
      if (index) el.breadcrumb.append(createElement("span", "sep", "›"));
      const link = createElement("a", null, crumb.label);
      link.href = crumb.href;
      el.breadcrumb.append(link);
    });
  }

  function backLink(label, href) {
    const link = createElement("a", "btn btn-light", label);
    link.href = href;
    return link;
  }

  function journeyCard(event, activeType) {
    const targetType = activeType && activeType !== "all" ? activeType : event.type;
    const card = createElement("a", "choice-card event-card journey-dga-card");
    card.href = `#/${targetType}/${event.id}`;

    const topRow = createElement("div", "journey-card-top");
    topRow.append(
      iconCircle(targetType),
      createElement("span", "journey-code-badge", event.code || event.id)
    );
    card.append(topRow);

    if (event.experience) {
      card.append(createElement("span", "journey-exp-tag", event.experience));
    }

    card.append(createElement("span", "title", event.title));
    if (event.summary) card.append(createElement("span", "event-summary", event.summary));

    const { requiredDone, requiredTotal } = progress(event, loadDone(event.id));
    if (requiredDone) {
      card.append(createElement("span", "crumb", `أنجزت ${requiredDone} من ${requiredTotal} إلزامية`));
    }

    const metaRow = createElement("div", "journey-card-meta");
    metaRow.append(createElement("span", "badge badge-success", stepsLabel(event.steps.length)));
    if (event.unifiedCount) {
      metaRow.append(createElement("span", "badge", `${event.unifiedCount} خدمة موحدة`));
    }
    const typesArr = Array.isArray(event.types) ? event.types : [event.type];
    for (const tk of typesArr) {
      const lbl = typeLabel(tk);
      if (lbl) metaRow.append(createElement("span", "badge badge-type-sm", lbl));
    }
    card.append(metaRow);
    return card;
  }

  // ---------- العرض الرئيسي: تصفية بالتجربة ونوع المستفيد ----------

  function renderExplorer(activeType = "all") {
    const isAll = activeType === "all";
    const typeLbl = isAll ? "جميع الفئات" : typeLabel(activeType);
    const crumbs = isAll
      ? [GUIDE_CRUMB, EVENTS_CRUMB]
      : [GUIDE_CRUMB, EVENTS_CRUMB, { label: typeLbl, href: `#/${activeType}` }];

    setHeader(
      isAll ? "رحلات الحياة" : `رحلات الحياة — ${typeLbl}`,
      "اختر صفتك أو التجربة التي تستهدفها، وسنرتب لك الخدمات الأساسية والمساندة خطوة بخطوة.",
      crumbs
    );

    const typeEvents = eventsForType(activeType);
    const availableExps = uniqueExperiences(typeEvents);
    if (viewFilter.experience !== "all" && !availableExps.includes(viewFilter.experience)) {
      viewFilter.experience = "all";
    }

    const toolbar = createElement("div", "events-explorer-controls");

    // 1. شريط البحث البارز في الأعلى + الكلمات الأكثر بحثاً
    const searchBox = createElement("div", "events-inline-search");
    const searchHolder = createElement("div", "events-search-holder");
    const svgNs = "http://www.w3.org/2000/svg";
    const searchSvg = document.createElementNS(svgNs, "svg");
    searchSvg.setAttribute("class", "search-icon");
    searchSvg.setAttribute("viewBox", "0 0 24 24");
    searchSvg.setAttribute("aria-hidden", "true");
    const c = document.createElementNS(svgNs, "circle");
    c.setAttribute("cx", "11"); c.setAttribute("cy", "11"); c.setAttribute("r", "7");
    const p = document.createElementNS(svgNs, "path");
    p.setAttribute("d", "M20 20l-3.5-3.5");
    searchSvg.append(c, p);

    const searchInput = createElement("input");
    searchInput.type = "search";
    searchInput.className = "events-search-input";
    searchInput.placeholder = "ابحث عن رحلة أو خدمة أو كود الرحلة (مثل: نخيل، بئر، ماشية، J01)...";
    searchInput.value = viewFilter.query;
    searchInput.setAttribute("aria-label", "ابحث في رحلات الحياة");
    searchHolder.append(searchSvg, searchInput);
    searchBox.append(searchHolder);

    // الكلمات الأكثر بحثاً في رحلات الحياة
    const popularTerms = ["نخيل", "مزرعة", "بئر", "ماشية", "نحل", "دواجن", "استيراد", "دعم ريف"];
    const popularWrap = createElement("div", "search-suggestions");
    popularWrap.append(createElement("span", "search-suggestions-label", "الأكثر بحثًا:"));
    for (const term of popularTerms) {
      const chip = createElement("button", "search-chip", term);
      chip.type = "button";
      chip.addEventListener("click", () => {
        searchInput.value = term;
        viewFilter.query = term;
        renderListArea();
      });
      popularWrap.append(chip);
    }
    searchBox.append(popularWrap);
    toolbar.append(searchBox);

    // 2. تبويبات نوع المستفيد (أسفل البحث)
    const typeTabs = createElement("div", "type-tabs");
    typeTabs.setAttribute("role", "group");
    typeTabs.setAttribute("aria-label", "تصفية حسب نوع المستفيد");

    const makeTypeLink = (tk, label, count) => {
      const a = createElement("a", "type-tab");
      a.href = tk === "all" ? "#/" : `#/${tk}`;
      a.setAttribute("aria-pressed", String(tk === activeType));
      if (tk !== "all") a.append(icon(tk));
      a.append(createElement("span", null, label), createElement("span", "count", String(count)));
      return a;
    };

    typeTabs.append(makeTypeLink("all", "الكل", LIFE_EVENTS.length));
    for (const [tk, tv] of Object.entries(data.taxonomy)) {
      const evs = eventsForType(tk);
      if (evs.length) typeTabs.append(makeTypeLink(tk, tv.label, evs.length));
    }
    toolbar.append(typeTabs);

    // 3. تصفية التجارب الـ 8
    const filterRow = createElement("div", "events-subfilters");

    const expPills = createElement("div", "exp-pills");
    const makeExpBtn = (expKey, label) => {
      const btn = createElement("button", "exp-pill");
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(viewFilter.experience === expKey));
      btn.textContent = label;
      btn.addEventListener("click", () => {
        viewFilter.experience = expKey;
        renderListArea();
        expPills.querySelectorAll("button").forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.exp === viewFilter.experience))
        );
      });
      btn.dataset.exp = expKey;
      return btn;
    };
    expPills.append(makeExpBtn("all", `جميع التجارب (${availableExps.length})`));
    for (const exp of availableExps) {
      expPills.append(makeExpBtn(exp, exp));
    }
    filterRow.append(expPills);
    toolbar.append(filterRow);

    const listHost = createElement("div", "events-grouped-host");

    function renderListArea() {
      const qNorm = normalizeArabic(viewFilter.query.trim());
      const filtered = typeEvents.filter((ev) => {
        if (viewFilter.experience !== "all" && ev.experience !== viewFilter.experience) return false;
        if (!qNorm) return true;
        const hay = normalizeArabic([
          ev.code, ev.experience, ev.title, ev.summary,
          ...ev.steps.flatMap((st) => [
            st.title, st.service, st.serviceLabel,
            ...(st.supportingServices || []).map((s) => `${s.label} ${s.serviceName || ""}`),
          ]),
        ].join(" "));
        return hay.includes(qNorm);
      });

      if (!filtered.length) {
        const empty = createElement("div", "empty");
        empty.append(createElement("p", null, "لا توجد رحلات مطابقة لمعايير التصفية الحالية."));
        listHost.replaceChildren(empty);
        return;
      }

      const grid = createElement("div", "card-grid events-grid");
      filtered.forEach((ev) => grid.append(journeyCard(ev, activeType)));
      listHost.replaceChildren(grid);
    }

    searchInput.addEventListener("input", () => {
      viewFilter.query = searchInput.value;
      renderListArea();
    });

    renderListArea();
    content.replaceChildren(toolbar, listHost);
  }

  // ---------- الخط الزمني لتفاصيل الرحلة ----------

  function summaryStats(event, resolved) {
    const optionalCount = event.steps.filter((s) => s.optional).length;
    const { fixedTotal, freeCount, unknownCount } = feeTotals(resolved);
    const stats = createElement("div", "event-stats");
    const stat = (value, label) => {
      const box = createElement("div", "event-stat");
      box.append(createElement("strong", null, value), createElement("span", null, label));
      stats.append(box);
    };
    stat(String(event.steps.length - optionalCount), "خطوات إلزامية");
    stat(String(optionalCount), "خطوات اختيارية حسب حالتك");
    if (event.unifiedCount) stat(String(event.unifiedCount), "خدمات موحدة ضمن الرحلة");
    if (fixedTotal) stat(formatAmount(fixedTotal), "رسوم ثابتة معروفة");
    if (freeCount) stat(String(freeCount), "خطوات مجانية");
    if (unknownCount) stat(String(unknownCount), "خطوات تُحدد رسومها لاحقًا");
    return stats;
  }

  function progressBar(event, done) {
    const { requiredDone, requiredTotal, complete } = progress(event, done);
    const wrapper = createElement("div", "event-progress");
    const bar = createElement("div", "progress-track");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", String(requiredTotal));
    bar.setAttribute("aria-valuenow", String(requiredDone));
    const fill = createElement("span", "progress-fill");
    fill.style.width = `${requiredTotal ? (requiredDone / requiredTotal) * 100 : 0}%`;
    bar.append(fill);
    wrapper.append(createElement("span", null, `الخطوات الإلزامية المنجزة: ${requiredDone} من ${requiredTotal}`), bar);
    if (complete) {
      wrapper.append(createElement("div", "result-box success", "أحسنت! أكملت جميع الخطوات الإلزامية لهذه الرحلة."));
    }
    return wrapper;
  }

  function stepDetails(service, action) {
    const details = createElement("div", "step-details");
    const conditions = service.eligibility.length + (action ? action.eligibility.length : 0);
    const hasDirectLink = Boolean(safeUrl(action ? action.url : service.url));
    const detail = (label, value) => {
      const row = createElement("div", "step-detail");
      row.append(createElement("span", "step-detail-label", label), createElement("span", null, value));
      details.append(row);
    };
    detail("الخدمة الأساسية", action ? action.name : service.name);
    detail("الرسوم", describeFee(service.fee));
    detail("شروط الأهلية", `${conditions} ${conditions === 1 ? "شرط" : "شروط"}، تحقق منها قبل التقديم`);
    detail("التقديم", hasDirectLink ? "إلكتروني عبر رابط الخدمة" : "عبر منصة نما");
    return details;
  }

  function stepItem(event, resolved, done, activeType) {
    const { step, index, service, action } = resolved;
    const isDone = done.includes(index);
    const item = createElement("li", "timeline-step" + (isDone ? " done" : "") + (step.optional ? " optional" : ""));
    item.append(createElement("span", "timeline-marker", isDone ? "✓" : String(index + 1)));

    const body = createElement("div", "timeline-body");
    const head = createElement("div", "timeline-head");
    head.append(createElement("h3", null, step.title));
    head.append(createElement("span", "badge " + (step.optional ? "" : "badge-success"), step.optional ? "اختيارية" : "إلزامية"));
    if (service.category) head.append(createElement("span", "badge", service.category));
    body.append(head, createElement("p", "desc", step.why), stepDetails(service, action));

    const effectiveType = activeType || event.type;
    const actions = createElement("div", "service-buttons");
    const start = createElement("a", "btn btn-primary", "ابدأ هذه الخطوة ←");
    start.href = `index.html?journey=${encodeURIComponent(event.id)}&step=${index + 1}&type=${encodeURIComponent(effectiveType)}#guide-results`;
    actions.append(start);

    const toggle = createElement("label", "step-toggle");
    const checkbox = createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = isDone;
    checkbox.addEventListener("change", () => {
      saveDone(event.id, checkbox.checked ? [...done, index] : done.filter((i) => i !== index));
      render();
    });
    toggle.append(checkbox, createElement("span", null, "أنجزت هذه الخطوة"));
    actions.append(toggle);
    body.append(actions);

    item.append(body);
    return item;
  }

  function relatedJourneysSection(event, effectiveType) {
    const others = LIFE_EVENTS.filter((e) => e.id !== event.id);
    const sameExp = others.filter((e) => e.experience && e.experience === event.experience);
    const sameType = others.filter(
      (e) => e.experience !== event.experience &&
        ((Array.isArray(e.types) && e.types.includes(effectiveType)) || e.type === effectiveType)
    );
    const related = [...sameExp, ...sameType].slice(0, 4);
    if (!related.length) return null;

    const section = createElement("section", "related-journeys-section");
    section.setAttribute("aria-labelledby", "related-journeys-title");
    const head = createElement("div", "related-journeys-head");
    const title = createElement("h2", null, "رحلات مرتبطة ومكملة");
    title.id = "related-journeys-title";
    const hint = createElement(
      "span",
      "hint",
      sameExp.length
        ? `رحلات أخرى ضمن تجربة «${event.experience}» أو متاحة لفئة ${typeLabel(effectiveType)}`
        : `رحلات أخرى متاحة لفئة ${typeLabel(effectiveType)}`
    );
    head.append(title, hint);

    const grid = createElement("div", "card-grid events-grid");
    related.forEach((rel) => grid.append(journeyCard(rel, effectiveType)));

    section.append(head, grid);
    return section;
  }

  function renderEvent(event, activeType) {
    const { steps, errors } = resolveLifeEvent(event, data.services);
    if (errors.length) console.error(`خطوات غير مربوطة بخدمات في "${event.title}":`, errors);
    const done = loadDone(event.id);
    const effectiveType = activeType && eventsForType(activeType).some((e) => e.id === event.id) ? activeType : event.type;
    const label = typeLabel(effectiveType);
    const targetInfo = event.targetLabel || label;

    setHeader(
      `${event.code ? event.code + " · " : ""}${event.title}`,
      `${event.experience ? event.experience + " · " : ""}${targetInfo}`,
      [
        GUIDE_CRUMB,
        EVENTS_CRUMB,
        { label, href: `#/${effectiveType}` },
        { label: event.title, href: `#/${effectiveType}/${event.id}` },
      ]
    );
    const timeline = createElement("ol", "timeline");
    steps.forEach((resolved) => timeline.append(stepItem(event, resolved, done, effectiveType)));

    const nodes = [
      summaryStats(event, steps),
      progressBar(event, done),
      timeline,
    ];
    const relatedSec = relatedJourneysSection(event, effectiveType);
    if (relatedSec) nodes.push(relatedSec);
    nodes.push(backLink(`جميع رحلات ${label}`, `#/${effectiveType}`));

    content.replaceChildren(...nodes);
  }

  // ---------- التوجيه ----------

  function render() {
    const [first, second] = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/");
    const event = LIFE_EVENTS.find((e) => e.id === (second || first));
    if (event) renderEvent(event, second ? first : event.type);
    else if (first && eventsForType(first).length) renderExplorer(first);
    else renderExplorer("all");
  }

  window.addEventListener("hashchange", () => {
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  render();
})();

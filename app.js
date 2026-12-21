/**
 * مساعد الخدمات الذكي (journey.html) — إعادة تصميم تفاعلية كاملة مربوطة ببيانات نما الفعلية (data.js).
 * يحافظ على ألوان وخطوط منصة نما المعتمدة (styles.css)، ويقدم:
 * 1. بحث ذكي فوري (Omnibox) مع تمييز الكلمات والأكثر بحثاً.
 * 2. شريط اختيارات تفاعلي ثابت (Sticky Context Dock) ينكمش إلى شرائح منسدلة مع تصفير ذكي متسلسل.
 * 3. تدرج هرمي: المجالات (القطاعات) ← الفئات ← الخدمات ← كرت الخدمة بـ 4 تبويبات + التحقق من الأهلية.
 */
(function () {
  "use strict";

  const data = window.NAAMA_DATA;
  const contentArea = document.getElementById("content-area");
  if (!data || !data.taxonomy || !Array.isArray(data.services) || !window.NaamaDom || !window.NaamaSearch) {
    if (contentArea) {
      contentArea.textContent = "تعذر تحميل بيانات الخدمات (data.js).";
    }
    return;
  }

  const { createElement, icon, urlOrPlatform, serviceUrl, safeUrl } = window.NaamaDom;
  const { search: smartSearch, createIndex, POPULAR_QUERIES } = window.NaamaSearch;
  const { describeFee } = window.NaamaEligibility || { describeFee: () => "غير محددة" };

  const publishedServices = data.services.filter((s) => s.published);
  const searchIndex = createIndex(publishedServices);
  const questionsMap = data.questions || {};

  /* =========================================================================
     1. أيقونات SVG نظيفة
     ========================================================================= */
  const CHEVRON_DOWN = '<svg class="ja-svg-xs" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  const CHEVRON_LEFT = '<svg class="ja-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  const CHECK_SVG = '<svg class="ja-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const GRID_SVG = '<svg class="ja-svg-sm" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';

  /* =========================================================================
     2. إعادة تقسيم الخدمات إلى 8 أنشطة رئيسية (بدلاً من القطاعات الإدارية)
     ========================================================================= */
  const ACTIVITY_DOMAINS = [
    {
      id: "act-import-export",
      title: "الاستيراد والتصدير والعبور",
      icon: "globe",
      desc: "أذونات الاستيراد والتصدير والعبور (الترانزيت) والفسح الجمركي ورخص مزاولة الاستيراد والتصدير.",
      subGroups: [
        { id: "imp-clearance", title: "الاستيراد والفسح", desc: "أذونات استيراد المنتجات النباتية والحيوانية والأعلاف وفسح الإرساليات.", cats: ["خدمات الاستيراد", "خدمات الفسح", "خدمات الاستيراد والتصدير والفسح"] },
        { id: "export", title: "التصدير", desc: "أذونات وشهادات تصدير المنتجات الزراعية والتمور والحيوانية والمائية.", cats: ["خدمات التصدير"] },
        { id: "transit", title: "العبور (الترانزيت) والدخول والخروج", desc: "أذونات مرور الإرساليات ودخول وخروج الحيوانات الأليفة والخيول.", cats: ["خدمات الترانزيت", "خدمات الدخول أو الخروج"] },
        { id: "imp-exp-lic", title: "رخص مزاولة الاستيراد والتصدير", desc: "تأهيل المستوردين وإصدار تراخيص مزاولة أنشطة الاستيراد والتصدير.", cats: ["رخص الاستيراد والتصدير"] },
      ],
    },
    {
      id: "act-projects",
      title: "المشاريع والتراخيص الاستثمارية",
      icon: "company",
      desc: "تراخيص مشاريع الثروة النباتية، البيوت المحمية، المشاتل، الدواجن، الإنتاج الحيواني، المطاحن، والأنشطة الاستثمارية.",
      subGroups: [
        { id: "proj-plant", title: "مشاريع الثروة النباتية والبيوت المحمية والمشاتل", desc: "التراخيص المبدئية والإنشائية والتشغيلية للمشاريع النباتية والمشاتل.", cats: ["مشاريع الثروة النباتية", "مشاريع البيوت المحمية", "زراعة نباتات الزينة والشتلات (المشاتل)"] },
        { id: "proj-animal", title: "مشاريع الدواجن والإنتاج الحيواني", desc: "تراخيص مشاريع الدواجن اللاحم والبياض ومشاريع الإنتاج الحيواني وشهادات سعودي جاب.", cats: ["خدمات مشاريع الدواجن", "خدمات مشاريع الإنتاج الحيواني", "سعودي جاب"] },
        { id: "proj-lic", title: "تراخيص الأنشطة والمطاحن والنفع العام والاستثمار", desc: "تراخيص الأنشطة والمطاحن وأسواق النفع العام وخدمات الاستثمار وقطاع الأعمال.", cats: ["خدمات التراخيص", "خدمات مطاحن", "النفع العام", "الإدارة العامة للاستثمار", "خدمات قطاع الأعمال"] },
      ],
    },
    {
      id: "act-water",
      title: "المياه والآبار والري",
      icon: "clock",
      desc: "رخص حفر وتعميق وصيانة الآبار، استخدام المصادر المائية الجوفية والسطحية، وتأهيل مقاولي الحفر والري.",
      subGroups: [
        { id: "water-wells", title: "حفر وتعميق وصيانة الآبار ومقاولو الحفر", desc: "رخص حفر وتعميق وتنظيف الآبار وتأهيل وممارسة مهنة الحفر.", cats: ["رخص مصادر المياه الجوفية (حفر الآبار)", "رخص مزاولة نشاط(ممارسة مهنة حفر الآبار)", "خدمات الصيانة"] },
        { id: "water-use", title: "رخص استخدام المياه الجوفية والسطحية", desc: "رخص السدود والمياه السطحية ورخص استخدام المصادر المائية وتراخيص المياه.", cats: ["رخص مصادر المياه السطحية", "رخص استخدام مصادر المياه", "رخص مصادر المياه واستخداماتها", "خدمات تراخيص المياه"] },
        { id: "water-irrigation", title: "خدمات الري والمختبرات والخدمات المساندة للمياه", desc: "خدمات المؤسسة العامة للري والمختبرات والخدمات المساندة لمصادر المياه.", cats: ["الخدمات المساندة لمصادر المياه", "خدمات المياه", "خدمات المختبر"] },
      ],
    },
    {
      id: "act-farms",
      title: "المزارع والزراعة العضوية والعمالة",
      icon: "category",
      desc: "السجل الزراعي، العمالة الزراعية، الأراضي، مدخلات الإنتاج، الزراعة العضوية، والتسويق والاستشارات الزراعية.",
      subGroups: [
        { id: "farm-reg", title: "السجل الزراعي والأراضي والعمالة الزراعية", desc: "تسجيل وتوثيق المواقع الزراعية، بطاقة المزرعة، تأجير الأراضي، وطلب العمالة الزراعية.", cats: ["خدمات السجل الزراعي", "خدمات العمالة الزراعية", "خدمات الأراضي", "خدمات الشهادات والوثائق للمزارع"] },
        { id: "farm-inputs", title: "خدمات المزارعين ومدخلات الإنتاج الزراعي", desc: "تسجيل البذور والأسمدة والمبيدات وخدمات المزارعين والثروة النباتية.", cats: ["خدمات زراعية", "خدمات المزارعين", "تسجيل مدخلات الانتاج الزراعي", "الثروة النباتية", "خدمات زراعية عامة"] },
        { id: "farm-organic", title: "الزراعة العضوية والتسويق والاستشارات", desc: "التحول للزراعة العضوية ودعمها وتوثيق المنتجات والتسويق والاستشارات الزراعية.", cats: ["خدمات الزراعة العضوية", "الخدمات التسويقية", "خدمات استشارات"] },
      ],
    },
    {
      id: "act-livestock",
      title: "الثروة الحيوانية والبيطرية والخيول والنحل",
      icon: "individual",
      desc: "تراخيص العيادات والمنشآت البيطرية، تسجيل الخيول والفروسية، ترقيم الماشية، وتربية النحل وإنتاج العسل.",
      subGroups: [
        { id: "vet-clinics", title: "المنشآت والعيادات البيطرية", desc: "تراخيص العيادات والصيدليات والمختبرات البيطرية ومواعيد العيادات.", cats: ["تراخيص المنشأت البيطرية", "خدمات العيادة البيطرية"] },
        { id: "horses", title: "الخيول العربية الأصيلة والفروسية", desc: "تسجيل الخيول، إصدار الجوازات والشهادات، اعتماد المرابط، وخدمات الفروسية.", cats: ["اصيل", "خدمات الفروسية"] },
        { id: "bees-livestock", title: "ترقيم الماشية وتربية النحل وإنتاج العسل", desc: "سجل المربي، ترقيم الماشية، رخص المناحل، وإنتاج العسل.", cats: ["طلب ترقيم الثروة الحيوانية", "تربية النحل وإنتاج العسل", "الثروة الحيوانية"] },
      ],
    },
    {
      id: "act-fisheries",
      title: "الصيد البحري والثروة السمكية",
      icon: "visitor",
      desc: "رخص الصيادين الحرفيين والوسائط البحرية وخدمات الاستزراع المائي والثروة السمكية.",
      subGroups: [
        { id: "fish-lic", title: "رخص الصيادين والوسائط البحرية", desc: "إصدار وتجديد رخص الصيد الحرفي والوسائط البحرية وعمال الصيد.", cats: ["رخص الصيادين"] },
        { id: "fish-aqua", title: "الثروة السمكية والاستزراع المائي", desc: "تراخيص مشاريع الاستزراع المائي والخدمات السمكية.", cats: ["الثروة السمكية"] },
      ],
    },
    {
      id: "act-env",
      title: "حماية البيئة وتنمية الغطاء النباتي",
      icon: "nonprofit",
      desc: "تراخيص الحطب والفحم المستورد، الشتلات البرية، التخييم، مبادرات التشجير، وتنبيهات الأرصاد والمنح البيئية.",
      subGroups: [
        { id: "env-veg", title: "تراخيص الحطب والفحم والغطاء النباتي", desc: "تراخيص بيع وتخزين ونقل الحطب والفحم المستورد والشتلات ومبادرات الغطاء النباتي.", cats: ["__ENV_LICENSES__"] },
        { id: "env-services", title: "المبادرات البيئية والأرصاد والمنح", desc: "تنبيهات الأرصاد، تطبيق احمي بيئتي، ومنح المنظمات غير الربحية للأعمال البيئية.", cats: ["خدمات البيئة"] },
      ],
    },
    {
      id: "act-support",
      title: "الدعم المالي والخدمات المساندة والمواعيد",
      icon: "coin",
      desc: "برامج الدعم الريفي وصغار مربي الماشية، حجز المواعيد، الاستعلامات، البلاغات، الشهادات، والتدريب.",
      subGroups: [
        { id: "sup-finance", title: "برامج الدعم المالي والإعانات الريفية", desc: "برنامج التنمية الريفية (ريف)، دعم صغار مربي الماشية، وإعانات النخيل.", cats: ["خدمات الدعم المالي"] },
        { id: "sup-general", title: "المواعيد والاستعلامات والبلاغات والخدمات العامة", desc: "حجز المواعيد (ميعاد)، الاستعلامات، البلاغات، الشهادات والوثائق، والتدريب.", cats: ["حجز المواعيد", "خدمات الاستعلامات", "البلاغات والاستفسارات", "خدمات الشهادات والوثائق", "خدمات عامة", "التدريب"] },
      ],
    },
  ];

  function classifyService(s) {
    const cat = (s.category || "").trim();
    const sec = (s.sector || "").trim();

    // 1. تراخيص قطاع البيئة (حطب، فحم، شتلات برية، غطاء نباتي) تذهب لنشاط حماية البيئة
    if (sec === "قطاع البيئة" && cat === "خدمات التراخيص") {
      return { domainId: "act-env", subId: "env-veg" };
    }

    // 2. مطابقة التصنيف التشغيلي بالأنشطة الرئيسية والفرعية
    for (const dom of ACTIVITY_DOMAINS) {
      for (const sub of dom.subGroups) {
        if (sub.cats.includes(cat)) {
          return { domainId: dom.id, subId: sub.id };
        }
      }
    }

    // 3. احتياطي للخدمات غير المصنفة
    return { domainId: "act-support", subId: "sup-general" };
  }

  /* =========================================================================
     3. بناء هيكل البيانات الهرمي من data.js (الأنشطة ← الأنشطة الفرعية ← الخدمات)
     ========================================================================= */
  const BENEFICIARIES = Object.entries(data.taxonomy).map(([id, info]) => ({
    id,
    label: info.label,
  }));
  const BENEFICIARY_MAP = Object.fromEntries(BENEFICIARIES.map((b) => [b.id, b]));

  const serviceById = new Map();
  const domainsMap = new Map();

  for (const domDef of ACTIVITY_DOMAINS) {
    const catsMap = new Map();
    for (const sub of domDef.subGroups) {
      catsMap.set(sub.id, {
        id: `${domDef.id}__${sub.id}`,
        title: sub.title,
        desc: sub.desc,
        services: [],
      });
    }
    domainsMap.set(domDef.id, {
      id: domDef.id,
      title: domDef.title,
      desc: domDef.desc,
      icon: domDef.icon,
      categoriesMap: catsMap,
    });
  }

  for (const s of publishedServices) {
    const benSet = new Set((s.paths || []).map((p) => p.split("/")[0]).filter((k) => BENEFICIARY_MAP[k]));
    const { domainId, subId } = classifyService(s);
    const domain = domainsMap.get(domainId);
    const subCat = domain.categoriesMap.get(subId);

    const enriched = {
      ...s,
      beneficiaries: [...benSet],
      domainId: domain.id,
      domainTitle: domain.title,
      categoryId: subCat.id,
      categoryTitle: subCat.title,
    };
    subCat.services.push(enriched);
    serviceById.set(s.id, enriched);
  }

  const DOMAINS = [...domainsMap.values()]
    .map((d) => ({
      id: d.id,
      title: d.title,
      desc: d.desc,
      icon: d.icon,
      categories: [...d.categoriesMap.values()].filter((c) => c.services.length > 0),
    }))
    .filter((d) => d.categories.length > 0);

  /* =========================================================================
     3. إدارة الحالة (Application State)
     ========================================================================= */
  const state = {
    beneficiary: "all",
    domainId: null,
    categoryId: null,
    serviceId: null,
    activeTab: "overview",
    selectedStage: null,
    selectedActionIdx: null,
    actionSearch: "",
    serviceSearch: "",
    serviceSubFilter: "all",
    openDropdown: null,
    pulseKey: null,
    fontScaleStep: 0,
  };

  /* =========================================================================
     4. دوال المساعدة والعدّادات
     ========================================================================= */
  function matchesBeneficiary(service, benId = state.beneficiary) {
    if (benId === "all") return true;
    const bens = service.beneficiaries || (service.paths || []).map((p) => p.split("/")[0]);
    return bens.includes(benId);
  }

  function countServicesInCategory(cat, benId = state.beneficiary) {
    return cat.services.filter((s) => matchesBeneficiary(s, benId)).length;
  }

  function countServicesInDomain(domain, benId = state.beneficiary) {
    return domain.categories.reduce((sum, c) => sum + countServicesInCategory(c, benId), 0);
  }

  function countTotalServices(benId = state.beneficiary) {
    let total = 0;
    for (const s of serviceById.values()) {
      if (matchesBeneficiary(s, benId)) total++;
    }
    return total;
  }

  function getCurrentNodes() {
    const domain = DOMAINS.find((d) => d.id === state.domainId) || null;
    const category = domain ? domain.categories.find((c) => c.id === state.categoryId) || null : null;
    const service = category ? category.services.find((s) => s.id === state.serviceId) || null : null;
    return { domain, category, service };
  }

  function formatCountAr(n) {
    if (n === 1) return "خدمة واحدة";
    if (n === 2) return "خدمتان";
    if (n >= 3 && n <= 10) return `${n} خدمات`;
    return `${n} خدمة`;
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[m]));
  }

  function highlightText(text, query) {
    if (!query) return escapeHtml(text);
    const safe = escapeHtml(text);
    const escapedQ = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp(`(${escapedQ})`, "gi"), '<mark class="search-mark">$1</mark>');
  }

  /* =========================================================================
     5. رسم شريط الاختيارات التفاعلي الثابت (Sticky Context Dock)
     ========================================================================= */
  function getDropdownItems(key) {
    const { domain, category } = getCurrentNodes();

    if (key === "beneficiary") {
      const items = [{
        key: "all",
        label: "جميع المستفيدين",
        icon: "general",
        count: countTotalServices("all"),
        active: state.beneficiary === "all",
        onClick: () => selectBeneficiary("all"),
      }];
      for (const b of BENEFICIARIES) {
        items.push({
          key: b.id,
          label: b.label,
          icon: b.id,
          count: countTotalServices(b.id),
          active: state.beneficiary === b.id,
          onClick: () => selectBeneficiary(b.id),
        });
      }
      return items;
    }

    if (key === "domain") {
      return DOMAINS.map((d) => {
        const c = countServicesInDomain(d);
        return {
          key: d.id,
          label: d.title,
          count: c,
          active: d.id === state.domainId,
          disabled: c === 0,
          onClick: () => selectDomain(d.id),
        };
      });
    }

    if (key === "category" && domain) {
      return domain.categories.map((cat) => {
        const c = countServicesInCategory(cat);
        return {
          key: cat.id,
          label: cat.title,
          count: c,
          active: cat.id === state.categoryId,
          disabled: c === 0,
          onClick: () => selectCategory(cat.id),
        };
      });
    }

    if (key === "service" && category) {
      return category.services
        .filter((s) => matchesBeneficiary(s))
        .map((s) => ({
          key: s.id,
          label: s.name,
          active: s.id === state.serviceId,
          onClick: () => selectService(s.id),
        }));
    }

    return [];
  }

  function renderDropdownChip({ key, meta, value, isPrimary, isOutlined = false, maxWidth = false }) {
    const isOpen = state.openDropdown === key;
    const pulseClass = state.pulseKey === key ? " ja-chip-pulse" : "";
    const stateClass = isPrimary ? "is-primary" : isOutlined ? "is-outlined" : "is-secondary";

    const wrapper = createElement("div", "ja-chip-wrapper");
    wrapper.dataset.chipWrapper = key;

    const btn = createElement("button", `ja-chip ${stateClass}${pulseClass}${maxWidth ? " is-wide" : ""}`);
    btn.type = "button";
    btn.setAttribute("aria-expanded", String(isOpen));
    btn.setAttribute("aria-haspopup", "listbox");
    btn.addEventListener("click", (e) => toggleChipMenu(e, key));

    const textCol = createElement("div", "ja-chip-text");
    textCol.append(createElement("span", "ja-chip-meta", meta), createElement("span", "ja-chip-val", value));
    const chev = createElement("span", "ja-chip-chev" + (isOpen ? " is-open" : ""));
    chev.innerHTML = CHEVRON_DOWN;
    btn.append(textCol, chev);
    wrapper.append(btn);

    if (isOpen) {
      const menu = createElement("div", "ja-chip-menu");
      menu.setAttribute("role", "listbox");
      menu.addEventListener("click", (e) => e.stopPropagation());

      menu.append(createElement("div", "ja-chip-menu-head", `تغيير ${meta}`));
      for (const item of getDropdownItems(key)) {
        const opt = createElement("button", "ja-chip-opt" + (item.active ? " is-active" : "") + (item.disabled ? " is-disabled" : ""));
        opt.type = "button";
        opt.setAttribute("role", "option");
        opt.setAttribute("aria-selected", String(item.active));
        if (item.disabled) opt.disabled = true;
        else opt.addEventListener("click", item.onClick);

        const left = createElement("span", "ja-chip-opt-left");
        if (item.icon) left.append(icon(item.icon));
        left.append(createElement("span", "ja-chip-opt-label", item.label));

        const right = createElement("span", "ja-chip-opt-right");
        if (item.count !== undefined) right.append(createElement("span", "ja-chip-opt-count", String(item.count)));
        if (item.active) {
          const chk = createElement("span", "ja-chip-opt-check");
          chk.innerHTML = CHECK_SVG;
          right.append(chk);
        }
        opt.append(left, right);
        menu.append(opt);
      }
      wrapper.append(menu);
    }

    return wrapper;
  }

  function renderContextDock() {
    const dock = document.getElementById("context-dock");
    if (!dock) return;
    const { domain, category, service } = getCurrentNodes();
    const totalCount = countTotalServices();
    const isInitialRoot = state.beneficiary === "all" && !domain;

    dock.replaceChildren();

    if (isInitialRoot) {
      const row = createElement("div", "ja-dock-row");
      const left = createElement("div", "ja-dock-left");

      const allBtn = createElement("button", "ja-dock-all-btn is-active");
      allBtn.type = "button";
      allBtn.setAttribute("aria-current", "page");
      allBtn.innerHTML = `${GRID_SVG}<span>جميع الخدمات</span>`;
      allBtn.addEventListener("click", resetAll);

      const sep = createElement("span", "ja-dock-sep");
      sep.setAttribute("aria-hidden", "true");

      const benGroup = createElement("div", "ja-dock-ben-group");
      benGroup.setAttribute("role", "group");
      benGroup.setAttribute("aria-label", "تصفية حسب نوع المستفيد");
      for (const b of BENEFICIARIES) {
        const bBtn = createElement("button", "ja-dock-ben-btn");
        bBtn.type = "button";
        bBtn.append(icon(b.id), createElement("span", null, b.label));
        bBtn.addEventListener("click", () => selectBeneficiary(b.id));
        benGroup.append(bBtn);
      }

      left.append(allBtn, sep, benGroup);
      const countBadge = createElement("div", "ja-dock-count", formatCountAr(totalCount));
      row.append(left, countBadge);
      dock.append(row);
      return;
    }

    const row = createElement("div", "ja-dock-row");
    const chipsWrap = createElement("div", "ja-dock-chips");

    const backAll = createElement("button", "ja-dock-all-btn");
    backAll.type = "button";
    backAll.title = "العودة إلى جميع الخدمات";
    backAll.innerHTML = `${GRID_SVG}<span>جميع الخدمات</span>`;
    backAll.addEventListener("click", resetAll);
    chipsWrap.append(backAll);

    const addArrow = () => {
      const arr = createElement("span", "ja-dock-arrow");
      arr.setAttribute("aria-hidden", "true");
      arr.innerHTML = CHEVRON_LEFT;
      chipsWrap.append(arr);
    };

    const benLabel = state.beneficiary === "all" ? "الكل" : BENEFICIARY_MAP[state.beneficiary].label;
    addArrow();
    chipsWrap.append(renderDropdownChip({
      key: "beneficiary",
      meta: "المستفيد",
      value: benLabel,
      isPrimary: !domain && state.beneficiary !== "all",
      isOutlined: state.beneficiary === "all",
    }));

    if (domain) {
      addArrow();
      chipsWrap.append(renderDropdownChip({
        key: "domain",
        meta: "النشاط",
        value: domain.title,
        isPrimary: !category,
      }));
    }

    if (category) {
      addArrow();
      chipsWrap.append(renderDropdownChip({
        key: "category",
        meta: "الفئة",
        value: category.title,
        isPrimary: !service,
      }));
    }

    if (service) {
      addArrow();
      chipsWrap.append(renderDropdownChip({
        key: "service",
        meta: "الخدمة",
        value: service.name,
        isPrimary: true,
        maxWidth: true,
      }));
    }

    let scopedCount = totalCount;
    if (service) scopedCount = 1;
    else if (category) scopedCount = countServicesInCategory(category);
    else if (domain) scopedCount = countServicesInDomain(domain);

    const countBadge = createElement("div", "ja-dock-count", formatCountAr(scopedCount));
    row.append(chipsWrap, countBadge);
    dock.append(row);
  }

  function toggleChipMenu(event, key) {
    event.stopPropagation();
    if (state.openDropdown === key) {
      closeAllMenus();
      return;
    }
    state.openDropdown = key;
    renderContextDock();
    if (window.innerWidth < 768) {
      openMobileSheet(key);
    }
  }

  function openMobileSheet(key) {
    const titles = {
      beneficiary: "اختر نوع المستفيد",
      domain: "تغيير النشاط الرئيسي",
      category: "تغيير الفئة الفرعية",
      service: "الانتقال إلى خدمة أخرى",
    };
    const overlay = document.getElementById("mobile-sheet-overlay");
    const titleEl = document.getElementById("mobile-sheet-title");
    const listEl = document.getElementById("mobile-sheet-list");
    if (!overlay || !titleEl || !listEl) return;

    titleEl.textContent = titles[key] || "اختر";
    listEl.replaceChildren();
    for (const item of getDropdownItems(key)) {
      const btn = createElement("button", "ja-sheet-opt" + (item.active ? " is-active" : "") + (item.disabled ? " is-disabled" : ""));
      btn.type = "button";
      if (item.disabled) btn.disabled = true;
      else btn.addEventListener("click", item.onClick);

      const left = createElement("span", "ja-chip-opt-left");
      if (item.icon) left.append(icon(item.icon));
      left.append(createElement("span", null, item.label));

      const right = createElement("span", "ja-chip-opt-right");
      if (item.count !== undefined) right.append(createElement("span", "ja-chip-opt-count", String(item.count)));
      if (item.active) {
        const chk = createElement("span", "ja-chip-opt-check");
        chk.innerHTML = CHECK_SVG;
        right.append(chk);
      }
      btn.append(left, right);
      listEl.append(btn);
    }
    overlay.hidden = false;
  }

  function closeAllMenus() {
    state.openDropdown = null;
    const overlay = document.getElementById("mobile-sheet-overlay");
    if (overlay) overlay.hidden = true;
    renderContextDock();
  }

  /* =========================================================================
     6. منطق الانتقال والتصفير الذكي (Smart Cascade Reset)
     ========================================================================= */
  function triggerPulse(key) {
    state.pulseKey = key;
    setTimeout(() => { state.pulseKey = null; }, 600);
  }

  function selectBeneficiary(benId) {
    state.beneficiary = benId;
    state.openDropdown = null;
    const overlay = document.getElementById("mobile-sheet-overlay");
    if (overlay) overlay.hidden = true;
    triggerPulse("beneficiary");

    let steppedBack = false;
    const { domain, category, service } = getCurrentNodes();

    if (service && !matchesBeneficiary(service, benId)) {
      state.serviceId = null;
      steppedBack = true;
    }
    if (category && countServicesInCategory(category, benId) === 0) {
      state.categoryId = null;
      state.serviceId = null;
      steppedBack = true;
    }
    if (domain && countServicesInDomain(domain, benId) === 0) {
      state.domainId = null;
      state.categoryId = null;
      state.serviceId = null;
      steppedBack = true;
    }

    if (steppedBack) {
      const benName = benId === "all" ? "جميع المستفيدين" : BENEFICIARY_MAP[benId].label;
      showToast(`تم تحديث المسار ليتوافق مع الخدمات المتاحة لفئة (${benName})`, "info");
    }

    renderAll();
    const searchInput = document.getElementById("search-input");
    if (searchInput && searchInput.value.trim()) renderSearchDropdown(searchInput.value);
  }

  function selectDomain(domainId) {
    state.domainId = domainId;
    state.categoryId = null;
    state.serviceId = null;
    state.serviceSearch = "";
    state.serviceSubFilter = "all";
    state.openDropdown = null;
    const overlay = document.getElementById("mobile-sheet-overlay");
    if (overlay) overlay.hidden = true;
    triggerPulse("domain");
    renderAll();
  }

  function selectCategory(categoryId) {
    state.categoryId = categoryId;
    state.serviceId = null;
    state.serviceSearch = "";
    state.serviceSubFilter = "all";
    state.openDropdown = null;
    const overlay = document.getElementById("mobile-sheet-overlay");
    if (overlay) overlay.hidden = true;
    triggerPulse("category");
    renderAll();
  }

  function selectService(serviceId) {
    state.serviceId = serviceId;
    state.activeTab = "overview";
    state.selectedStage = null;
    state.selectedActionIdx = null;
    state.actionSearch = "";
    state.openDropdown = null;
    const overlay = document.getElementById("mobile-sheet-overlay");
    if (overlay) overlay.hidden = true;
    triggerPulse("service");
    renderAll();
    window.scrollTo({ top: 180, behavior: "smooth" });
  }

  function openServiceDirect(serviceId) {
    const found = serviceById.get(serviceId);
    if (!found) return;
    state.domainId = found.domainId;
    state.categoryId = found.categoryId;
    state.serviceId = found.id;
    state.activeTab = "overview";
    state.selectedStage = null;
    state.selectedActionIdx = null;
    state.actionSearch = "";
    state.openDropdown = null;
    hideSearchDropdown();
    triggerPulse("service");
    renderAll();
    window.scrollTo({ top: 180, behavior: "smooth" });
  }

  function resetAll(e) {
    if (e) e.preventDefault();
    state.beneficiary = "all";
    state.domainId = null;
    state.categoryId = null;
    state.serviceId = null;
    state.serviceSearch = "";
    state.serviceSubFilter = "all";
    state.openDropdown = null;
    const overlay = document.getElementById("mobile-sheet-overlay");
    if (overlay) overlay.hidden = true;
    renderAll();
  }

  /* =========================================================================
     7. رسم منطقة المحتوى الرئيسية
     ========================================================================= */
  function renderAll() {
    renderContextDock();
    renderMainArea();
  }

  function makeHeading(title, subtitle) {
    const headingEl = document.getElementById("section-heading");
    headingEl.replaceChildren();
    const textWrap = createElement("div");
    textWrap.append(createElement("h2", "ja-heading-title", title), createElement("p", "ja-heading-sub", subtitle));
    headingEl.append(textWrap);
    if (state.beneficiary !== "all") {
      headingEl.append(createElement("span", "ja-filter-pill", `مُصفّى لـ: ${BENEFICIARY_MAP[state.beneficiary].label}`));
    }
  }

  function getServiceSubGroup(s, category) {
    if (category.id === "act-import-export__imp-clearance") {
      const name = (s.name || "").trim();
      const cat = (s.category || "").trim();
      if (cat === "خدمات الفسح" || /اذن فسح|إذن فسح/.test(name)) {
        return "طلبات الفسح والتجارب";
      }
      if (/شعير|تأهيل مستورد|محطات تخزين|مخزون شعير|خطط استيراد/.test(name)) {
        return "الشعير والتأهيل والتخزين";
      }
      if (/خيل|صقور|قطط|كلاب/.test(name)) {
        return "خيول وصقور وأليفة";
      }
      if (/أحياء مائية|احياء مائية|بيطري|بيطرية/.test(name)) {
        return "بيطرية وأحياء مائية";
      }
      if (/خضار|فواكه|أسمدة|اسمدة|مخصبات|مبيدات|بذور|شتلات|نباتي/.test(name)) {
        return "منتجات ومدخلات نباتية";
      }
      if (/مواشي|بيض|صوص|طيور|أرانب|ارانب|قوارض|فطرية|نحل|حيواني|سائل منوي/.test(name)) {
        return "مواشي وطيور ونحل";
      }
      return "علمية وعامة وأخرى";
    }
    return s.category || "عام";
  }

  function renderMainArea() {
    const headingEl = document.getElementById("section-heading");
    const contentEl = document.getElementById("content-area");
    const { domain, category, service } = getCurrentNodes();

    // 1) كرت الخدمة التفصيلي
    if (service) {
      headingEl.replaceChildren();
      renderServiceCard(service, category);
      return;
    }

    // 2) قائمة خدمات الفئة المختارة (مع بحث داخلي وتصفية سريعة للقوائم الكبيرة)
    if (category) {
      const services = category.services.filter((s) => matchesBeneficiary(s));
      makeHeading(`خدمات ${category.title}`, "اختر الخدمة المطلوبة لعرض التفاصيل والمتطلبات وبدء التقديم.");

      const wrapper = createElement("div", "ja-cat-view ja-animate");
      const showToolbar = services.length > 6;

      // تجميع الشرائح الفرعية (7 مجموعات للاستيراد والفسح، أو التصنيفات الفعلية لبقية القوائم الكبيرة)
      const subCounts = new Map();
      if (showToolbar) {
        for (const s of services) {
          const g = getServiceSubGroup(s, category);
          subCounts.set(g, (subCounts.get(g) || 0) + 1);
        }
      }
      const hasSubChips = subCounts.size > 1;
      const listHost = createElement("div", "ja-cat-grid-host");

      function renderCards() {
        const q = (state.serviceSearch || "").trim().toLowerCase();
        const activeSub = state.serviceSubFilter || "all";
        const filtered = services.filter((s) => {
          if (hasSubChips && activeSub !== "all" && getServiceSubGroup(s, category) !== activeSub) return false;
          if (!q) return true;
          const hay = `${s.name} ${s.desc || ""} ${s.category || ""}`.toLowerCase();
          return hay.includes(q);
        });

        if (!filtered.length) {
          const empty = createElement("div", "ja-dd-empty ja-card");
          empty.append(
            createElement("p", "ja-dd-empty-title", "لا توجد خدمات مطابقة لعامل التصفية الحالي"),
            createElement("p", "ja-dd-empty-sub", "جرّب كلمة بحث أخرى أو اعرض جميع خدمات هذه الفئة.")
          );
          const resetBtn = createElement("button", "btn btn-outline", "عرض جميع الخدمات");
          resetBtn.type = "button";
          resetBtn.addEventListener("click", () => {
            state.serviceSearch = "";
            state.serviceSubFilter = "all";
            renderMainArea();
          });
          empty.append(resetBtn);
          listHost.replaceChildren(empty);
          return;
        }

        const grid = createElement("div", "ja-grid-2");
        for (const s of filtered) {
          const card = createElement("button", "ja-card ja-service-item");
          card.type = "button";
          card.addEventListener("click", () => selectService(s.id));

          const top = createElement("div");
          const tags = createElement("div", "ja-card-tags");
          if (category.id === "act-import-export__imp-clearance") {
            tags.append(createElement("span", "badge badge-success", getServiceSubGroup(s, category)));
          }
          for (const bId of s.beneficiaries.slice(0, 2)) {
            tags.append(createElement("span", "badge", BENEFICIARY_MAP[bId].label));
          }
          if (s.actions && s.actions.length) {
            tags.append(createElement("span", "badge badge-success", `${s.actions.length} خدمة فرعية`));
          }
          top.append(
            tags,
            createElement("h3", "ja-card-title", s.name),
            createElement("p", "ja-card-desc", s.desc || category.desc)
          );

          const foot = createElement("div", "ja-card-foot");
          foot.append(
            createElement("span", "ja-card-meta", `${s.system || "بوابة نما"} • ${describeFee(s.fee)}`),
            createElement("span", "ja-card-cta", "عرض كرت الخدمة ←")
          );
          card.append(top, foot);
          grid.append(card);
        }
        listHost.replaceChildren(grid);
      }

      if (showToolbar) {
        const toolbar = createElement("div", "ja-cat-toolbar");
        const searchInput = createElement("input");
        searchInput.type = "search";
        searchInput.className = "ja-action-search";
        searchInput.placeholder = `ابحث داخل ${category.title} (${services.length} خدمة)... مثال: خيل، شعير، مبيدات، فسح`;
        searchInput.value = state.serviceSearch || "";
        searchInput.setAttribute("aria-label", `ابحث داخل خدمات ${category.title}`);
        searchInput.addEventListener("input", (e) => {
          state.serviceSearch = e.target.value;
          renderCards();
        });
        toolbar.append(searchInput);

        if (hasSubChips) {
          const chipsRow = createElement("div", "ja-subfilter-chips");
          const makeChip = (key, label, count) => {
            const btn = createElement("button", "ja-stage-tab" + ((state.serviceSubFilter || "all") === key ? " is-active" : ""));
            btn.type = "button";
            btn.setAttribute("aria-pressed", String((state.serviceSubFilter || "all") === key));
            btn.append(createElement("span", null, label), createElement("span", "ja-stage-count", String(count)));
            btn.addEventListener("click", () => {
              state.serviceSubFilter = key;
              chipsRow.querySelectorAll("button").forEach((b) => {
                const on = b === btn;
                b.classList.toggle("is-active", on);
                b.setAttribute("aria-pressed", String(on));
              });
              renderCards();
            });
            return btn;
          };
          chipsRow.append(makeChip("all", "الكل", services.length));
          const sortedGroups = [...subCounts.entries()].sort((a, b) => b[1] - a[1]);
          for (const [gName, gCount] of sortedGroups) {
            chipsRow.append(makeChip(gName, gName, gCount));
          }
          toolbar.append(chipsRow);
        }

        wrapper.append(toolbar);
      }

      renderCards();
      wrapper.append(listHost);
      contentEl.replaceChildren(wrapper);
      return;
    }

    // 3) الفئات الفرعية داخل المجال المختار
    if (domain) {
      makeHeading(`فئات ${domain.title}`, `حدد الفئة الفرعية المناسبة لعرض الخدمات المرتبطة بها في ${domain.title}.`);

      const grid = createElement("div", "ja-grid-2 ja-animate");
      for (const cat of domain.categories) {
        const count = countServicesInCategory(cat);
        if (count === 0) continue;
        const card = createElement("button", "ja-card ja-cat-item");
        card.type = "button";
        card.addEventListener("click", () => selectCategory(cat.id));

        const body = createElement("div", "ja-cat-body");
        body.append(
          createElement("h3", "ja-card-title", cat.title),
          createElement("p", "ja-card-desc", cat.desc),
          createElement("span", "ja-card-cta", "استعراض الخدمات ←")
        );
        const countBadge = createElement("span", "ja-count-pill", formatCountAr(count));
        card.append(body, countBadge);
        grid.append(card);
      }
      contentEl.replaceChildren(grid);
      return;
    }

    // 4) الشاشة الرئيسية: الأنشطة الرئيسية للخدمات
    makeHeading("الأنشطة الرئيسية للخدمات", "اختر النشاط المناسب للوصول التدريجي إلى الخدمة المطلوبة.");
    const grid = createElement("div", "ja-grid-2 ja-animate");
    for (const d of DOMAINS) {
      const count = countServicesInDomain(d);
      const isEmpty = count === 0;
      const card = createElement("button", "ja-card ja-domain-item" + (isEmpty ? " is-disabled" : ""));
      card.type = "button";
      if (isEmpty) card.disabled = true;
      else card.addEventListener("click", () => selectDomain(d.id));

      const iconWrap = createElement("div", "ja-domain-icon");
      iconWrap.append(icon(d.icon));

      const body = createElement("div", "ja-domain-body");
      const head = createElement("div", "ja-domain-head");
      head.append(
        createElement("h3", "ja-card-title", d.title),
        createElement("span", "ja-count-pill" + (isEmpty ? " is-empty" : ""), isEmpty ? "لا توجد خدمات" : formatCountAr(count))
      );
      body.append(head, createElement("p", "ja-card-desc", d.desc));
      if (!isEmpty) body.append(createElement("span", "ja-card-cta", "تصفح خدمات النشاط ←"));

      card.append(iconWrap, body);
      grid.append(card);
    }
    contentEl.replaceChildren(grid);
  }

  /* =========================================================================
     8. كرت الخدمة التفصيلي (تدرج نظيف: 1. نوع/مرحلة الترخيص ← 2. الإجراء ← 3. اختيارك الحالي والشروط)
     ========================================================================= */
  function requirementLabel(key) {
    const q = questionsMap[key];
    return (q && (q.reason || q.text || q.question)) || key;
  }

  const STAGE_DESCRIPTIONS = {
    initial: "موافقة مبدئية على المشروع والموقع قبل البدء في الإنشاء.",
    construction: "إصدار وتجديد وتعديل تراخيص البناء والتجهيز والإنشاء.",
    operational: "إصدار وتجديد وتعديل وتوسعة تراخيص التشغيل والإنتاج.",
    general: "إجراءات إضافية مثل تحويل الرخصة الورقية أو الإلغاء.",
  };

  const STAGE_ICONS = {
    initial: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
    construction: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10" width="18" height="11" rx="2"/><path d="M7 10V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4"/><line x1="12" y1="14" x2="12" y2="18"/></svg>',
    operational: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="10 8 16 12 10 16 10 8"/></svg>',
    general: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  };

  function renderServiceCard(s, category) {
    const contentEl = document.getElementById("content-area");
    const related = category.services.filter((item) => item.id !== s.id && matchesBeneficiary(item)).slice(0, 6);
    const feeText = describeFee(s.fee);
    const actions = s.actions || [];
    const hasActions = actions.length > 0;
    const stageLabels = data.licenseStages || {
      initial: "ترخيص مبدئي",
      construction: "ترخيص إنشائي",
      operational: "ترخيص تشغيلي",
      general: "إجراءات أخرى",
    };
    const stageOrder = ["initial", "construction", "operational", "general"];

    // تجميع الإجراءات حسب المرحلة
    const stageGroups = new Map();
    for (let i = 0; i < actions.length; i++) {
      const k = actions[i].stage || "general";
      if (!stageGroups.has(k)) stageGroups.set(k, []);
      stageGroups.get(k).push({ act: actions[i], originalIdx: i });
    }
    const stages = [...stageGroups.keys()].sort((a, b) => {
      const ia = stageOrder.indexOf(a);
      const ib = stageOrder.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    const hasMultiStages = stages.length > 1;

    // إذا كانت مرحلة واحدة فقط نفتحها تلقائياً
    if (hasActions && !hasMultiStages && !state.selectedStage) {
      state.selectedStage = stages[0];
    }

    const chosenAct =
      hasActions && state.selectedActionIdx !== null && actions[state.selectedActionIdx]
        ? actions[state.selectedActionIdx]
        : null;

    // هل انتهى المستفيد من الاختيار (أو الخدمة مستقلة) لنعرض لوحة «اختيارك الحالي» والشروط؟
    const showDecisionPanel = !hasActions || Boolean(chosenAct);

    const wrap = createElement("div", "ja-service-view ja-animate");
    const article = createElement("article", "ja-service-card");

    // 1. ترويسة الخدمة الرئيسية
    const cardHead = createElement("div", "ja-sc-head");
    const benTags = createElement("div", "ja-card-tags");
    for (const bId of s.beneficiaries) {
      const chip = createElement("span", "ja-ben-pill");
      chip.append(icon(bId), createElement("span", null, BENEFICIARY_MAP[bId].label));
      benTags.append(chip);
    }
    benTags.append(
      createElement(
        "span",
        "ja-sub-meta-pill",
        hasActions ? `خدمة رئيسية • ${actions.length} إجراء فرعي` : "خدمة رئيسية مستقلة"
      )
    );
    cardHead.append(
      benTags,
      createElement("h2", "ja-sc-title", s.name),
      createElement("p", "ja-sc-summary", s.desc || `${s.domainTitle} — ${s.categoryTitle}`)
    );

    // شريط الخطوات الديناميكي (يعكس التقدم الحقيقي خطوة بخطوة)
    const stepStrip = createElement("div", "ja-step-strip");
    const progressSteps = hasMultiStages
      ? [
          { label: "اختر مرحلة الترخيص", status: state.selectedStage ? "done" : "active" },
          { label: "اختر الإجراء المطلوب", status: chosenAct ? "done" : state.selectedStage ? "active" : "idle" },
          { label: "راجع الشروط وابدأ التقديم", status: chosenAct ? "active" : "idle" },
        ]
      : hasActions
      ? [
          { label: "اختر الإجراء المطلوب", status: chosenAct ? "done" : "active" },
          { label: "راجع الشروط وابدأ التقديم", status: chosenAct ? "active" : "idle" },
        ]
      : [
          { label: "راجع الشروط وابدأ التقديم", status: "active" },
        ];

    progressSteps.forEach((st, idx) => {
      const item = createElement("div", `ja-step-chip is-${st.status}`);
      item.append(
        createElement("span", "ja-step-chip-num", st.status === "done" ? "✓" : String(idx + 1)),
        createElement("span", null, st.label)
      );
      stepStrip.append(item);
    });
    cardHead.append(stepStrip);
    article.append(cardHead);

    // 2. تخطيط موحد بعمود واحد داخل كرت الخدمة
    const layout = createElement("div", "ja-sc-layout is-single-col");
    const mainCol = createElement("div", "ja-sc-main");

    // 2.1 الخطوة الأولى البارزة: اختيار مرحلة / نوع الترخيص (بطاقات كبيرة واضحة)
    if (hasMultiStages) {
      const stageSec = createElement("section", "ja-sc-section");
      stageSec.id = "ja-stage-section";
      stageSec.append(
        createElement("h3", "ja-sc-sec-title", "1. اختر نوع / مرحلة الترخيص"),
        createElement("p", "ja-sc-sec-sub", "حدد المرحلة التي تقف عندها حالياً لنعرض لك الإجراءات المخصصة لها فقط.")
      );

      const stageGrid = createElement("div", "ja-stage-cards-grid");
      for (const stKey of stages) {
        const items = stageGroups.get(stKey) || [];
        const isStageActive = state.selectedStage === stKey;
        const stCard = createElement("button", "ja-stage-card" + (isStageActive ? " is-selected" : ""));
        stCard.type = "button";
        stCard.setAttribute("aria-pressed", String(isStageActive));
        stCard.addEventListener("click", () => {
          state.selectedStage = stKey;
          // إذا كانت المرحلة تحتوي على خدمة واحدة فقط، نختارها تلقائياً لتظهر شروطها فوراً
          state.selectedActionIdx = items.length === 1 ? items[0].originalIdx : null;
          renderServiceCard(s, category);
          const actEl = document.getElementById("ja-actions-section");
          if (actEl) actEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });

        const top = createElement("div", "ja-stage-card-top");
        const iconBox = createElement("span", "ja-stage-icon");
        iconBox.innerHTML = STAGE_ICONS[stKey] || STAGE_ICONS.general;
        const rightMeta = createElement("div", "ja-stage-top-meta");
        rightMeta.append(
          createElement("span", "ja-count-pill", `${items.length} ${items.length === 1 ? "خدمة" : items.length <= 10 ? "خدمات" : "خدمة"}`)
        );
        const radio = createElement("span", "ja-act-radio" + (isStageActive ? " is-checked" : ""));
        if (isStageActive) radio.innerHTML = CHECK_SVG;
        rightMeta.append(radio);
        top.append(iconBox, rightMeta);

        stCard.append(
          top,
          createElement("strong", "ja-stage-card-title", stageLabels[stKey] || stKey),
          createElement("p", "ja-stage-card-desc", STAGE_DESCRIPTIONS[stKey] || "اختر هذه المرحلة لعرض إجراءاتها المتاحة.")
        );
        stageGrid.append(stCard);
      }
      stageSec.append(stageGrid);
      mainCol.append(stageSec);
    }

    // 2.2 الخطوة الثانية: كروت الخدمات التابعة للمرحلة (مدمجة فيها بيانات الإجراء + أزرار الأهلية والتقديم بدون تكرار!)
    if (hasActions && state.selectedStage && stageGroups.has(state.selectedStage)) {
      const stageItems = stageGroups.get(state.selectedStage);
      const actionsSec = createElement("section", "ja-sc-section ja-animate");
      actionsSec.id = "ja-actions-section";
      actionsSec.append(
        createElement(
          "h3",
          "ja-sc-sec-title",
          hasMultiStages
            ? `2. الخدمات والإجراءات التابعة لـ «${stageLabels[state.selectedStage] || state.selectedStage}»`
            : "الخدمات والإجراءات المتاحة"
        ),
        createElement("p", "ja-sc-sec-sub", "اختر الخدمة للتحقق من شروطها أو اضغط «التقديم الآن» مباشرة.")
      );

      const gGrid = createElement("div", "ja-action-cards-grid" + (stageItems.length === 1 ? " is-single-item" : ""));

      for (const { act, originalIdx } of stageItems) {
        const isSelected = originalIdx === state.selectedActionIdx;
        const card = createElement("div", "ja-merged-act-card" + (isSelected ? " is-selected" : ""));
        card.setAttribute("role", "group");
        card.addEventListener("click", (e) => {
          if (e.target.closest("a, button")) return;
          state.selectedActionIdx = originalIdx;
          renderServiceCard(s, category);
        });

        const top = createElement("div", "ja-act-card-top");
        const badges = createElement("div", "ja-card-tags");
        badges.append(createElement("span", "badge badge-success", stageLabels[act.stage] || "إجراء"));
        if (act.operation) badges.append(createElement("span", "badge", act.operation));
        const radio = createElement("span", "ja-act-radio" + (isSelected ? " is-checked" : ""));
        if (isSelected) radio.innerHTML = CHECK_SVG;
        top.append(badges, radio);

        const bodyRow = createElement("div", "ja-merged-act-body");
        const infoCol = createElement("div", "ja-merged-act-info");
        infoCol.append(createElement("strong", "ja-merged-act-title", act.name));

        const extraCount = (act.eligibility || []).length;
        const metaRow = createElement("div", "ja-merged-act-meta");
        metaRow.append(
          createElement("span", null, `الرسوم: ${feeText}`),
          createElement("span", "ja-meta-dot", "•"),
          createElement("span", null, extraCount ? `${extraCount} شروط إضافية` : "بدون شروط إضافية")
        );
        infoCol.append(metaRow);

        const btnsCol = createElement("div", "ja-merged-act-btns");
        const eligBtn = createElement("button", "btn btn-outline", "التحقق من الأهلية");
        eligBtn.type = "button";
        eligBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (window.NaamaEligibilityDialog && typeof window.NaamaEligibilityDialog.open === "function") {
            window.NaamaEligibilityDialog.open(s, act);
          } else {
            window.location.href = serviceUrl(s, act);
          }
        });

        const applyBtn = createElement("a", "btn btn-primary", "التقديم الآن ←");
        applyBtn.href = urlOrPlatform(act.url || s.url);
        applyBtn.target = "_blank";
        applyBtn.rel = "noopener noreferrer";
        applyBtn.addEventListener("click", (e) => e.stopPropagation());

        btnsCol.append(eligBtn, applyBtn);
        bodyRow.append(infoCol, btnsCol);

        card.append(top, bodyRow);
        gGrid.append(card);
      }

      actionsSec.append(gGrid);
      mainCol.append(actionsSec);
    }

    // 2.3 للخدمة المستقلة فقط (بدون إجراءات فرعية): عرض بطاقة الجاهزية المدمجة
    if (!hasActions) {
      const summaryBox = createElement("section", "ja-integrated-summary ja-animate");
      summaryBox.id = "ja-integrated-summary";

      const sumHead = createElement("div", "ja-integrated-sum-head");
      const sumTitleWrap = createElement("div");
      sumTitleWrap.append(
        createElement("span", "ja-summary-ready-inline", "✓ جاهز للتقديم"),
        createElement("h3", "ja-integrated-sum-title", s.name)
      );
      const sumBtns = createElement("div", "ja-integrated-sum-btns");
      const eligBtn = createElement("button", "btn btn-outline", "التحقق من الأهلية");
      eligBtn.type = "button";
      eligBtn.addEventListener("click", () => {
        if (window.NaamaEligibilityDialog && typeof window.NaamaEligibilityDialog.open === "function") {
          window.NaamaEligibilityDialog.open(s, null);
        } else {
          window.location.href = serviceUrl(s);
        }
      });

      const applyBtn = createElement("a", "btn btn-primary", "ابدأ الخدمة عبر منصة نما ←");
      applyBtn.href = urlOrPlatform(s.url);
      applyBtn.target = "_blank";
      applyBtn.rel = "noopener noreferrer";
      sumBtns.append(eligBtn, applyBtn);
      sumHead.append(sumTitleWrap, sumBtns);
      summaryBox.append(sumHead);
      mainCol.append(summaryBox);
    }

    // 2.4 الشروط وخطوات التقديم (تظهر عند اختيار إجراء أو للخدمة المستقلة)
    if (showDecisionPanel) {
      const reqSec = createElement("section", "ja-sc-section ja-animate");
      reqSec.append(createElement("h3", "ja-sc-sec-title", "الشروط المطلوبة"));
      const reqGrid = createElement("div", "ja-req-split");

      const mainReqBox = createElement("div", "ja-req-box");
      mainReqBox.append(createElement("h4", "ja-req-box-title", "شروط الخدمة الرئيسية"));
      const mainReqs = s.eligibility || [];
      if (!mainReqs.length) {
        mainReqBox.append(createElement("p", "ja-req-empty", "لا توجد شروط أهلية مسبقة مسجلة للخدمة الرئيسية."));
      } else {
        const ul = createElement("ul", "ja-req-list");
        for (const key of mainReqs) {
          const li = createElement("li");
          const chk = createElement("span", "ja-req-check");
          chk.innerHTML = CHECK_SVG;
          li.append(chk, createElement("span", null, requirementLabel(key)));
          ul.append(li);
        }
        mainReqBox.append(ul);
      }
      reqGrid.append(mainReqBox);

      const extraReqBox = createElement("div", "ja-req-box is-extra");
      extraReqBox.append(
        createElement("h4", "ja-req-box-title", chosenAct ? `شروط إضافية لإجراء: ${chosenAct.name}` : "شروط إضافية")
      );
      const extraReqs = (chosenAct && chosenAct.eligibility) || [];
      if (!extraReqs.length) {
        extraReqBox.append(createElement("p", "ja-req-empty", "لا توجد شروط إضافية خاصة بهذا الإجراء؛ تُطبق شروط الخدمة الرئيسية فقط."));
      } else {
        const ul = createElement("ul", "ja-req-list");
        for (const key of extraReqs) {
          const li = createElement("li");
          const chk = createElement("span", "ja-req-check");
          chk.innerHTML = CHECK_SVG;
          li.append(chk, createElement("span", null, requirementLabel(key)));
          ul.append(li);
        }
        extraReqBox.append(ul);
      }
      reqGrid.append(extraReqBox);
      reqSec.append(reqGrid);
      mainCol.append(reqSec);

      const stepsSec = createElement("section", "ja-sc-section ja-animate");
      stepsSec.append(createElement("h3", "ja-sc-sec-title", "خطوات التقديم"));
      const ol = createElement("ol", "ja-steps-list");
      const stepsList = [
        chosenAct
          ? `تأكد أن الإجراء المختار هو «${chosenAct.name}» من لوحة اختيارك الحالي.`
          : "راجع تفاصيل الخدمة ومتطلباتها الأساسية في لوحة اختيارك الحالي.",
        "تحقق من أهليتك عبر زر «التحقق من أهلية هذا الإجراء».",
        "اضغط «التقديم على هذا الإجراء» وسجّل الدخول عبر النفاذ الوطني الموحد في بوابة نما.",
        "عبّئ بيانات الطلب وأرفق المستندات المطلوبة ثم أرسل الطلب للمعالجة.",
      ];
      stepsList.forEach((txt, i) => {
        const li = createElement("li");
        li.append(createElement("span", "ja-step-num", String(i + 1)), createElement("span", null, txt));
        ol.append(li);
      });
      stepsSec.append(ol);
      mainCol.append(stepsSec);

      const moreDetails = createElement("details", "ja-more-details");
      const summary = createElement("summary", "ja-more-summary", "تفاصيل إضافية عن الخدمة ▾");
      const moreGrid = createElement("div", "ja-more-grid");
      const detailPairs = [
        ["النشاط الرئيسي", s.domainTitle],
        ["الفئة", s.categoryTitle],
        ["القطاع التنظيمي", s.sector || "—"],
        ["النظام / القناة", s.system || "بوابة نما الإلكترونية"],
      ];
      for (const [lbl, val] of detailPairs) {
        const cell = createElement("div", "ja-more-cell");
        cell.append(createElement("span", null, lbl), createElement("strong", null, val));
        moreGrid.append(cell);
      }
      const fullLink = createElement("a", "btn btn-light", "فتح صفحة الخدمة الكاملة في الدليل ←");
      fullLink.href = serviceUrl(s, chosenAct);
      moreDetails.append(summary, moreGrid, fullLink);
      mainCol.append(moreDetails);
    }

    layout.append(mainCol);
    article.append(layout);
    wrap.append(article);

    // خدمات ذات صلة
    if (related.length) {
      const relBox = createElement("div", "ja-related-box");
      relBox.append(createElement("h3", "ja-related-title", "خدمات ذات صلة في نفس الفئة"));
      const relGrid = createElement("div", "ja-grid-2");
      for (const r of related) {
        const rBtn = createElement("button", "ja-related-item");
        rBtn.type = "button";
        rBtn.addEventListener("click", () => selectService(r.id));
        const rInfo = createElement("div");
        rInfo.append(
          createElement("p", "ja-related-name", r.name),
          createElement("p", "ja-related-meta", `${r.system || "بوابة نما"} • ${describeFee(r.fee)}`)
        );
        const rArrow = createElement("span", "ja-related-arrow");
        rArrow.innerHTML = CHEVRON_LEFT;
        rBtn.append(rInfo, rArrow);
        relGrid.append(rBtn);
      }
      relBox.append(relGrid);
      wrap.append(relBox);
    }

    contentEl.replaceChildren(wrap);
  }

  /* =========================================================================
     9. البحث الذكي الفوري (Omnibox Dropdown)
     ========================================================================= */
  function hideSearchDropdown() {
    const dd = document.getElementById("search-dropdown");
    if (dd) dd.hidden = true;
  }

  function renderSearchDropdown(rawQuery) {
    const dd = document.getElementById("search-dropdown");
    if (!dd) return;
    const q = rawQuery.trim();
    if (!q || q.length < 2) {
      dd.hidden = true;
      return;
    }

    const allHits = smartSearch(searchIndex, q);
    const filteredHits = allHits.filter((h) => matchesBeneficiary(h.service));
    dd.replaceChildren();
    dd.hidden = false;

    if (!filteredHits.length) {
      const empty = createElement("div", "ja-dd-empty");
      empty.append(createElement("p", "ja-dd-empty-title", `لا توجد نتائج مطابقة لـ «${q}»`));
      if (state.beneficiary !== "all" && allHits.length > 0) {
        empty.append(createElement("p", "ja-dd-empty-sub", `توجد ${formatCountAr(allHits.length)} مطابقة لفئات مستفيدين أخرى.`));
        const showAllBtn = createElement("button", "btn btn-primary", `عرض النتائج لجميع المستفيدين (${allHits.length})`);
        showAllBtn.type = "button";
        showAllBtn.addEventListener("click", () => {
          state.beneficiary = "all";
          renderAll();
          renderSearchDropdown(q);
        });
        empty.append(showAllBtn);
      } else {
        empty.append(createElement("p", "ja-dd-empty-sub", "جرّب كلمات أخرى مثل: رخصة بئر، سجل مربي، عمالة زراعية، استيراد."));
      }
      dd.append(empty);
      return;
    }

    const head = createElement("div", "ja-dd-head");
    head.append(createElement("span", null, `تم العثور على ${formatCountAr(filteredHits.length)}`));
    if (state.beneficiary !== "all") {
      head.append(createElement("span", "ja-dd-ben", `فئة: ${BENEFICIARY_MAP[state.beneficiary].label}`));
    }
    dd.append(head);

    const list = createElement("div", "ja-dd-list");
    for (const hit of filteredHits.slice(0, 10)) {
      const s = serviceById.get(hit.service.id) || hit.service;
      const item = createElement("button", "ja-dd-item");
      item.type = "button";
      item.addEventListener("click", () => openServiceDirect(s.id));

      const left = createElement("div", "ja-dd-item-left");
      const titleP = createElement("p", "ja-dd-item-title");
      titleP.innerHTML = highlightText(s.name, q);
      const pathP = createElement("p", "ja-dd-item-path", `${s.domainTitle || s.sector || ""} ‹ ${s.categoryTitle || s.category || ""}`);
      left.append(titleP, pathP);

      const feeSpan = createElement("span", "ja-dd-item-fee", describeFee(s.fee));
      item.append(left, feeSpan);
      list.append(item);
    }
    dd.append(list);
  }

  /* =========================================================================
     10. أدوات الوصول الشامل والإشعارات
     ========================================================================= */
  function adjustFontSize(delta) {
    state.fontScaleStep = Math.max(-1, Math.min(2, state.fontScaleStep + delta));
    const scale = 1 + state.fontScaleStep * 0.08;
    document.documentElement.style.fontSize = `${(16 * scale).toFixed(1)}px`;
  }

  let toastTimer;
  function showToast(msg, type = "success") {
    const el = document.getElementById("toast");
    if (!el) return;
    clearTimeout(toastTimer);
    el.className = `ja-toast is-${type}`;
    el.replaceChildren(createElement("span", "ja-toast-dot"), createElement("span", null, msg));
    el.hidden = false;
    toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
  }

  /* =========================================================================
     11. التهيئة ومستمعات الأحداث
     ========================================================================= */
  const popularEl = document.getElementById("popular-tags");
  const searchInput = document.getElementById("search-input");
  const clearBtn = document.getElementById("clear-search-btn");

  if (popularEl) {
    for (const term of POPULAR_QUERIES.slice(0, 6)) {
      const tag = createElement("button", "ja-popular-tag", term);
      tag.type = "button";
      tag.addEventListener("click", () => {
        searchInput.value = term;
        if (clearBtn) clearBtn.hidden = false;
        renderSearchDropdown(term);
        searchInput.focus();
      });
      popularEl.append(tag);
    }
  }

  if (searchInput) {
    const initialQ = new URLSearchParams(location.search).get("q") || "";
    if (initialQ) {
      searchInput.value = initialQ;
      if (clearBtn) clearBtn.hidden = false;
      setTimeout(() => renderSearchDropdown(initialQ), 100);
    }

    searchInput.addEventListener("input", (e) => {
      const val = e.target.value;
      if (clearBtn) clearBtn.hidden = !val.trim();
      renderSearchDropdown(val);
    });
    searchInput.addEventListener("focus", (e) => {
      if (e.target.value.trim().length >= 2) renderSearchDropdown(e.target.value);
    });
  }

  if (clearBtn && searchInput) {
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      clearBtn.hidden = true;
      hideSearchDropdown();
      searchInput.focus();
    });
  }

  const incBtn = document.getElementById("font-inc-btn");
  const decBtn = document.getElementById("font-dec-btn");
  if (incBtn) incBtn.addEventListener("click", () => adjustFontSize(1));
  if (decBtn) decBtn.addEventListener("click", () => adjustFontSize(-1));

  const sheetOverlay = document.getElementById("mobile-sheet-overlay");
  const sheetClose = document.getElementById("mobile-sheet-close");
  if (sheetOverlay) sheetOverlay.addEventListener("click", closeAllMenus);
  if (sheetClose) sheetClose.addEventListener("click", closeAllMenus);

  document.addEventListener("click", (e) => {
    if (state.openDropdown && !e.target.closest("[data-chip-wrapper]")) {
      closeAllMenus();
    }
    if (!e.target.closest("#search-container")) {
      hideSearchDropdown();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllMenus();
      hideSearchDropdown();
    }
  });

  // دعم فتح نوع مستفيد أو خدمة مباشرة من الرابط
  const urlParams = new URLSearchParams(location.search);
  const hashType = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/")[0];
  if (hashType && BENEFICIARY_MAP[hashType]) {
    state.beneficiary = hashType;
  }
  const initialServiceId = urlParams.get("service");
  const initialTab = urlParams.get("tab");
  const initialCatId = urlParams.get("category");
  if (initialServiceId && serviceById.has(initialServiceId)) {
    const found = serviceById.get(initialServiceId);
    state.domainId = found.domainId;
    state.categoryId = found.categoryId;
    state.serviceId = found.id;
    if (initialTab) state.activeTab = initialTab;
  } else if (initialCatId) {
    for (const d of DOMAINS) {
      const cat = d.categories.find((c) => c.id === initialCatId);
      if (cat) {
        state.domainId = d.id;
        state.categoryId = cat.id;
        break;
      }
    }
  }

  renderAll();
})();

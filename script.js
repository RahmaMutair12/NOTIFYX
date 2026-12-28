
document.addEventListener("DOMContentLoaded", () => {

  // =====================================
  // NOTIFYX - SMART NOTIFICATION SYSTEM
  // =====================================

  const $ = id => document.getElementById(id);

  const STORAGE = {
    notifications: "notifyx_notifications",
    account: "notifyx_account",
    settings: "notifyx_settings"
  };

  const SOURCES = [
    {
      name: "WhatsApp",
      icon: "◉",
      color: "#48d66f",
      description: "رسائل ومحادثات WhatsApp."
    },
    {
      name: "Messages",
      icon: "▤",
      color: "#43d5b8",
      description: "الرسائل النصية القصيرة SMS."
    },
    {
      name: "Telegram",
      icon: "➤",
      color: "#56aaff",
      description: "رسائل ومحادثات Telegram."
    },
    {
      name: "Gmail",
      icon: "✉",
      color: "#ff6f80",
      description: "إشعارات البريد الإلكتروني."
    },
    {
      name: "Vodafone Cash",
      icon: "◆",
      color: "#e94b58",
      description: "إشعارات الخدمات المالية التي تظهر على الهاتف."
    },
    {
      name: "Orange",
      icon: "●",
      color: "#ff9d35",
      description: "إشعارات خدمات Orange."
    },
    {
      name: "Etisalat",
      icon: "◈",
      color: "#55d8b1",
      description: "إشعارات خدمات Etisalat."
    }
  ];

  const demoNotifications = [
    {
      id: 1,
      app: "WhatsApp",
      sender: "أحمد",
      message: "السلام عليكم، هل انتهيتم من التصميم؟",
      at: Date.now() - 120000,
      read: false
    },
    {
      id: 2,
      app: "Messages",
      sender: "شركة الشحن",
      message: "طلبك في الطريق. يمكنك متابعة حالة الطلب.",
      at: Date.now() - 300000,
      read: false
    },
    {
      id: 3,
      app: "Telegram",
      sender: "سارة",
      message: "تم إرسال الملفات المطلوبة.",
      at: Date.now() - 600000,
      read: true
    },
    {
      id: 4,
      app: "Gmail",
      sender: "إدارة المشروع",
      message: "تم استلام طلبك بنجاح.",
      at: Date.now() - 900000,
      read: true
    },
    {
      id: 5,
      app: "WhatsApp",
      sender: "محمد",
      message: "سأرسل لك التحديثات الجديدة قريباً.",
      at: Date.now() - 1500000,
      read: false
    },
    {
      id: 6,
      app: "Vodafone Cash",
      sender: "إشعار خدمة",
      message: "هذا إشعار تجريبي لخدمة مالية.",
      at: Date.now() - 2400000,
      read: true
    }
  ];

  let notifications = loadData(
    STORAGE.notifications,
    demoNotifications
  );

  let settings = loadData(STORAGE.settings, {
    sound: true,
    alerts: true,
    save: true
  });

  let authMode = "login";
  let muted = false;
  let paused = false;
  let audio = null;
  let toastTimer = null;
  let clearTimer = null;
  let phoneConnected = false;

  // =====================================
  // STORAGE
  // =====================================

  function loadData(key, fallback) {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveNotifications() {
    if (settings.save) {
      localStorage.setItem(
        STORAGE.notifications,
        JSON.stringify(notifications)
      );
    }
  }

  function saveSettings() {
    localStorage.setItem(
      STORAGE.settings,
      JSON.stringify(settings)
    );
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function getSource(name) {
    return SOURCES.find(s => s.name === name) || {
      name,
      icon: "♧",
      color: "#168dff",
      description: "مصدر إشعار آخر."
    };
  }

  function getDate(time) {
    return new Date(time).toLocaleString("ar-EG", {
      dateStyle: "full",
      timeStyle: "short"
    });
  }

  function getShortDate(time) {
    return new Date(time).toLocaleString("ar-EG", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  // =====================================
  // AUTHENTICATION - DEMO ONLY
  // =====================================

  const demoAccount = {
    name: "مدير NOTIFYX",
    email: "demo@notifyx.com",
    password: "Notifyx123"
  };

  function getAccount() {
    return loadData(STORAGE.account, null);
  }

  function showAuth() {
    $("authScreen").hidden = false;
    $("app").hidden = true;
  }

  function showApp() {
    const account = getAccount();

    $("authScreen").hidden = true;
    $("app").hidden = false;

    $("adminName").textContent =
      account?.name || demoAccount.name;

    renderAll();
    updateSettingsUI();
    updateDate();
  }

  function setAuthMode(mode) {
    authMode = mode;

    document.querySelectorAll(".auth-tab").forEach(tab => {
      tab.classList.toggle(
        "active",
        tab.dataset.auth === mode
      );
    });

    const register = mode === "register";

    $("authName").hidden = !register;
    $("nameLabel").hidden = !register;
    $("authName").required = register;

    $("authSubmit").textContent = register
      ? "إنشاء الحساب"
      : "تسجيل الدخول";

    $("authError").textContent = "";
  }

  document.querySelectorAll(".auth-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      setAuthMode(tab.dataset.auth);
    });
  });

  $("authForm").addEventListener("submit", event => {
    event.preventDefault();

    const email = $("authEmail").value.trim().toLowerCase();
    const password = $("authPassword").value;
    const name = $("authName").value.trim();

    let account = getAccount();

    if (authMode === "register") {

      if (name.length < 2) {
        $("authError").textContent =
          "اكتبي اسم المدير بشكل صحيح.";
        return;
      }

      if (account) {
        $("authError").textContent =
          "يوجد حساب مسجل بالفعل على هذا الجهاز.";
        return;
      }

      account = {
        name,
        email,
        password
      };

      localStorage.setItem(
        STORAGE.account,
        JSON.stringify(account)
      );

    } else {

      const validDemo =
        email === demoAccount.email &&
        password === demoAccount.password;

      const validAccount =
        account &&
        email === account.email &&
        password === account.password;

      if (!validDemo && !validAccount) {
        $("authError").textContent =
          "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
        return;
      }

      if (validDemo && !account) {
        localStorage.setItem(
          STORAGE.account,
          JSON.stringify(demoAccount)
        );
      }
    }

    $("authPassword").value = "";
    $("authError").textContent = "";

    showApp();
    toast("مرحباً بك في NOTIFYX!");
  });

  $("showPassword").addEventListener("change", event => {
    $("authPassword").type =
      event.target.checked ? "text" : "password";
  });

  $("logoutBtn").addEventListener("click", () => {
    if (confirm("هل تريد تسجيل الخروج؟")) {
      showAuth();
      toast("تم تسجيل الخروج من العرض.");
    }
  });

  // =====================================
  // NAVIGATION
  // =====================================

  const pageNames = {
    dashboard: "لوحة التحكم",
    notifications: "مركز الإشعارات",
    sources: "مصادر الرسائل",
    phone: "ربط الهاتف",
    analytics: "الإحصائيات والتحليلات",
    settings: "الإعدادات والخصوصية"
  };

  function openPage(page) {
    if (!$(page)) return;

    document.querySelectorAll(".page").forEach(section => {
      section.classList.remove("active-page");
    });

    $(page).classList.add("active-page");

    document.querySelectorAll(".nav-link").forEach(link => {
      link.classList.toggle(
        "active",
        link.dataset.page === page
      );
    });

    $("pageTitle").textContent = pageNames[page];

    $("sidebar").classList.remove("open");

    if (page === "notifications") renderNotifications();
    if (page === "analytics") renderAnalytics();
    if (page === "sources") renderSources();
  }

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      openPage(link.dataset.page);
    });
  });

  document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
      openPage(button.dataset.go);
    });
  });

  $("menuToggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
  });

  $("topNotification").addEventListener("click", () => {
    openPage("notifications");
  });

  // =====================================
  // NOTIFICATION RENDERING
  // =====================================

  function notificationHTML(item) {
    const source = getSource(item.app);

    return `
      <article class="notification-card ${item.read ? "" : "unread"}">

        <div class="source-icon"
             style="--source-color:${source.color}">
          ${source.icon}
        </div>

        <div class="notification-info">
          <h4>${escapeHTML(item.sender)}</h4>
          <p>${escapeHTML(item.message)}</p>
          <small>
            ${escapeHTML(item.app)} · ${getShortDate(item.at)}
            · <span class="status-dot ${item.read ? "read" : ""}"></span>
            ${item.read ? "مقروء" : "جديد"}
          </small>
        </div>

        <div class="notification-actions">
          <button class="mini-action"
                  data-action="details"
                  data-id="${item.id}">
            عرض
          </button>

          <button class="mini-action"
                  data-action="read"
                  data-id="${item.id}">
            ${item.read ? "✓" : "مقروء"}
          </button>

          <button class="mini-action"
                  data-action="delete"
                  data-id="${item.id}">
            حذف
          </button>
        </div>

      </article>
    `;
  }

  function renderNotifications() {
    const search = $("searchInput").value.trim().toLowerCase();
    const sourceFilter = $("sourceFilter").value;
    const statusFilter = $("statusFilter").value;

    const filtered = notifications
      .filter(item => {
        const matchesSearch =
          item.sender.toLowerCase().includes(search) ||
          item.message.toLowerCase().includes(search) ||
          item.app.toLowerCase().includes(search);

        const matchesSource =
          sourceFilter === "all" ||
          item.app === sourceFilter;

        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "read" && item.read) ||
          (statusFilter === "unread" && !item.read);

        return matchesSearch && matchesSource && matchesStatus;
      })
      .sort((a, b) => b.at - a.at);

    $("notificationList").innerHTML =
      filtered.map(notificationHTML).join("");

    $("emptyState").hidden = filtered.length > 0;
  }

  $("searchInput").addEventListener("input", renderNotifications);
  $("sourceFilter").addEventListener("change", renderNotifications);
  $("statusFilter").addEventListener("change", renderNotifications);

  // =====================================
  // NOTIFICATION ACTIONS
  // =====================================

  function markAllRead() {
    notifications.forEach(item => item.read = true);

    saveNotifications();
    renderAll();
    toast("تم تعليم جميع الإشعارات كمقروءة.");
  }

  function clearNotifications() {
    if (!notifications.length) {
      toast("لا توجد إشعارات لمسحها.");
      return;
    }

    if (!confirm("هل أنت متأكد من حذف جميع الإشعارات؟")) {
      return;
    }

    notifications = [];

    saveNotifications();
    renderAll();
    toast("تم مسح جميع الإشعارات.");
  }

  function notificationAction(action, id) {
    const item = notifications.find(
      notification => notification.id === Number(id)
    );

    if (!item) return;

    if (action === "read") {
      item.read = true;
      saveNotifications();
      renderAll();
      toast("تم تحديث حالة الإشعار.");
    }

    if (action === "delete") {
      notifications = notifications.filter(
        notification => notification.id !== item.id
      );

      saveNotifications();
      renderAll();
      toast("تم حذف الإشعار.");
    }

    if (action === "details") {
      showDetails(item);
    }
  }

  $("notificationList").addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    notificationAction(
      button.dataset.action,
      button.dataset.id
    );
  });

  $("readAll").addEventListener("click", markAllRead);
  $("clear").addEventListener("click", clearNotifications);
  $("quickRead").addEventListener("click", markAllRead);

  // =====================================
  // DETAILS MODAL
  // =====================================

  function showDetails(item) {
    const source = getSource(item.app);

    $("detailContent").innerHTML = `
      <div class="detail-item">
        اسم المرسل
        <span>${escapeHTML(item.sender)}</span>
      </div>

      <div class="detail-item">
        محتوى الإشعار
        <span>${escapeHTML(item.message)}</span>
      </div>

      <div class="detail-item">
        المصدر
        <span>${escapeHTML(item.app)}</span>
      </div>

      <div class="detail-item">
        وقت الوصول
        <span>${getDate(item.at)}</span>
      </div>

      <div class="detail-item">
        الحالة
        <span>${item.read ? "مقروء" : "غير مقروء"}</span>
      </div>
    `;

    $("detailModal").hidden = false;

    item.read = true;
    saveNotifications();
    renderAll();
  }

  $("closeModal").addEventListener("click", () => {
    $("detailModal").hidden = true;
  });

  $("detailModal").addEventListener("click", event => {
    if (event.target === $("detailModal")) {
      $("detailModal").hidden = true;
    }
  });

  // =====================================
  // NEW NOTIFICATIONS
  // =====================================

  function addNotification(app, sender, message) {
    const item = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      app,
      sender,
      message,
      at: Date.now(),
      read: false
    };

    notifications.unshift(item);

    saveNotifications();
    renderAll();

    if (!paused && settings.alerts) {
      showToastNotification(item);
    }

    if (!muted && settings.sound) {
      playSound();
    }

    return item;
  }

  function showToastNotification(item) {
    const source = getSource(item.app);

    $("toast").innerHTML = `
      <strong>${source.icon} إشعار جديد - ${escapeHTML(item.app)}</strong>
      <div>${escapeHTML(item.sender)}</div>
      <div>${escapeHTML(item.message)}</div>
    `;

    $("toast").hidden = false;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      $("toast").hidden = true;
    }, 4500);
  }

  function toast(message) {
    $("toast").textContent = message;
    $("toast").hidden = false;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      $("toast").hidden = true;
    }, 3000);
  }

  function playSound() {
    try {
      audio ||= new (
        window.AudioContext || window.webkitAudioContext
      )();

      if (audio.state === "suspended") {
        audio.resume();
      }

      const oscillator = audio.createOscillator();
      const gain = audio.createGain();

      oscillator.frequency.value = 850;
      gain.gain.value = 0.12;

      oscillator.connect(gain);
      gain.connect(audio.destination);

      oscillator.start();
      oscillator.stop(audio.currentTime + 0.18);

    } catch (error) {
      console.log("Audio is not available.");
    }
  }

  document.addEventListener("click", () => {
    if (audio && audio.state === "suspended") {
      audio.resume();
    }
  }, { once: true });

  $("testNotification").addEventListener("click", () => {
    const examples = [
      {
        app: "WhatsApp",
        sender: "أحمد",
        message: "مرحباً! هذا إشعار تجريبي جديد من NOTIFYX."
      },
      {
        app: "Telegram",
        sender: "سارة",
        message: "تم إرسال رسالة جديدة إليك."
      },
      {
        app: "Gmail",
        sender: "فريق المشروع",
        message: "لديك رسالة بريد إلكتروني جديدة."
      },
      {
        app: "Messages",
        sender: "خدمة الرسائل",
        message: "هذا مثال على إشعار SMS تجريبي."
      },
      {
        app: "Orange",
        sender: "خدمات Orange",
        message: "هذا نموذج إشعار تجريبي."
      }
    ];

    const example = examples[
      Math.floor(Math.random() * examples.length)
    ];

    addNotification(
      example.app,
      example.sender,
      example.message
    );
  });

  // =====================================
  // SOUND & PAUSE CONTROLS
  // =====================================

  function updateControlButtons() {
    $("mute").textContent = muted
      ? "♫ تشغيل الصوت"
      : "♫ كتم الصوت";

    $("pause").textContent = paused
      ? "▶ استئناف التنبيهات"
      : "Ⅱ إيقاف التنبيهات";

    $("quickMute").textContent = muted
      ? "♫ تشغيل الصوت"
      : "♫ كتم الصوت";

    $("quickPause").textContent = paused
      ? "▶ استئناف التنبيهات"
      : "Ⅱ إيقاف التنبيهات";

    $("mute").setAttribute("aria-pressed", muted);
    $("pause").setAttribute("aria-pressed", paused);
  }

  $("mute").addEventListener("click", () => {
    muted = !muted;
    updateControlButtons();

    toast(muted ? "تم كتم الصوت." : "تم تشغيل الصوت.");
  });

  $("pause").addEventListener("click", () => {
    paused = !paused;
    updateControlButtons();

    toast(
      paused
        ? "تم إيقاف التنبيهات."
        : "تم استئناف التنبيهات."
    );
  });

  $("quickMute").addEventListener("click", () => {
    muted = !muted;
    updateControlButtons();
    toast(muted ? "تم كتم الصوت." : "تم تشغيل الصوت.");
  });

  $("quickPause").addEventListener("click", () => {
    paused = !paused;
    updateControlButtons();

    toast(
      paused
        ? "تم إيقاف التنبيهات."
        : "تم استئناف التنبيهات."
    );
  });

  $("quickTest").addEventListener("click", () => {
    $("testNotification").click();
    openPage("notifications");
  });

  // =====================================
  // SOURCES
  // =====================================

  function renderSources() {
    $("sourceCards").innerHTML = SOURCES.map(source => {
      const count = notifications.filter(
        item => item.app === source.name
      ).length;

      return `
        <div class="source-card">
          <div class="source-icon"
               style="--source-color:${source.color}">
            ${source.icon}
          </div>

          <h3>${source.name}</h3>
          <p>${source.description}</p>

          <span class="source-tag">
            ${count} إشعار تجريبي
          </span>
        </div>
      `;
    }).join("");
  }

  // =====================================
  // CHARTS & ANALYTICS
  // =====================================

  function chartHTML(source, count, max) {
    const percent = max
      ? Math.max(3, count / max * 100)
      : 0;

    return `
      <div class="chart-row">
        <div class="chart-label">
          <span>${escapeHTML(source)}</span>
          <strong>${count}</strong>
        </div>

        <div class="chart-track">
          <div class="chart-fill"
               style="width:${percent}%">
          </div>
        </div>
      </div>
    `;
  }

  function renderCharts() {
    const counts = SOURCES.map(source => ({
      name: source.name,
      count: notifications.filter(
        item => item.app === source.name
      ).length
    }));

    const max = Math.max(
      1,
      ...counts.map(item => item.count)
    );

    const html = counts.map(item =>
      chartHTML(item.name, item.count, max)
    ).join("");

    $("sourceChart").innerHTML = html;
    $("analyticsChart").innerHTML = html;
  }

  function renderAnalytics() {
    const total = notifications.length;
    const read = notifications.filter(item => item.read).length;
    const unread = total - read;
    const active = new Set(notifications.map(item => item.app)).size;

    $("analyticsTotal").textContent = total;
    $("analyticsRead").textContent = read;
    $("analyticsUnread").textContent = unread;
    $("analyticsSources").textContent = active;

    renderCharts();
  }

  // =====================================
  // PHONE CONNECTION - SIMULATION
  // =====================================

  function updatePhoneStatus() {
    const status = $("phoneStatus");

    status.className = "connection-status " +
      (phoneConnected ? "connected" : "disconnected");

    status.innerHTML = phoneConnected
      ? '<span class="online-dot"></span> اتصال تجريبي نشط'
      : '<span class="online-dot"></span> غير متصل - وضع تجريبي';
  }

  $("connectPhone").addEventListener("click", () => {
    phoneConnected = true;
    updatePhoneStatus();

    toast("تم تشغيل محاكاة اتصال الهاتف.");
  });

  $("disconnectPhone").addEventListener("click", () => {
    phoneConnected = false;
    updatePhoneStatus();

    toast("تم فصل محاكاة الاتصال.");
  });

  // =====================================
  // SETTINGS
  // =====================================

  function updateSettingsUI() {
    $("soundSetting").checked = settings.sound;
    $("alertsSetting").checked = settings.alerts;
    $("saveSetting").checked = settings.save;
  }

  $("soundSetting").addEventListener("change", event => {
    settings.sound = event.target.checked;
    saveSettings();
    toast("تم تحديث إعدادات الصوت.");
  });

  $("alertsSetting").addEventListener("change", event => {
    settings.alerts = event.target.checked;
    saveSettings();
    toast("تم تحديث إعدادات التنبيهات.");
  });

  $("saveSetting").addEventListener("change", event => {
    settings.save = event.target.checked;

    if (settings.save) {
      saveNotifications();
    } else {
      localStorage.removeItem(STORAGE.notifications);
    }

    saveSettings();
    toast("تم تحديث إعدادات حفظ البيانات.");
  });

  $("deleteData").addEventListener("click", () => {
    if (!confirm("سيتم حذف جميع بيانات العرض المحفوظة. هل أنت متأكد؟")) {
      return;
    }

    notifications = [];
    saveNotifications();

    renderAll();
    toast("تم حذف بيانات العرض.");
  });

  // =====================================
  // DASHBOARD
  // =====================================

  function renderDashboard() {
    const total = notifications.length;
    const unread = notifications.filter(item => !item.read).length;
    const read = total - unread;

    $("totalCount").textContent = total;
    $("unreadCount").textContent = unread;
    $("readCount").textContent = read;

    $("sourceCount").textContent =
      new Set(notifications.map(item => item.app)).size;

    $("navCount").textContent = unread;
    $("topBadge").textContent = unread;

    const recent = [...notifications]
      .sort((a, b) => b.at - a.at)
      .slice(0, 4);

    $("recentList").innerHTML = recent.length
      ? recent.map(notificationHTML).join("")
      : '<p class="empty-state">لا توجد إشعارات حتى الآن.</p>';

    renderCharts();
  }

  $("recentList").addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    notificationAction(
      button.dataset.action,
      button.dataset.id
    );
  });

  function renderAll() {
    renderDashboard();
    renderNotifications();
    renderSources();
    renderAnalytics();
    updateControlButtons();
    updatePhoneStatus();
  }

  function updateDate() {
    $("currentDate").textContent =
      new Date().toLocaleDateString("ar-EG", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });
  }

  // =====================================
  // START APPLICATION
  // =====================================

  setAuthMode("login");

  // دخول تجريبي تلقائي غير مفعل:
  // استخدمي بيانات العرض الموجودة في شاشة الدخول.

  showAuth();

});

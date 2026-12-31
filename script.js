
document.addEventListener("DOMContentLoaded", () => {

  const $ = id => document.getElementById(id);

  // =====================================
  // NOTIFYX DATA
  // =====================================

  const STORAGE = {
    account: "notifyx_account_v2",
    notifications: "notifyx_data_v2",
    settings: "notifyx_settings_v2"
  };

  const SOURCES = [
    {name:"WhatsApp", icon:"◉", color:"#42d879"},
    {name:"Messages", icon:"▤", color:"#20c9b2"},
    {name:"Telegram", icon:"➤", color:"#56aaff"},
    {name:"Gmail", icon:"✉", color:"#ff7185"},
    {name:"Vodafone Cash", icon:"◆", color:"#ed6571"},
    {name:"Orange", icon:"●", color:"#ffa43d"},
    {name:"Etisalat", icon:"◈", color:"#52d8b5"}
  ];

  const initialNotifications = [
    {
      id:1,
      app:"WhatsApp",
      sender:"أحمد",
      message:"السلام عليكم، هل انتهيتم من التصميم؟",
      at:Date.now()-120000,
      read:false
    },
    {
      id:2,
      app:"Messages",
      sender:"شركة الشحن",
      message:"طلبك في الطريق. يمكنك متابعة حالة الطلب.",
      at:Date.now()-300000,
      read:false
    },
    {
      id:3,
      app:"Telegram",
      sender:"سارة",
      message:"تم إرسال الملفات المطلوبة.",
      at:Date.now()-600000,
      read:true
    },
    {
      id:4,
      app:"Gmail",
      sender:"إدارة المشروع",
      message:"تم استلام طلبك بنجاح.",
      at:Date.now()-900000,
      read:true
    },
    {
      id:5,
      app:"WhatsApp",
      sender:"محمد",
      message:"سأرسل لك التحديثات الجديدة قريباً.",
      at:Date.now()-1500000,
      read:false
    },
    {
      id:6,
      app:"Vodafone Cash",
      sender:"إشعار خدمة",
      message:"هذا إشعار تجريبي لخدمة مالية.",
      at:Date.now()-2400000,
      read:true
    }
  ];

  function readStorage(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  }

  let account = null;
  let notifications = [];
  let cloudUnsubscribe = null;
  const firebaseAuth = firebase.auth();
  const firestore = firebase.firestore();

  let settings = readStorage(STORAGE.settings, {
    sound:true,
    alerts:true,
    save:true
  });

  let muted = false;
  let paused = false;
  let phoneConnected = false;
  let authMode = "login";
  let audio = null;
  let toastTimer = null;

  // =====================================
  // SAVE DATA
  // =====================================

  async function saveNotifications(deleteIds = []) {
    if (!account) return;
    try {
      const collection = firestore.collection("users").doc(account.uid).collection("notifications");
      const batch = firestore.batch();
      deleteIds.forEach(id => batch.delete(collection.doc(String(id))));
      notifications.forEach(item => batch.set(collection.doc(String(item.id)), {
        app: String(item.app || ""), sender: String(item.sender || ""),
        message: String(item.message || ""), at: Number(item.at || Date.now()),
        read: Boolean(item.read)
      }, { merge: true }));
      await batch.commit();
    } catch (error) {
      console.error("NOTIFYX cloud save failed", error);
      toast("تعذر حفظ التغييرات على السحابة. راجعي اتصالك وقواعد Firestore.");
    }
  }

  function watchCloudNotifications() {
    if (cloudUnsubscribe) cloudUnsubscribe();
    if (!account) return;
    cloudUnsubscribe = firestore.collection("users").doc(account.uid)
      .collection("notifications").orderBy("at", "desc").limit(300)
      .onSnapshot(snapshot => {
        notifications = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderAll();
      }, error => {
        console.error("NOTIFYX cloud listener failed", error);
        toast("تعذر تحميل إشعارات الحساب من Firestore.");
      });
  }

  function saveSettings() {
    localStorage.setItem(
      STORAGE.settings,
      JSON.stringify(settings)
    );
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    })[char]);
  }

  function getSource(name) {
    return SOURCES.find(s => s.name === name) ||
      {name,icon:"♧",color:"#20b9c8"};
  }

  function formatDate(time) {
    return new Date(time).toLocaleString("ar-EG", {
      dateStyle:"full",
      timeStyle:"short"
    });
  }

  function shortDate(time) {
    return new Date(time).toLocaleString("ar-EG", {
      day:"numeric",
      month:"short",
      hour:"2-digit",
      minute:"2-digit"
    });
  }

  // =====================================
  // TOAST
  // =====================================

  function toast(message) {
    $("toast").textContent = message;
    $("toast").hidden = false;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      $("toast").hidden = true;
    }, 3500);
  }

  // =====================================
  // FIREBASE AUTHENTICATION
  // =====================================

  function setAuthMode(mode) {
    authMode = mode;
    document.querySelectorAll(".auth-tab").forEach(tab => {
      tab.classList.toggle("active", tab.dataset.auth === mode);
    });
    const registering = mode === "register";
    $("nameLabel").hidden = !registering;
    $("authName").hidden = !registering;
    $("authName").required = registering;
    $("authSubmit").textContent = registering ? "إنشاء الحساب" : "تسجيل الدخول";
    $("authError").textContent = "";
  }

  document.querySelectorAll(".auth-tab").forEach(tab => {
    tab.addEventListener("click", () => setAuthMode(tab.dataset.auth));
  });

  function showAuth() {
    $("authScreen").hidden = false;
    $("app").hidden = true;
  }

  function showApp() {
    $("authScreen").hidden = true;
    $("app").hidden = false;
    $("adminName").textContent = account?.name || account?.email || "مدير NOTIFYX";
    watchCloudNotifications();
    renderAll();
    updateSettingsUI();
    updateDate();
    offerSharedMessage();
  }

  $("authForm").addEventListener("submit", async event => {
    event.preventDefault();
    $("authSubmit").disabled = true;
    $("authError").textContent = "";
    const email = $("authEmail").value.trim().toLowerCase();
    const password = $("authPassword").value;
    const name = $("authName").value.trim();
    try {
      let credential;
      if (authMode === "register") {
        if (name.length < 2) throw new Error("يرجى إدخال اسم صحيح.");
        credential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
        await credential.user.updateProfile({ displayName: name });
        await firestore.collection("users").doc(credential.user.uid).set({
          name: name, email: email, createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      } else {
        credential = await firebaseAuth.signInWithEmailAndPassword(email, password);
      }
      account = { uid: credential.user.uid, name: credential.user.displayName || name || credential.user.email, email: credential.user.email };
      $("authPassword").value = "";
      showApp();
      toast("تم تسجيل الدخول بحساب Firebase.");
    } catch (error) {
      const messages = {
        "auth/email-already-in-use":"هذا البريد مسجل بالفعل. سجّلي الدخول.",
        "auth/invalid-email":"صيغة البريد الإلكتروني غير صحيحة.",
        "auth/weak-password":"كلمة المرور يجب أن تكون 6 أحرف على الأقل.",
        "auth/user-not-found":"لا يوجد حساب بهذا البريد.",
        "auth/wrong-password":"كلمة المرور غير صحيحة.",
        "auth/invalid-credential":"البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        "auth/network-request-failed":"تحققي من اتصال الإنترنت."
      };
      $("authError").textContent = messages[error.code] || error.message || "تعذر تسجيل الدخول.";
    } finally {
      $("authSubmit").disabled = false;
    }
  });

  $("showPassword").addEventListener("change", event => {
    $("authPassword").type = event.target.checked ? "text" : "password";
  });

  $("logoutBtn").addEventListener("click", async () => {
    if (!confirm("هل تريد تسجيل الخروج؟")) return;
    if (cloudUnsubscribe) cloudUnsubscribe();
    cloudUnsubscribe = null;
    await firebaseAuth.signOut();
    account = null;
    notifications = [];
    showAuth();
  });

  firebaseAuth.onAuthStateChanged(user => {
    if (user) {
      account = { uid: user.uid, name: user.displayName || user.email, email: user.email };
      showApp();
    } else {
      account = null;
      notifications = [];
      if (cloudUnsubscribe) cloudUnsubscribe();
      cloudUnsubscribe = null;
      showAuth();
    }
  });

  // =====================================
  // NAVIGATION
  // =====================================

  const pageNames = {
    dashboard:"لوحة التحكم",
    notifications:"مركز الإشعارات",
    sources:"مصادر الرسائل",
    phone:"ربط الهاتف",
    analytics:"الإحصائيات والتحليلات",
    settings:"الإعدادات والخصوصية"
  };

  function openPage(page) {
    if (!$ (page)) return;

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

    closeMobileMenu();

    if (page === "notifications") renderNotifications();
    if (page === "sources") renderSources();
    if (page === "analytics") renderAnalytics();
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

  // Mobile navigation: use the actual sidebar element (it has a class, not an id).
  const sidebar = document.querySelector(".sidebar");
  const menuToggle = $("menuToggle");
  const menuBackdrop = document.createElement("button");
  menuBackdrop.type = "button";
  menuBackdrop.className = "menu-backdrop";
  menuBackdrop.setAttribute("aria-label", "إغلاق القائمة");
  menuBackdrop.addEventListener("click", closeMobileMenu);
  document.body.appendChild(menuBackdrop);

  function closeMobileMenu() {
    sidebar?.classList.remove("open");
    menuBackdrop.classList.remove("active");
    menuToggle?.setAttribute("aria-expanded", "false");
  }

  function toggleMobileMenu() {
    if (!sidebar) return;
    const opening = !sidebar.classList.contains("open");
    sidebar.classList.toggle("open", opening);
    menuBackdrop.classList.toggle("active", opening);
    menuToggle?.setAttribute("aria-expanded", String(opening));
  }

  menuToggle?.setAttribute("aria-controls", "notifyxSidebar");
  menuToggle?.setAttribute("aria-expanded", "false");
  sidebar?.setAttribute("id", "notifyxSidebar");
  menuToggle?.setAttribute("aria-label", "فتح القائمة الرئيسية");
  // Click is handled inline on the button as a reliable mobile fallback.

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMobileMenu();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 700) closeMobileMenu();
  });

  $("topNotification").addEventListener("click", () => {
    openPage("notifications");
  });

  // =====================================
  // NOTIFICATION CARD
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
            ${escapeHTML(item.app)}
            · ${shortDate(item.at)}
            ·
            <span class="status-dot ${item.read ? "read" : ""}"></span>
            ${item.read ? "مقروء" : "جديد"}
          </small>
        </div>

        <div class="notification-actions">

          <button class="mini-action"
            data-action="details"
            data-id="${escapeHTML(item.id)}">
            عرض
          </button>

          <button class="mini-action"
            data-action="read"
            data-id="${item.id}">
            ${item.read ? "✓ مقروء" : "تعليم"}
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

  // =====================================
  // FILTERS AND SEARCH
  // =====================================

  function renderNotifications() {
    const search = $("searchInput").value
      .trim().toLowerCase();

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

        return matchesSearch &&
          matchesSource &&
          matchesStatus;

      })
      .sort((a,b) => b.at - a.at);

    $("notificationList").innerHTML =
      filtered.map(notificationHTML).join("");

    $("emptyState").hidden = filtered.length > 0;
  }

  $("searchInput").addEventListener("input", renderNotifications);
  $("sourceFilter").addEventListener("change", renderNotifications);
  $("statusFilter").addEventListener("change", renderNotifications);

  // =====================================
  // DETAILS MODAL
  // =====================================

  function showDetails(item) {
    $("detailContent").innerHTML = `
      <div class="detail-item">
        اسم المرسل
        <span>${escapeHTML(item.sender)}</span>
      </div>

      <div class="detail-item">
        محتوى الرسالة
        <span>${escapeHTML(item.message)}</span>
      </div>

      <div class="detail-item">
        المصدر
        <span>${escapeHTML(item.app)}</span>
      </div>

      <div class="detail-item">
        وقت الوصول
        <span>${formatDate(item.at)}</span>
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
  // READ AND DELETE
  // =====================================

  function markAllRead() {
    notifications.forEach(item => {
      item.read = true;
    });

    saveNotifications();
    renderAll();

    toast("تم تعليم جميع الإشعارات كمقروءة.");
  }

  function clearAll() {
    if (!notifications.length) {
      toast("لا توجد إشعارات.");
      return;
    }

    if (!confirm("هل أنت متأكد من حذف جميع الإشعارات؟")) {
      return;
    }

    const deleteIds = notifications.map(item => String(item.id));
    notifications = [];

    saveNotifications(deleteIds);
    renderAll();

    toast("تم مسح جميع الإشعارات.");
  }

  function notificationAction(action, id) {
    const item = notifications.find(
      n => String(n.id) === String(id)
    );

    if (!item) return;

    if (action === "details") {
      showDetails(item);
    }

    if (action === "read") {
      item.read = true;

      saveNotifications();
      renderAll();

      toast("تم تحديث الإشعار.");
    }

    if (action === "delete") {
      notifications = notifications.filter(
        n => n.id !== item.id
      );

      saveNotifications([item.id]);
      renderAll();

      toast("تم حذف الإشعار.");
    }
  }

  function handleNotificationClick(event) {
    const button = event.target.closest("[data-action]");

    if (!button) return;

    notificationAction(
      button.dataset.action,
      button.dataset.id
    );
  }

  $("notificationList").addEventListener(
    "click",
    handleNotificationClick
  );

  $("recentList").addEventListener(
    "click",
    handleNotificationClick
  );

  $("readAll").addEventListener("click", markAllRead);
  $("clear").addEventListener("click", clearAll);
  $("quickRead").addEventListener("click", markAllRead);

  // =====================================
  // SOUND
  // =====================================

  function playSound() {
    if (muted || !settings.sound) return;

    try {
      audio ||= new (
        window.AudioContext ||
        window.webkitAudioContext
      )();

      if (audio.state === "suspended") {
        audio.resume();
      }

      const oscillator = audio.createOscillator();
      const gain = audio.createGain();

      oscillator.frequency.value = 850;
      gain.gain.value = 0.1;

      oscillator.connect(gain);
      gain.connect(audio.destination);

      oscillator.start();
      oscillator.stop(audio.currentTime + 0.2);

    } catch (error) {
      console.log("Audio unavailable");
    }
  }

  document.addEventListener("click", () => {
    if (audio && audio.state === "suspended") {
      audio.resume();
    }
  });

  // =====================================
  // NEW NOTIFICATIONS
  // =====================================

  function addNotification(app, sender, message) {

    const item = {
      id:crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + "-" + Math.random().toString(36).slice(2),
      app,
      sender,
      message,
      at:Date.now(),
      read:false
    };

    notifications.unshift(item);

    saveNotifications();
    renderAll();

    if (!paused && settings.alerts) {
      $("toast").innerHTML = `
        <strong>إشعار جديد - ${escapeHTML(app)}</strong>
        <div>${escapeHTML(sender)}</div>
        <div>${escapeHTML(message)}</div>
      `;

      $("toast").hidden = false;

      clearTimeout(toastTimer);

      toastTimer = setTimeout(() => {
        $("toast").hidden = true;
      }, 4500);
    }

    if (!paused) playSound();

    if (!paused && "Notification" in window &&
        Notification.permission === "granted" &&
        settings.alerts) {
      try {
        new Notification("NOTIFYX — " + app, {
          body: sender + ": " + message,
          tag: "notifyx-" + item.id
        });
      } catch (error) {
        console.log("Browser notification unavailable");
      }
    }

    return item;
  }

  $("testNotification").addEventListener("click", () => {

    const examples = [
      {
        app:"WhatsApp",
        sender:"أحمد",
        message:"مرحباً! هذا إشعار تجريبي من NOTIFYX."
      },
      {
        app:"Telegram",
        sender:"سارة",
        message:"تم إرسال رسالة جديدة إليك."
      },
      {
        app:"Gmail",
        sender:"إدارة المشروع",
        message:"لديك رسالة بريد إلكتروني جديدة."
      },
      {
        app:"Messages",
        sender:"خدمة الرسائل",
        message:"هذا إشعار SMS تجريبي."
      },
      {
        app:"Orange",
        sender:"خدمات Orange",
        message:"هذا إشعار تجريبي لخدمات Orange."
      },
      {
        app:"Etisalat",
        sender:"خدمات Etisalat",
        message:"لديك إشعار تجريبي جديد."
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

  // Manual notifications: explicitly entered by the signed-in user.
  const manualButton = document.createElement("button");
  manualButton.type = "button";
  manualButton.className = "primary-btn";
  manualButton.textContent = "+ إضافة إشعار";
  const toolbar = document.querySelector(".notification-toolbar");
  toolbar?.prepend(manualButton);
  const manualDialog = document.createElement("dialog");
  manualDialog.style.cssText = "max-width: min(92vw,440px);width:100%;border:1px solid #64748b;border-radius:18px;padding:22px;background:#101b2c;color:white;direction:rtl";
  manualDialog.innerHTML = `<form id="manualForm" style="display:grid;gap:12px">
    <h2>إضافة إشعار</h2><p>أضيفي رسالة بنفسك إلى حسابك.</p>
    <label>المصدر<select name="app" required>${SOURCES.map(x=>`<option value="${escapeHTML(x.name)}">${escapeHTML(x.name)}</option>`).join("")}<option value="أخرى">أخرى</option></select></label>
    <label>المرسل<input name="sender" required maxlength="100" placeholder="اسم المرسل"></label>
    <label>الرسالة<textarea name="message" required maxlength="2000" rows="4" placeholder="محتوى الإشعار"></textarea></label>
    <div style="display:flex;gap:10px"><button class="primary-btn" type="submit">حفظ الإشعار</button><button class="outline-btn" type="button" id="cancelManual">إلغاء</button></div>
  </form>`;
  document.body.appendChild(manualDialog);
  manualDialog.querySelectorAll("input,textarea,select").forEach(el=>el.style.cssText="display:block;width:100%;box-sizing:border-box;padding:10px;margin-top:5px;border-radius:8px;background:#1e293b;color:white;border:1px solid #64748b;font:inherit");
  manualButton.addEventListener("click",()=>manualDialog.showModal());
  manualDialog.querySelector("#cancelManual").addEventListener("click",()=>manualDialog.close());
  let sharedOffered = false;
  let sharedPending = false;
  async function clearSharedMessage() {
    try {
      const d = await openShareDB();
      const tx = d.transaction("inbox","readwrite");
      tx.objectStore("inbox").delete("pending");
      tx.oncomplete = () => d.close();
    } catch {}
  }
  function openShareDB() {
    return new Promise((resolve,reject)=>{
      const r=indexedDB.open("notifyx-share",1);
      r.onupgradeneeded=()=>r.result.createObjectStore("inbox");
      r.onsuccess=()=>resolve(r.result);
      r.onerror=()=>reject(r.error);
    });
  }
  async function offerSharedMessage() {
    if (!account || sharedOffered || new URLSearchParams(location.search).get("shared") !== "1") return;
    sharedOffered = true;
    try {
      const d=await openShareDB();
      const value=await new Promise((resolve,reject)=>{
        const tx=d.transaction("inbox","readonly");
        const r=tx.objectStore("inbox").get("pending");
        r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
        tx.oncomplete=()=>d.close();
      });
      if (!value || !account) return;
      const form=manualDialog.querySelector("form");
      form.elements.sender.value=value.title || "رسالة مشتركة";
      form.elements.message.value=[value.text,value.url].filter(Boolean).join("\\n").slice(0,2000);
      sharedPending=true;
      manualDialog.showModal();
      toast("راجعي الرسالة واختاري حفظ الإشعار لإضافتها لحسابك.");
    } catch { toast("تعذر فتح الرسالة المشتركة."); }
  }
  manualDialog.addEventListener("close",()=>{
    if(sharedPending){sharedPending=false;clearSharedMessage();history.replaceState(null,"",location.pathname);}
  });
  manualDialog.querySelector("form").addEventListener("submit",e=>{
    e.preventDefault();
    if (!account) return;
    const f = new FormData(e.currentTarget);
    const sender=String(f.get("sender")).trim(), message=String(f.get("message")).trim();
    if (!sender || !message) return;
    addNotification(String(f.get("app")),sender,message);
    e.currentTarget.reset(); manualDialog.close();
  });

  // =====================================
  // QUICK CONTROLS
  // =====================================

  function updateControlButtons() {

    $("quickMute").textContent = muted
      ? "♫ تشغيل الصوت"
      : "♫ كتم الصوت";

    $("quickPause").textContent = paused
      ? "▶ استئناف التنبيهات"
      : "Ⅱ إيقاف التنبيهات";
  }

  function toggleMute() {
    muted = !muted;

    updateControlButtons();

    toast(
      muted ? "تم كتم الصوت." : "تم تشغيل الصوت."
    );
  }

  function togglePause() {
    paused = !paused;

    updateControlButtons();

    toast(
      paused
        ? "تم إيقاف التنبيهات."
        : "تم استئناف التنبيهات."
    );
  }

  $("quickMute").addEventListener("click", toggleMute);
  $("quickPause").addEventListener("click", togglePause);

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
        <article class="source-card">

          <div class="source-icon"
            style="--source-color:${source.color}">
            ${source.icon}
          </div>

          <h3>${escapeHTML(source.name)}</h3>

          <p>
            مصدر إشعارات ضمن نموذج العرض التجريبي.
          </p>

          <span class="source-tag">
            ${count} إشعار مسجل
          </span>

        </article>
      `;

    }).join("");
  }

  // =====================================
  // CHARTS
  // =====================================

  function renderCharts() {

    const counts = SOURCES.map(source => ({
      name:source.name,
      count:notifications.filter(
        item => item.app === source.name
      ).length
    }));

    const max = Math.max(
      1,
      ...counts.map(item => item.count)
    );

    const html = counts.map(item => {

      const percentage = item.count
        ? Math.max(3, item.count / max * 100)
        : 0;

      return `
        <div class="chart-row">

          <div class="chart-label">
            <span>${escapeHTML(item.name)}</span>
            <strong>${item.count}</strong>
          </div>

          <div class="chart-track">
            <div class="chart-fill"
              style="width:${percentage}%">
            </div>
          </div>

        </div>
      `;

    }).join("");

    $("sourceChart").innerHTML = html;
    $("analyticsChart").innerHTML = html;
  }

  // =====================================
  // ANALYTICS
  // =====================================

  function renderAnalytics() {

    const total = notifications.length;

    const read = notifications.filter(
      item => item.read
    ).length;

    const unread = total - read;

    const activeSources = new Set(
      notifications.map(item => item.app)
    ).size;

    $("analyticsTotal").textContent = total;
    $("analyticsRead").textContent = read;
    $("analyticsUnread").textContent = unread;
    $("analyticsSources").textContent = activeSources;

    renderCharts();
  }

  // =====================================
  // EXPORT NOTIFICATIONS
  // =====================================

  function exportNotifications() {
    if (!notifications.length) {
      toast("لا توجد رسائل لتصديرها.");
      return;
    }

    const rows = [
      ["المصدر", "المرسل", "الرسالة", "وقت الوصول", "الحالة"],
      ...notifications.map(item => [
        item.app,
        item.sender,
        item.message,
        formatDate(item.at),
        item.read ? "مقروء" : "غير مقروء"
      ])
    ];

    const csv = "\uFEFF" + rows.map(row =>
      row.map(value => '"' + String(value ?? "").replace(/"/g, '""') + '"').join(",")
    ).join("\r\n");

    const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "NOTIFYX-notifications.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast("تم تجهيز ملف الرسائل للتصدير.");
  }

  $("exportNotifications")?.addEventListener("click", exportNotifications);

  // =====================================
  // BROWSER NOTIFICATION PERMISSION
  // =====================================

  function updateBrowserPermissionStatus() {
    const status = $("browserPermissionStatus");
    if (!status) return;

    if (!("Notification" in window)) {
      status.textContent = "هذا المتصفح لا يدعم إشعارات سطح المكتب.";
      return;
    }

    const labels = {
      granted: "مفعّل — يمكن عرض إشعارات NOTIFYX التجريبية.",
      denied: "مرفوض — غيّري إذن الإشعارات من إعدادات المتصفح.",
      default: "لم يتم طلب الإذن بعد."
    };
    status.textContent = "حالة إذن المتصفح: " + labels[Notification.permission];
  }

  $("enableBrowserNotifications")?.addEventListener("click", async () => {
    if (!("Notification" in window)) {
      toast("المتصفح لا يدعم إشعارات سطح المكتب.");
      updateBrowserPermissionStatus();
      return;
    }

    try {
      await Notification.requestPermission();
      updateBrowserPermissionStatus();
      toast(Notification.permission === "granted"
        ? "تم تفعيل إذن إشعارات المتصفح."
        : "لم يتم منح إذن الإشعارات.");
    } catch (error) {
      toast("تعذر طلب إذن الإشعارات من المتصفح.");
    }
  });

  updateBrowserPermissionStatus();

  // Phone notifications arrive through the authenticated Firestore listener.
  // The Android companion app must be signed in to the same account and have
  // notification access + explicit cloud-sync consent enabled.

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

    if (!confirm("هل تريد حذف جميع بيانات العرض المحفوظة؟")) {
      return;
    }

    const deleteIds = notifications.map(item => String(item.id));
    notifications = [];

    saveNotifications(deleteIds);
    renderAll();

    toast("تم حذف بيانات العرض.");
  });

  // =====================================
  // DASHBOARD
  // =====================================

  function renderDashboard() {

    const total = notifications.length;

    const unread = notifications.filter(
      item => !item.read
    ).length;

    const read = total - unread;

    const sources = new Set(
      notifications.map(item => item.app)
    ).size;

    $("totalCount").textContent = total;
    $("unreadCount").textContent = unread;
    $("readCount").textContent = read;
    $("sourceCount").textContent = sources;

    $("navCount").textContent = unread;
    $("topBadge").textContent = unread;

    const recent = [...notifications]
      .sort((a,b) => b.at - a.at)
      .slice(0,4);

    $("recentList").innerHTML = recent.length
      ? recent.map(notificationHTML).join("")
      : '<div class="empty-state">لا توجد إشعارات حالياً.</div>';

    renderCharts();
  }

  // =====================================
  // DATE
  // =====================================

  function updateDate() {

    $("currentDate").textContent =
      new Date().toLocaleDateString("ar-EG", {
        weekday:"long",
        year:"numeric",
        month:"long",
        day:"numeric"
      });
  }

  // =====================================
  // PHONE CONNECTION STATUS
  // =====================================

  function updatePhoneStatus() {
    const status = $("phoneConnectionStatus");
    if (!status) return;
    const latest = notifications
      .filter(item => item.device === true)
      .sort((a, b) => Number(b.at || 0) - Number(a.at || 0))[0];
    if (latest) {
      status.textContent = "تم استلام إشعارات من الهاتف — آخر إشعار: " + shortDate(Number(latest.at || Date.now()));
      status.classList.add("connected");
      phoneConnected = true;
    } else {
      status.textContent = "بانتظار أول إشعار من تطبيق الهاتف. تأكدي من تفعيل صلاحية الإشعارات والمزامنة.";
      status.classList.remove("connected");
      phoneConnected = false;
    }
  }

  // =====================================
  // RENDER EVERYTHING
  // =====================================

  function renderAll() {
    renderDashboard();
    renderNotifications();
    renderSources();
    renderAnalytics();
    updateControlButtons();
    updatePhoneStatus();
  }

  // =====================================
  // START
  // =====================================

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(()=>{});
  setAuthMode("login");

});

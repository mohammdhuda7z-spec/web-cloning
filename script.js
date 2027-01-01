/* ============================================================
   TOBAZON — script.js
   Tahap 1: Header/Navigasi + Hero
   Modul: Toast · Cart · Drawer · Akun · Search · Hero Slider
   ============================================================ */
(function () {
  "use strict";

  const $ = (selector, ctx = document) => ctx.querySelector(selector);
  const $$ = (selector, ctx = document) =>
    Array.from(ctx.querySelectorAll(selector));

  /* ----------------------------------------------------------
     TOAST — notifikasi kecil di bawah layar
  ---------------------------------------------------------- */
  function showToast(message) {
    let wrap = $("#toastWrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "toastWrap";
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }

    const toast = document.createElement("div");
    toast.className = "toast";

    const dot = document.createElement("span");
    dot.className = "toast-dot";

    const text = document.createElement("span");
    text.textContent = message;

    toast.append(dot, text);
    wrap.appendChild(toast);

    // Masukkan ke frame berikutnya agar transisi muncul
    requestAnimationFrame(() =>
      requestAnimationFrame(() => toast.classList.add("show"))
    );

    const dismiss = () => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 320);
    };
    setTimeout(dismiss, 3400);
  }

  /* ----------------------------------------------------------
     CART — state keranjang (persisten via localStorage)
     Siap dipakai fase produk berikutnya:
       Tobazon.Cart.add({ id, name, price, image })
  ---------------------------------------------------------- */
  const Cart = {
    STORAGE_KEY: "tobazon_cart_v1",
    items: [],

    init() {
      try {
        this.items = JSON.parse(localStorage.getItem(this.STORAGE_KEY)) || [];
      } catch (_) {
        this.items = [];
      }
      this.render(false);
    },

    count() {
      return this.items.reduce((sum, item) => sum + (item.qty || 0), 0);
    },

    add(product, qty = 1) {
      const id = product && product.id ? product.id : `tbz-${Date.now()}`;
      const existing = this.items.find((item) => item.id === id);

      if (existing) {
        existing.qty += qty;
      } else {
        this.items.push({ id, qty, ...product });
      }

      this.save();
      this.render(true);
      document.dispatchEvent(
        new CustomEvent("tobazon:cartchange", {
          detail: { count: this.count(), items: this.items },
        })
      );
    },

    clear() {
      this.items = [];
      this.save();
      this.render(true);
      this._emit();
    },

    setQty(id, qty) {
      const item = this.items.find((i) => i.id === id);
      if (!item) return;
      if (qty <= 0) {
        this.remove(id);
        return;
      }
      item.qty = qty;
      this.save();
      this.render(true);
      this._emit();
    },

    remove(id) {
      this.items = this.items.filter((i) => i.id !== id);
      this.save();
      this.render(true);
      this._emit();
    },

    subtotal() {
      return this.items.reduce((sum, i) => sum + i.price * (i.qty || 0), 0);
    },

    _emit() {
      document.dispatchEvent(
        new CustomEvent("tobazon:cartchange", {
          detail: { count: this.count(), items: this.items },
        })
      );
    },

    save() {
      try {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.items));
      } catch (_) {
        /* penyimpanan tidak tersedia — abaikan */
      }
    },

    render(animate) {
      const countEl = $("#cartCount");
      const total = this.count();

      if (countEl) {
        countEl.textContent = total;

        if (animate) {
          countEl.classList.remove("bump");
          // paksa reflow agar animasi bisa diulang
          void countEl.offsetWidth;
          countEl.classList.add("bump");
        }
      }

      const cartLink = $("#cartLink");
      if (cartLink) {
        cartLink.setAttribute(
          "aria-label",
          `Keranjang belanja, ${total} item`
        );
      }
    },
  };

  function initCartTrigger() {
    const cartLink = $("#cartLink");
    if (!cartLink) return;

    cartLink.addEventListener("click", (event) => {
      event.preventDefault();
      goRoute("#/keranjang");
    });
  }

  /* ----------------------------------------------------------
     HEADER — bayangan saat scroll + tombol kembali ke atas
  ---------------------------------------------------------- */
  function initHeaderScroll() {
    const header = $("#siteHeader");
    if (!header) return;

    const onScroll = () =>
      header.classList.toggle("is-elevated", window.scrollY > 6);

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const scrollToTop = (event) => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    $("#backToTop")?.addEventListener("click", scrollToTop);
    $("#logoHome")?.addEventListener("click", scrollToTop);
  }

  /* ----------------------------------------------------------
     DRAWER MOBILE — menu samping "Semua"
  ---------------------------------------------------------- */
  function initDrawer() {
    const drawer = $("#drawer");
    const overlay = $("#drawerOverlay");
    const openBtn = $("#menuBtn");
    const closeBtn = $("#drawerClose");

    if (!drawer || !overlay || !openBtn || !closeBtn) return;

    let lastFocused = null;

    const openDrawer = () => {
      lastFocused = document.activeElement;
      drawer.classList.add("open");
      overlay.classList.add("open");
      drawer.setAttribute("aria-hidden", "false");
      openBtn.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
      closeBtn.focus();
    };

    const closeDrawer = () => {
      drawer.classList.remove("open");
      overlay.classList.remove("open");
      drawer.setAttribute("aria-hidden", "true");
      openBtn.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
      if (lastFocused && typeof lastFocused.focus === "function") {
        lastFocused.focus();
      }
    };

    openBtn.addEventListener("click", openDrawer);
    closeBtn.addEventListener("click", closeDrawer);
    overlay.addEventListener("click", closeDrawer);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && drawer.classList.contains("open")) {
        closeDrawer();
      }
    });

    // Tutup otomatis setelah memilih tautan di drawer
    drawer.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeDrawer();
    });

    // Jika jendela diperlebar ke desktop, pastikan drawer tertutup
    window.addEventListener("resize", () => {
      if (window.innerWidth > 980 && drawer.classList.contains("open")) {
        closeDrawer();
      }
    });
  }

  /* ----------------------------------------------------------
     DROPDOWN AKUN — klik / sentuh (hover ditangani CSS)
  ---------------------------------------------------------- */
  function initAccountDropdown() {
    const wrap = $(".nav-account-wrap");
    const btn = $("#accountBtn");
    if (!wrap || !btn) return;

    const setOpen = (open) => {
      wrap.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
    };

    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      setOpen(!wrap.classList.contains("open"));
    });

    // Klik di luar dropdown menutup menu
    document.addEventListener("click", (event) => {
      if (!wrap.contains(event.target)) setOpen(false);
    });

    // Klik item di dalam dropdown -> tutup
    wrap.addEventListener("click", (event) => {
      if (event.target.closest("[data-soon]")) setOpen(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && wrap.classList.contains("open")) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  /* ----------------------------------------------------------
     SEARCH — kategori, submit demo, pintasan "/"
  ---------------------------------------------------------- */
  function initSearch() {
    const form = $("#searchForm");
    const input = $("#searchInput");
    const category = $("#searchCategory");
    if (!form || !input || !category) return;

    const defaultPlaceholder = input.placeholder;

    category.addEventListener("change", () => {
      const label = category.options[category.selectedIndex].text;
      input.placeholder =
        category.value === "semua"
          ? defaultPlaceholder
          : `Cari di kategori ${label}…`;
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const query = input.value.trim();

      if (!query) {
        showToast("Ketik kata kunci pencarian dulu ya.");
        input.focus();
        return;
      }

      const cat = category.value || "semua";
      goRoute(
        "#/cari?q=" + encodeURIComponent(query) + "&cat=" + encodeURIComponent(cat)
      );
    });

    // Pintasan "/" untuk fokus ke pencarian
    document.addEventListener("keydown", (event) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (event.key === "/" && !isTyping && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        input.focus();
      }
    });
  }

  /* ----------------------------------------------------------
     HERO SLIDER — autoplay, panah, dot, swipe, aksesibel
  ---------------------------------------------------------- */
  class HeroSlider {
    constructor(root) {
      this.root = root;
      this.track = $(".hero-track", root);
      this.slides = $$(".hero-slide", root);
      this.dots = $$(".hero-dots .dot", root);
      this.prevBtn = $(".hero-prev", root);
      this.nextBtn = $(".hero-next", root);

      this.index = 0;
      this.timer = null;
      this.interval = 6500;
      this.reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (!this.track || this.slides.length === 0) return;

      this.bindEvents();
      this.update();
      if (!this.reducedMotion) this.play();
    }

    bindEvents() {
      this.prevBtn?.addEventListener("click", () => {
        this.goTo(this.index - 1);
        this.restart();
      });

      this.nextBtn?.addEventListener("click", () => {
        this.goTo(this.index + 1);
        this.restart();
      });

      this.dots.forEach((dot) => {
        dot.addEventListener("click", () => {
          const target = Number(dot.dataset.index);
          if (!Number.isNaN(target)) {
            this.goTo(target);
            this.restart();
          }
        });
      });

      // Jeda saat hover / fokus keyboard
      this.root.addEventListener("mouseenter", () => this.pause());
      this.root.addEventListener("mouseleave", () => this.restart());
      this.root.addEventListener("focusin", () => this.pause());
      this.root.addEventListener("focusout", () => this.restart());

      // Jeda saat tab tidak aktif
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.pause();
        else this.restart();
      });

      // Swipe untuk perangkat sentuh
      let startX = 0;
      let startY = 0;

      this.root.addEventListener(
        "touchstart",
        (event) => {
          startX = event.touches[0].clientX;
          startY = event.touches[0].clientY;
        },
        { passive: true }
      );

      this.root.addEventListener(
        "touchend",
        (event) => {
          const deltaX = event.changedTouches[0].clientX - startX;
          const deltaY = event.changedTouches[0].clientY - startY;

          if (
            Math.abs(deltaX) > 48 &&
            Math.abs(deltaX) > Math.abs(deltaY) * 1.2
          ) {
            if (deltaX < 0) this.goTo(this.index + 1);
            else this.goTo(this.index - 1);
            this.restart();
          }
        },
        { passive: true }
      );
    }

    goTo(index) {
      const total = this.slides.length;
      this.index = ((index % total) + total) % total;
      this.update();
    }

    update() {
      this.track.style.transform = `translateX(-${this.index * 100}%)`;

      this.slides.forEach((slide, i) => {
        const active = i === this.index;
        slide.classList.toggle("is-active", active);
        slide.setAttribute("aria-hidden", active ? "false" : "true");
        // Cegah fokus keyboard masuk ke slide yang sedang tersembunyi
        if ("inert" in slide) slide.inert = !active;
      });

      this.dots.forEach((dot, i) => {
        const active = i === this.index;
        dot.classList.toggle("is-active", active);
        dot.setAttribute("aria-selected", active ? "true" : "false");
      });
    }

    play() {
      this.pause();
      this.timer = setInterval(() => this.goTo(this.index + 1), this.interval);
    }

    pause() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    restart() {
      if (!this.reducedMotion) this.play();
    }
  }

  function initHero() {
    const hero = $(".hero");
    if (hero) new HeroSlider(hero);
  }

  /* ----------------------------------------------------------
     TAUTAN PLACEHOLDER — data-soon="Nama Fitur"
     Menampilkan toast bahwa bagian tersebut belum dibuat
  ---------------------------------------------------------- */
  function initSoonLinks() {
    document.addEventListener("click", (event) => {
      const target = event.target.closest("[data-soon]");
      if (!target) return;

      event.preventDefault();
      const label = target.getAttribute("data-soon");
      showToast(
        label
          ? `${label} — bagian ini akan hadir pada tahap berikutnya.`
          : "Fitur ini akan segera hadir."
      );
    });
  }

  /* ----------------------------------------------------------
     KATALOG — data produk, kartu kategori, deals, grid, filter
  ---------------------------------------------------------- */
  const IMG_DIR = "images/products/";

  const CATEGORIES = [
    {
      id: "elektronik",
      short: "Elektronik",
      label: "Elektronik & Gadget",
      tiles: ["headphones", "smartwatch", "smartphone", "laptop"],
    },
    {
      id: "fashion",
      short: "Fashion",
      label: "Fashion & Olahraga",
      tiles: ["sneakers", "backpack", "sunglasses", "basketball"],
    },
    {
      id: "rumah",
      short: "Rumah & Dapur",
      label: "Rumah & Dapur",
      tiles: ["blender", "microwave", "desk-lamp", "office-chair"],
    },
    {
      id: "kecantikan",
      short: "Kecantikan",
      label: "Kecantikan & Parfum",
      tiles: ["makeup", "lipstick", "perfume", "skincare"],
    },
  ];

  const PRODUCTS = [
    { id: "headphones", cat: "elektronik", catLabel: "Elektronik", short: "Headphone X9",
      name: "Headphone Nirkabel X9 Active Noise Cancelling", price: 349000, old: 599000,
      rating: 4.7, reviews: 2841, prime: true, deal: true, claimed: 78 },
    { id: "smartwatch", cat: "elektronik", catLabel: "Elektronik", short: "Smartwatch S2",
      name: "Smartwatch S2 Active GPS Tahan Air 5ATM", price: 1299000, old: 1799000,
      rating: 4.6, reviews: 1932, prime: true, deal: true, claimed: 64 },
    { id: "smartphone", cat: "elektronik", catLabel: "Elektronik", short: "Smartphone Z5",
      name: "Smartphone Z5 5G 128GB Layar AMOLED 120Hz", price: 5499000, old: 6299000,
      rating: 4.7, reviews: 4102, prime: true, deal: false },
    { id: "laptop", cat: "elektronik", catLabel: "Komputer", short: "Laptop Air 14",
      name: "Laptop Air 14 Ultrabook 16GB RAM 512GB SSD", price: 8999000, old: 10499000,
      rating: 4.8, reviews: 654, prime: true, deal: false },

    { id: "sneakers", cat: "fashion", catLabel: "Fashion", short: "Sneakers AeroRun",
      name: "Sepatu Sneakers AeroRun Merah Putih Pria Wanita", price: 799000, old: 1199000,
      rating: 4.5, reviews: 2210, prime: false, deal: true, claimed: 83 },
    { id: "backpack", cat: "fashion", catLabel: "Fashion", short: "Ransel Urban",
      name: "Ransel Urban Lite 25L Tahan Air untuk Kerja & Kuliah", price: 329000, old: 499000,
      rating: 4.7, reviews: 1544, prime: true, deal: false },
    { id: "sunglasses", cat: "fashion", catLabel: "Aksesori", short: "Kacamata Aviator",
      name: "Kacamata Hitam Aviator Classic Lensa UV400", price: 189000, old: 299000,
      rating: 4.4, reviews: 980, prime: false, deal: false },
    { id: "basketball", cat: "fashion", catLabel: "Olahraga", short: "Bola Basket",
      name: "Bola Basket Pro Grip Ukuran 7 Kulit Komposit", price: 149000, old: 219000,
      rating: 4.6, reviews: 1204, prime: false, deal: true, claimed: 57 },

    { id: "blender", cat: "rumah", catLabel: "Dapur", short: "Blender Kaca",
      name: "Blender Kaca 1.5L 500W 4 Mata Pisau Stainless", price: 399000, old: 599000,
      rating: 4.5, reviews: 3320, prime: true, deal: true, claimed: 71 },
    { id: "microwave", cat: "rumah", catLabel: "Dapur", short: "Microwave 20L",
      name: "Microwave Oven Digital 20L Low Watt 700W", price: 1299000, old: 1599000,
      rating: 4.6, reviews: 876, prime: false, deal: false },
    { id: "desk-lamp", cat: "rumah", catLabel: "Dekorasi", short: "Lampu Meja LED",
      name: "Lampu Meja LED Lipat USB 3 Mode Warna", price: 129000, old: 199000,
      rating: 4.7, reviews: 4521, prime: true, deal: true, claimed: 90 },
    { id: "office-chair", cat: "rumah", catLabel: "Furniture", short: "Kursi Ergonomis",
      name: "Kursi Kerja Ergonomis Putar dengan Roda", price: 1899000, old: 2499000,
      rating: 4.4, reviews: 432, prime: false, deal: false },

    { id: "makeup", cat: "kecantikan", catLabel: "Makeup", short: "Palet Eyeshadow",
      name: "Palet Eyeshadow 12 Warna Pigmented Tahan Lama", price: 159000, old: 249000,
      rating: 4.8, reviews: 8901, prime: true, deal: true, claimed: 86 },
    { id: "lipstick", cat: "kecantikan", catLabel: "Makeup", short: "Lipstik Matte",
      name: "Lipstik Matte Tahan Lama 12 Jam Warna Intens", price: 89000, old: 149000,
      rating: 4.6, reviews: 5210, prime: false, deal: false },
    { id: "perfume", cat: "kecantikan", catLabel: "Parfum", short: "Parfum Bloom",
      name: "Parfum Wanita Bloom Eau de Parfum 100ml", price: 459000, old: 699000,
      rating: 4.7, reviews: 2103, prime: false, deal: true, claimed: 68 },
    { id: "skincare", cat: "kecantikan", catLabel: "Perawatan", short: "Sabun Wajah",
      name: "Sabun Cuci Muka Gentle Care untuk Kulit Sensitif 250ml", price: 69000, old: 99000,
      rating: 4.5, reviews: 12043, prime: true, deal: false },
  ];

  const PRODUCT_MAP = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

  const rupiah = (n) => "Rp" + Math.round(n).toLocaleString("id-ID");
  const discountOf = (p) => (p.old ? Math.round((1 - p.price / p.old) * 100) : 0);
  const imgOf = (p) => IMG_DIR + p.id + ".webp";

  let activeFilter = "semua";

  function starRating(rating) {
    const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
    const stars = [0, 1, 2, 3, 4]
      .map(() => '<svg class="ic"><use href="#i-star"></use></svg>')
      .join("");
    return (
      '<span class="star-rating" role="img" aria-label="Rating ' + rating + ' dari 5">' +
      '<span class="stars-base">' + stars + "</span>" +
      '<span class="stars-fill" style="width:' + pct + '%">' + stars + "</span>" +
      "</span>"
    );
  }

  function renderCategories() {
    const grid = $("#catGrid");
    if (!grid) return;

    grid.innerHTML = CATEGORIES.map((cat) => {
      const tiles = cat.tiles
        .map((pid) => {
          const p = PRODUCT_MAP[pid];
          if (!p) return "";
          return (
            '<a class="cat-tile" href="#/kategori/' + cat.id +
            '" aria-label="Lihat ' + p.short + " di kategori " + cat.short + '">' +
            '<span class="tile-img"><img src="' + imgOf(p) + '" alt="' + p.name +
            '" loading="lazy" width="200" height="200"></span>' +
            '<span class="tile-label">' + p.short + "</span>" +
            "</a>"
          );
        })
        .join("");

      return (
        '<article class="cat-card">' +
        "<h3>" + cat.label + "</h3>" +
        '<div class="cat-tiles">' + tiles + "</div>" +
        '<a class="cat-card-link" href="#/kategori/' + cat.id + '">' +
        "Lihat semua di " + cat.short + " →</a>" +
        "</article>"
      );
    }).join("");
  }

  function renderChips() {
    const wrap = $("#filterChips");
    if (!wrap) return;

    const chips = [{ id: "semua", label: "Semua" }].concat(
      CATEGORIES.map((c) => ({ id: c.id, label: c.short }))
    );

    wrap.innerHTML = chips
      .map(
        (c, i) =>
          '<button class="chip' + (i === 0 ? " is-active" : "") +
          '" type="button" role="tab" data-filter="' + c.id +
          '" aria-selected="' + (i === 0 ? "true" : "false") + '">' +
          c.label + "</button>"
      )
      .join("");
  }

  function productCardHTML(p, index) {
    const off = discountOf(p);
    return (
      '<article class="product-card" data-id="' + p.id + '" style="--i:' + index + '">' +
      '<div class="p-media">' +
        (off ? '<span class="p-badge">-' + off + "%</span>" : "") +
        '<button class="p-wish" type="button" data-wish="' + p.id +
          '" aria-label="Simpan ' + p.name + ' ke wishlist" aria-pressed="false">' +
          '<svg class="ic"><use href="#i-heart"></use></svg></button>' +
        '<img src="' + imgOf(p) + '" alt="' + p.name +
          '" loading="lazy" width="300" height="300">' +
      "</div>" +
      '<span class="p-cat">' + p.catLabel + "</span>" +
      '<h3 class="p-name">' + p.name + "</h3>" +
      '<div class="p-rating">' + starRating(p.rating) +
        '<span class="rating-count">' + p.reviews.toLocaleString("id-ID") + "</span></div>" +
      '<div class="p-price">' +
        '<span class="price-now">' + rupiah(p.price) + "</span>" +
        (p.old
          ? '<span class="price-old">' + rupiah(p.old) + "</span>" +
            '<span class="price-off">-' + off + "%</span>"
          : "") +
      "</div>" +
      (p.prime
        ? '<span class="p-prime"><svg class="ic"><use href="#i-check"></use></svg>prime · ekspres</span>'
        : "") +
      '<button class="p-add" type="button" data-add="' + p.id + '">' +
        '<svg class="ic"><use href="#i-cart"></use></svg>' +
        '<span class="add-label">' +
          '<span class="add-label-long">Tambah ke Keranjang</span>' +
          '<span class="add-label-short">Tambah</span>' +
        "</span></button>" +
      "</article>"
    );
  }

  function dealCardHTML(p) {
    const off = discountOf(p);
    return (
      '<article class="deal-card" data-id="' + p.id + '">' +
      '<div class="deal-media">' +
        '<span class="deal-badge">-' + off + "%</span>" +
        '<img src="' + imgOf(p) + '" alt="' + p.name +
          '" loading="lazy" width="260" height="240">' +
      "</div>" +
      '<div class="deal-body">' +
        '<div class="deal-price-row">' +
          '<span class="price-now deal-price">' + rupiah(p.price) + "</span>" +
          (p.old ? '<span class="price-old">' + rupiah(p.old) + "</span>" : "") +
        "</div>" +
        '<h3 class="deal-name">' + p.name + "</h3>" +
        '<div class="deal-rating">' + starRating(p.rating) +
          '<span class="rating-count">' + p.reviews.toLocaleString("id-ID") + "</span></div>" +
        '<div class="deal-progress"><i style="width:' + (p.claimed || 60) + '%"></i></div>' +
        '<p class="deal-claimed">' + (p.claimed || 60) + "% terjual" +
          ((p.claimed || 60) >= 80 ? " · <b>Segera habis!</b>" : "") + "</p>" +
        '<button class="p-add p-add--compact" type="button" data-add="' + p.id + '">' +
          '<svg class="ic"><use href="#i-cart"></use></svg>' +
          "<span>Tambah</span></button>" +
      "</div>" +
      "</article>"
    );
  }

  function renderGrid() {
    const grid = $("#productGrid");
    const empty = $("#gridEmpty");
    if (!grid) return;

    const list =
      activeFilter === "semua"
        ? PRODUCTS
        : PRODUCTS.filter((p) => p.cat === activeFilter);

    grid.innerHTML = list.map((p, i) => productCardHTML(p, i)).join("");
    if (empty) empty.hidden = list.length > 0;
  }

  function renderDeals() {
    const track = $("#dealsTrack");
    if (!track) return;
    track.innerHTML = PRODUCTS.filter((p) => p.deal)
      .map((p) => dealCardHTML(p))
      .join("");
  }

  function applyFilter(cat) {
    activeFilter = cat;
    $$("#filterChips .chip").forEach((chip) => {
      const on = chip.dataset.filter === cat;
      chip.classList.toggle("is-active", on);
      chip.setAttribute("aria-selected", on ? "true" : "false");
    });
    renderGrid();
  }

  function initDealsNav() {
    const track = $("#dealsTrack");
    if (!track) return;
    const step = () => Math.round(track.clientWidth * 0.9);
    $("#dealsNext")?.addEventListener("click", () =>
      track.scrollBy({ left: step(), behavior: "smooth" })
    );
    $("#dealsPrev")?.addEventListener("click", () =>
      track.scrollBy({ left: -step(), behavior: "smooth" })
    );
  }

  function initCountdown() {
    const el = $("#cdTime");
    if (!el) return;

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const tick = () => {
      let ms = end - new Date();
      if (ms < 0) {
        end.setDate(end.getDate() + 1);
        end.setHours(23, 59, 59, 999);
        ms = end - new Date();
      }
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      el.textContent = [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
    };
    tick();
    setInterval(tick, 1000);
  }

  function initCatalog() {
    renderCategories();
    renderChips();
    renderGrid();
    renderDeals();
    initDealsNav();
    initCountdown();

    // Delegasi: filter kategori, tambah keranjang, wishlist
    document.addEventListener("click", (event) => {
      const filterEl = event.target.closest("[data-filter]");
      if (filterEl) {
        applyFilter(filterEl.dataset.filter);
        if (filterEl.closest(".cat-card")) {
          $("#produk")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      const addBtn = event.target.closest("[data-add]");
      if (addBtn) {
        const p = PRODUCT_MAP[addBtn.dataset.add];
        if (!p) return;

        Cart.add({
          id: p.id,
          name: p.name,
          price: p.price,
          image: IMG_DIR + p.id + ".webp",
        });

        if (!addBtn.dataset.originalHtml) {
          addBtn.dataset.originalHtml = addBtn.innerHTML;
        }
        addBtn.classList.add("is-added");
        addBtn.innerHTML =
          '<svg class="ic"><use href="#i-check"></use></svg><span>Ditambahkan</span>';
        clearTimeout(addBtn._resetTimer);
        addBtn._resetTimer = setTimeout(() => {
          addBtn.classList.remove("is-added");
          addBtn.innerHTML = addBtn.dataset.originalHtml;
        }, 1500);
        return;
      }

      const wishBtn = event.target.closest("[data-wish]");
      if (wishBtn) {
        const active = wishBtn.classList.toggle("is-active");
        wishBtn.setAttribute("aria-pressed", String(active));
      }
    });
  }

  /* ============================================================
     HALAMAN HASIL (CARI/KATEGORI) + KERANJANG + HASH ROUTER
  ============================================================ */

  const HEADER_CAT_MAP = {
    semua: "semua",
    elektronik: "elektronik",
    komputer: "elektronik",
    fashion: "fashion",
    rumah: "rumah",
    kecantikan: "kecantikan",
    olahraga: "fashion",
    buku: "__kosong__",
    mainan: "__kosong__",
    otomotif: "__kosong__",
  };

  const KEYWORDS = {
    headphones: ["headphone", "headset", "earphone", "audio", "music", "noise", "x9", "nirkabel"],
    smartwatch: ["jam", "smartwatch", "watch", "arloji", "fitness", "gps", "s2", "olahraga"],
    smartphone: ["hp", "handphone", "smartphone", "iphone", "android", "5g", "ponsel", "z5"],
    laptop: ["laptop", "notebook", "komputer", "computer", "macbook", "ultrabook", "kerja", "kuliah"],
    sneakers: ["sepatu", "sneakers", "shoes", "lari", "running", "sport", "olahraga", "jordan"],
    backpack: ["tas", "ransel", "backpack", "bag", "sekolah", "kuliah", "kerja", "laptop"],
    sunglasses: ["kacamata", "sunglasses", "aviator", "hitam", "uv", "aksesori"],
    basketball: ["bola", "basket", "basketball", "olahraga", "ball", "pro", "grip"],
    blender: ["blender", "juicer", "penggiling", "dapur", "smoothie", "kaca", "pisau"],
    microwave: ["microwave", "oven", "pemanas", "dapur", "digital", "20l", "low watt"],
    "desk-lamp": ["lampu", "meja", "lamp", "led", "belajar", "kerja", "usb", "lipat"],
    "office-chair": ["kursi", "chair", "kerja", "kantor", "ergonomis", "putar", "roda"],
    makeup: ["makeup", "eyeshadow", "palet", "palette", "kosmetik", "mata", "warna"],
    lipstick: ["lipstik", "lipstick", "bibir", "matte", "kosmetik", "merah"],
    perfume: ["parfum", "perfume", "minyak wangi", "wangian", "bloom", "wanita"],
    skincare: ["sabun", "cuci muka", "facial", "wash", "skincare", "perawatan", "kulit", "gentle"],
  };

  const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
  CAT_LABEL.semua = "Semua Produk";

  const resultsState = {
    items: [],
    sort: "unggulan",
    query: "",
    chipsMode: "category",
    chipsActive: "semua",
  };

  let views = { home: null, results: null, cart: null };

  function categoryLabel(id) {
    return CAT_LABEL[id] || "Kategori";
  }

  function headerCategoryLabel(value) {
    const opt = document.querySelector('#searchCategory option[value="' + value + '"]');
    return opt ? opt.textContent : "";
  }

  function productMatches(p, query, catHeader) {
    if (catHeader && catHeader !== "semua") {
      const mapped = HEADER_CAT_MAP[catHeader];
      if (mapped === "__kosong__") return false;
      if (mapped && mapped !== "semua" && p.cat !== mapped) return false;
    }
    if (!query) return true;
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const hay = [
      p.name, p.short, p.catLabel, p.cat, categoryLabel(p.cat),
      (KEYWORDS[p.id] || []).join(" "),
    ].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  }

  /* ---------- Bangun kerangka view ---------- */
  function buildViews() {
    const main = $("main");

    // Bungkus seluruh konten beranda yang sudah ada
    const home = document.createElement("div");
    home.id = "view-home";
    home.className = "view";
    Array.from(main.children).forEach((node) => home.appendChild(node));
    main.appendChild(home);

    const results = document.createElement("section");
    results.id = "view-results";
    results.className = "view results-view";
    results.hidden = true;
    results.innerHTML = `
      <div class="container">
        <nav class="breadcrumb" id="resCrumb" aria-label="Jalur navigasi"></nav>
        <div class="results-head">
          <div class="results-head-text">
            <h1 class="results-title" id="resTitle">Hasil</h1>
            <p class="results-sub" id="resSub"></p>
          </div>
          <label class="sort-box">
            <span>Urutkan</span>
            <select id="sortSelect" aria-label="Urutkan produk">
              <option value="unggulan">Unggulan</option>
              <option value="harga-asc">Harga Terendah</option>
              <option value="harga-desc">Harga Tertinggi</option>
              <option value="rating">Rating Tertinggi</option>
              <option value="diskon">Diskon Terbesar</option>
            </select>
          </label>
        </div>
        <div class="filter-chips results-chips" id="resChips" role="tablist" aria-label="Filter kategori hasil"></div>
        <div class="product-grid results-grid" id="resultsGrid"></div>
        <div class="results-empty" id="resultsEmpty" hidden>
          <span class="empty-icon"><svg class="ic"><use href="#i-search"></use></svg></span>
          <h2>Tidak ada produk yang cocok</h2>
          <p id="emptyText"></p>
          <div class="empty-actions">
            <button class="btn btn-accent btn-lg" id="emptyReset" type="button">Lihat Semua Produk</button>
            <a class="btn btn-outline-dark btn-lg" href="#/">Kembali ke Beranda</a>
          </div>
        </div>
      </div>`;
    main.appendChild(results);

    const cart = document.createElement("section");
    cart.id = "view-cart";
    cart.className = "view cart-view";
    cart.hidden = true;
    cart.innerHTML = `
      <div class="container">
        <div class="cart-layout" id="cartLayout">
          <div class="cart-main">
            <div class="cart-card">
              <div class="cart-card-head">
                <h1>Keranjang Belanja</h1>
                <span class="cart-head-count" id="cartTitleCount"></span>
              </div>
              <div class="cart-items" id="cartItems"></div>
              <div class="cart-card-foot">
                <span>Subtotal (<b id="cartCountBottom">0</b> item):
                  <b class="cart-foot-price" id="cartSubtotal">Rp0</b></span>
              </div>
            </div>
            <div class="cart-reco">
              <h2>Rekomendasi untukmu</h2>
              <div class="product-grid cart-reco-grid" id="cartRecoGrid"></div>
            </div>
          </div>
          <aside class="cart-aside">
            <div class="summary-card">
              <p class="free-ship" id="freeShipMsg"></p>
              <div class="summary-row">
                <span>Subtotal (<span id="sumCount">0</span> item)</span>
                <b id="sumSubtotal">Rp0</b>
              </div>
              <div class="summary-row summary-save" id="sumSavingsRow" hidden>
                <span>Total hemat</span><b id="sumSavings">−Rp0</b>
              </div>
              <div class="summary-row summary-total">
                <span>Total</span><b id="sumTotal">Rp0</b>
              </div>
              <button class="btn btn-accent btn-block btn-lg" id="checkoutBtn" type="button">Lanjut ke Checkout</button>
              <p class="summary-note">Demo Tobazon — belum ada pembayaran atau pengiriman nyata.</p>
            </div>
          </aside>
        </div>
        <div class="cart-empty" id="cartEmpty" hidden>
          <div class="cart-empty-card">
            <span class="cart-empty-icon"><svg class="ic"><use href="#i-cart"></use></svg></span>
            <h1>Keranjang Belanjamu kosong</h1>
            <p>Sepertinya kamu belum menambahkan produk. Yuk mulai belanja produk pilihan!</p>
            <a class="btn btn-accent btn-lg" href="#/">Lanjut Belanja</a>
          </div>
        </div>
      </div>`;
    main.appendChild(cart);

    return { home, results, cart };
  }

  /* ---------- Router ---------- */
  function goRoute(hash) {
    if (location.hash === hash) {
      handleRoute();
    } else {
      location.hash = hash;
    }
  }

  function parseRoute() {
    const raw = (location.hash || "#/").replace(/^#/, "");
    const [path, qs = ""] = raw.split("?");
    const seg = path.split("/").filter(Boolean);
    return { seg, params: Object.fromEntries(new URLSearchParams(qs)) };
  }

  function showView(name) {
    views.home.hidden = name !== "home";
    views.results.hidden = name !== "results";
    views.cart.hidden = name !== "cart";
  }

  function closeOverlays() {
    $("#drawer")?.classList.remove("open");
    $("#drawerOverlay")?.classList.remove("open");
    document.body.style.overflow = "";
  }

  function handleRoute() {
    const { seg, params } = parseRoute();
    const root = seg[0] || "home";
    closeOverlays();

    if (root === "keranjang") {
      showView("cart");
      renderCart();
      document.title = "Keranjang Belanja — Tobazon";
      window.scrollTo(0, 0);
    } else if (root === "cari") {
      showView("results");
      runSearch(params.q || "", params.cat || "semua");
      window.scrollTo(0, 0);
    } else if (root === "kategori") {
      showView("results");
      runCategory(seg[1] || "semua");
      window.scrollTo(0, 0);
    } else if (root === "penawaran") {
      showView("home");
      document.title = "Penawaran Hari Ini — Tobazon";
      requestAnimationFrame(() =>
        setTimeout(() => $("#penawaran")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80)
      );
    } else {
      showView("home");
      document.title = "Tobazon — Belanja Online Mudah & Hemat";
      window.scrollTo(0, 0);
    }
  }

  /* ---------- Halaman hasil ---------- */
  function renderResultsChips() {
    const wrap = $("#resChips");
    if (!wrap) return;
    const chips = [{ id: "semua", label: "Semua" }].concat(
      CATEGORIES.map((c) => ({ id: c.id, label: c.short }))
    );
    wrap.innerHTML = chips
      .map((c) => {
        const active = c.id === resultsState.chipsActive;
        let href;
        if (resultsState.chipsMode === "search") {
          href =
            "#/cari?q=" + encodeURIComponent(resultsState.query) +
            "&cat=" + encodeURIComponent(c.id);
        } else {
          href = "#/kategori/" + c.id;
        }
        return (
          '<a class="chip' + (active ? " is-active" : "") + '" href="' + href +
          '" aria-current="' + (active ? "true" : "false") + '">' + c.label + "</a>"
        );
      })
      .join("");
  }

  function sortedResults() {
    const list = resultsState.items.slice();
    switch (resultsState.sort) {
      case "harga-asc": list.sort((a, b) => a.price - b.price); break;
      case "harga-desc": list.sort((a, b) => b.price - a.price); break;
      case "rating": list.sort((a, b) => b.rating - a.rating); break;
      case "diskon": list.sort((a, b) => discountOf(b) - discountOf(a)); break;
      default: break;
    }
    return list;
  }

  function renderResults() {
    const grid = $("#resultsGrid");
    const empty = $("#resultsEmpty");
    if (!grid) return;
    const list = sortedResults();
    grid.innerHTML = list.map((p, i) => productCardHTML(p, i)).join("");
    grid.hidden = list.length === 0;
    if (empty) empty.hidden = list.length > 0;
  }

  function runCategory(id) {
    const cat = (id || "semua").toLowerCase();
    const known = !!CAT_LABEL[cat];
    const items = cat === "semua"
      ? PRODUCTS.slice()
      : known ? PRODUCTS.filter((p) => p.cat === cat) : [];

    resultsState.items = items;
    resultsState.sort = "unggulan";
    resultsState.query = "";
    resultsState.chipsMode = "category";
    resultsState.chipsActive = known ? cat : "semua";

    $("#resTitle").textContent = known ? categoryLabel(cat) : "Kategori";
    $("#resSub").textContent = items.length + " produk ditemukan";
    $("#resCrumb").innerHTML =
      '<a href="#/">Beranda</a><span class="crumb-sep">/</span><b>' +
      (known ? categoryLabel(cat) : "Kategori") + "</b>";

    const sort = $("#sortSelect");
    if (sort) sort.value = "unggulan";
    renderResultsChips();
    renderResults();
  }

  function runSearch(query, catHeader) {
    const mapped = HEADER_CAT_MAP[catHeader] || "semua";
    const items = PRODUCTS.filter((p) => productMatches(p, query, catHeader));
    const catName =
      mapped && mapped !== "__kosong__" && mapped !== "semua"
        ? categoryLabel(mapped)
        : "";

    resultsState.items = items;
    resultsState.sort = "unggulan";
    resultsState.query = query;
    resultsState.chipsMode = "search";
    resultsState.chipsActive = catName ? mapped : "semua";

    $("#resTitle").textContent = query
      ? 'Hasil pencarian “' + query + "”"
      : catName || "Semua Produk";
    $("#resSub").textContent =
      items.length + " produk ditemukan" + (catName ? " di " + catName : "");
    $("#resCrumb").innerHTML =
      '<a href="#/">Beranda</a><span class="crumb-sep">/</span><b>Pencarian</b>';

    const input = $("#searchInput");
    if (input) input.value = query;
    const catSelect = $("#searchCategory");
    if (catSelect && catHeader) catSelect.value = catHeader;
    const sort = $("#sortSelect");
    if (sort) sort.value = "unggulan";

    renderResultsChips();
    renderResults();
  }

  /* ---------- Halaman keranjang ---------- */
  function cartItemHTML(item) {
    const p = PRODUCT_MAP[item.id] || {};
    const price = item.price || p.price || 0;
    const old = p.old || null;
    const qty = item.qty || 1;
    const img = item.image || (p.id ? imgOf(p) : "");
    return `
      <article class="cart-item" data-id="${item.id}">
        <div class="ci-media">
          <img src="${img}" alt="${item.name || p.name || "Produk"}" loading="lazy" width="120" height="120">
        </div>
        <div class="ci-info">
          <h3 class="ci-name">${item.name || p.name || "Produk Tobazon"}</h3>
          <p class="ci-stock"><span class="ci-dot"></span>Stok tersedia</p>
          ${p.prime ? '<p class="ci-prime"><svg class="ic"><use href="#i-check"></use></svg> prime · pengiriman ekspres</p>' : ""}
          <div class="ci-actions">
            <div class="qty-stepper" role="group" aria-label="Atur jumlah">
              <button type="button" class="qty-btn" data-qty="minus" aria-label="Kurangi jumlah">−</button>
              <span class="qty-val" aria-live="polite">${qty}</span>
              <button type="button" class="qty-btn" data-qty="plus" aria-label="Tambah jumlah">+</button>
            </div>
            <button type="button" class="ci-action ci-danger" data-remove>Hapus</button>
            <button type="button" class="ci-action" data-soon="Simpan untuk nanti">Simpan untuk nanti</button>
          </div>
        </div>
        <div class="ci-price">
          <span class="ci-price-now">${rupiah(price * qty)}</span>
          <span class="ci-price-each">${rupiah(price)} / item</span>
          ${old ? '<span class="ci-price-old">' + rupiah(old) + "</span>" : ""}
        </div>
      </article>`;
  }

  function renderCart() {
    const layout = $("#cartLayout");
    const empty = $("#cartEmpty");
    if (!layout || !empty) return;

    const items = Cart.items;
    const count = Cart.count();

    if (!items.length) {
      layout.hidden = true;
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    layout.hidden = false;

    $("#cartItems").innerHTML = items.map(cartItemHTML).join("");
    $("#cartTitleCount").textContent = "(" + count + " item)";
    $("#cartCountBottom").textContent = count;
    $("#sumCount").textContent = count;

    const subtotal = Cart.subtotal();
    let savings = 0;
    items.forEach((it) => {
      const p = PRODUCT_MAP[it.id];
      if (p && p.old) savings += (p.old - (it.price || p.price)) * (it.qty || 1);
    });

    $("#cartSubtotal").textContent = rupiah(subtotal);
    $("#sumSubtotal").textContent = rupiah(subtotal);
    $("#sumTotal").textContent = rupiah(subtotal);

    const savRow = $("#sumSavingsRow");
    if (savings > 0) {
      savRow.hidden = false;
      $("#sumSavings").textContent = "−" + rupiah(savings);
    } else {
      savRow.hidden = true;
    }

    const THRESHOLD = 300000;
    const msg = $("#freeShipMsg");
    if (subtotal >= THRESHOLD) {
      msg.className = "free-ship is-ok";
      msg.innerHTML =
        '<svg class="ic"><use href="#i-check"></use></svg> Yeay! Pesananmu gratis ongkir.';
    } else {
      msg.className = "free-ship";
      msg.innerHTML =
        "Tambah <b>" + rupiah(THRESHOLD - subtotal) +
        "</b> lagi untuk gratis ongkir.";
    }

    const inCart = new Set(items.map((i) => i.id));
    const reco = PRODUCTS.filter((p) => !inCart.has(p.id)).slice(0, 4);
    const recoGrid = $("#cartRecoGrid");
    if (recoGrid) recoGrid.innerHTML = reco.map((p, i) => productCardHTML(p, i)).join("");
  }

  function initShopPages() {
    views = buildViews();

    // Urutkan hasil
    $("#sortSelect")?.addEventListener("change", (e) => {
      resultsState.sort = e.target.value;
      renderResults();
    });

    $("#emptyReset")?.addEventListener("click", () => goRoute("#/kategori/semua"));
    $("#checkoutBtn")?.addEventListener("click", () =>
      showToast("Checkout & pembayaran akan hadir pada tahap berikutnya.")
    );

    // Kontrol qty & hapus di halaman keranjang
    document.addEventListener("click", (e) => {
      const qtyBtn = e.target.closest("[data-qty]");
      const removeBtn = e.target.closest("[data-remove]");
      if (qtyBtn) {
        const row = e.target.closest(".cart-item");
        const item = Cart.items.find((i) => i.id === row?.dataset.id);
        if (!item) return;
        const delta = qtyBtn.dataset.qty === "plus" ? 1 : -1;
        Cart.setQty(item.id, item.qty + delta);
      } else if (removeBtn) {
        const row = e.target.closest(".cart-item");
        if (row?.dataset.id) Cart.remove(row.dataset.id);
      }
    });

    // Segarkan halaman keranjang jika terbuka saat cart berubah
    document.addEventListener("tobazon:cartchange", () => {
      if ((location.hash || "").startsWith("#/keranjang")) renderCart();
    });

    window.addEventListener("hashchange", handleRoute);
    handleRoute();
  }

  /* ----------------------------------------------------------
     BOOT
  ---------------------------------------------------------- */
  function init() {
    Cart.init();
    initCartTrigger();
    initHeaderScroll();
    initDrawer();
    initAccountDropdown();
    initSearch();
    initHero();
    initSoonLinks();
    initCatalog();
    initShopPages();

    const yearEl = $("#year");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // API publik untuk tahap pengembangan berikutnya
    window.Tobazon = { Cart, toast: showToast };

    // eslint-disable-next-line no-console
    console.log(
      "%cTobazon%c tahap 1 siap — header, navigasi & hero aktif.",
      "background:#131921;color:#FEBD69;font-weight:800;padding:4px 8px;border-radius:4px;",
      "color:#232F3E;font-weight:600;"
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

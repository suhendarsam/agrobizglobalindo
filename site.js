"use strict";

(() => {
  const state = {
    content: null,
    category: "All",
    query: "",
    cart: [],
    cartReturnFocus: null,
    toastTimer: null
  };

  const byId = (id) => document.getElementById(id);
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

  function externalUrl(value) {
    try {
      const url = new URL(String(value ?? ""));
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function mediaUrl(path) {
    if (!path) return "";
    const value = String(path).trim();
    if (/^https?:\/\//i.test(value)) return value;
    return new URL(value.replace(/^\/+/, ""), document.baseURI).href;
  }

  function showError(message) {
    const status = byId("site-status");
    status.dataset.state = "error";
    status.textContent = message;
    console.error(message);
  }

  function bindText(content) {
    document.querySelectorAll("[data-bind]").forEach((element) => {
      const value = element.dataset.bind.split(".").reduce((object, key) => object?.[key], content);
      if (value !== undefined && value !== null) element.textContent = value;
    });

    document.querySelectorAll("[data-bind-logo]").forEach((element) => {
      const value = element.dataset.bindLogo.split(".").reduce((object, key) => object?.[key], content);
      if (value) element.src = mediaUrl(value);
    });

    document.title = `${content.site.companyName} — Spices, Coconut, Coal & Global Commodities`;
    document.querySelector('meta[name="description"]').content = content.hero.description;
    byId("email-link").href = `mailto:${content.site.email}`;
    byId("year").textContent = String(new Date().getFullYear());
    byId("catalog-search").placeholder = content.catalog.searchPlaceholder;
    const heroImage = byId("hero-image");
    if (content.hero.image) {
      heroImage.src = mediaUrl(content.hero.image);
      heroImage.alt = content.hero.imageAlt || "";
      heroImage.hidden = false;
      byId("hero-art").classList.add("has-image");
    }
  }

  function renderHighlights() {
    byId("highlights").innerHTML = state.content.highlights.map((item) => `
      <div class="highlight">
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.detail)}</span>
      </div>
    `).join("");
  }

  function renderAbout() {
    const { about } = state.content;
    byId("about-paragraphs").innerHTML = about.paragraphs
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("");
    byId("about-stats").innerHTML = about.stats.map((stat) => `
      <div class="stat"><strong>${escapeHtml(stat.value)}</strong><span>${escapeHtml(stat.label)}</span></div>
    `).join("");
    byId("advantages").innerHTML = about.advantages.map((item) => `
      <article class="advantage">
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
      </article>
    `).join("");
  }

  function renderProcess() {
    byId("process-steps").innerHTML = state.content.process.steps.map((step) => `
      <li class="process-step"><h3>${escapeHtml(step.title)}</h3><p>${escapeHtml(step.description)}</p></li>
    `).join("");
  }

  function renderSectionLayout() {
    const sections = new Map([
      ["home", byId("home")],
      ["products", byId("products")],
      ["about", byId("about")],
      ["process", byId("export-process")],
      ["contact", byId("contact")]
    ]);
    const container = byId("main");
    const included = new Set();
    state.content.sections.forEach((section) => {
      const element = sections.get(section.type);
      if (!element || included.has(section.type)) return;
      included.add(section.type);
      element.hidden = !section.visible;
      container.appendChild(element);
      document.querySelectorAll(`a[href="#${element.id}"]`).forEach((link) => {
        link.hidden = !section.visible;
      });
    });
    sections.forEach((element, type) => {
      if (!included.has(type)) {
        element.hidden = true;
        document.querySelectorAll(`a[href="#${element.id}"]`).forEach((link) => {
          link.hidden = true;
        });
      }
    });
  }

  function activeProducts() {
    const products = state.content.products;
    const query = state.query.trim().toLocaleLowerCase();
    return products.filter((product) => {
      const matchesCategory = state.category === "All" || product.category === state.category;
      const searchable = [product.name, product.sku, product.category, product.origin, product.description]
        .join(" ").toLocaleLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    });
  }

  function renderFilters() {
    const categories = ["All", ...new Set(state.content.products.map((product) => product.category))];
    byId("category-filters").innerHTML = categories.map((category) => `
      <button class="filter-chip" type="button" data-action="filter" data-category="${escapeHtml(category)}"
        aria-pressed="${state.category === category}">${escapeHtml(category)}</button>
    `).join("");
  }

  function priceMarkup(product) {
    if (!product.showPrice || !Number.isFinite(Number(product.price)) || Number(product.price) <= 0) return "";
    const amount = Number(product.price).toLocaleString("en", { maximumFractionDigits: 2 });
    return `<p class="product-price">${escapeHtml(product.priceCurrency || "USD")} ${escapeHtml(amount)} <span>/ ${escapeHtml(product.unit || "unit")}</span></p>`;
  }

  function productMarkup(product) {
    const inCart = state.cart.some((item) => item.sku === product.sku);
    const image = product.image
      ? `<img class="product-image" src="${escapeHtml(mediaUrl(product.image))}" alt="${escapeHtml(product.imageAlt || product.name)}" loading="lazy">`
      : `<div class="product-image-fallback" aria-hidden="true">${escapeHtml(product.category)}</div>`;
    const sourceUrl = externalUrl(product.imageCreditUrl);
    const licenseUrl = externalUrl(product.imageLicenseUrl);
    const credit = product.imageCredit
      ? sourceUrl
        ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(product.imageCredit)}</a>`
        : escapeHtml(product.imageCredit)
      : "";
    const license = product.imageLicense
      ? licenseUrl
        ? `<a href="${escapeHtml(licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(product.imageLicense)}</a>`
        : escapeHtml(product.imageLicense)
      : "";
    const photoCredit = product.image && (credit || license)
      ? `<p class="product-photo-credit">${credit ? `Photo: ${credit}` : ""}${credit && license ? " · " : ""}${license}</p>`
      : "";
    return `
      <article class="product-card">
        <div>
          ${image}
          ${photoCredit}
          <div class="product-meta"><span class="product-category">${escapeHtml(product.category)}</span><span class="product-sku">${escapeHtml(product.sku)}</span></div>
          <h3>${escapeHtml(product.name)}</h3>
          <span class="product-origin">${escapeHtml(product.origin)}</span>
          <p class="product-description">${escapeHtml(product.description)}</p>
        </div>
        <div class="product-bottom">
          <div class="product-unit"><span>Supply unit</span><strong>Per ${escapeHtml(product.unit)}</strong></div>
          ${priceMarkup(product)}
          <div class="product-actions">
            <button class="button button-primary" type="button" data-action="add" data-sku="${escapeHtml(product.sku)}">${inCart ? "In quote" : "Add quote"}</button>
            <button class="button button-inquire" type="button" data-action="product-inquiry" data-sku="${escapeHtml(product.sku)}">WhatsApp</button>
            <button class="button button-outline" type="button" data-action="product-email-inquiry" data-sku="${escapeHtml(product.sku)}">Email</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderProducts() {
    const products = activeProducts();
    byId("catalog-grid").innerHTML = products.length
      ? products.map(productMarkup).join("")
      : '<p class="empty-results">No products match your search. Try another term or choose “All”.</p>';
  }

  function renderCart() {
    byId("header-cart-count").textContent = String(state.cart.length);
    const list = byId("cart-items");
    if (!state.cart.length) {
      list.innerHTML = '<p class="cart-empty">Your quote list is empty.<br>Add products from the catalog to prepare an inquiry.</p>';
      return;
    }
    list.innerHTML = state.cart.map((item) => {
      const sku = escapeHtml(item.sku);
      const isWeightBased = isWeightUnit(item.unit);
      const unitControl = isWeightBased ? `
        <label class="visually-hidden" for="unit-${sku}">Unit for ${escapeHtml(item.name)}</label>
        <select id="unit-${sku}" data-action="unit" data-sku="${sku}">
          <option value="kg" ${item.unit.toLowerCase() === "kg" ? "selected" : ""}>KG</option>
          <option value="MT" ${item.unit.toUpperCase() === "MT" ? "selected" : ""}>MT</option>
        </select>
      ` : "";
      return `
        <div class="cart-item">
          <div><strong>${escapeHtml(item.name)}</strong><small>${sku}${isWeightBased ? "" : ` · ${escapeHtml(item.unit)}`}</small></div>
          <div class="cart-quantity-control">
            <label class="visually-hidden" for="qty-${sku}">Quantity for ${escapeHtml(item.name)}</label>
            <input id="qty-${sku}" type="number" min="${isWeightBased ? "0.000001" : "1"}" step="any" value="${escapeHtml(item.qty)}" data-action="quantity" data-sku="${sku}">
            ${unitControl}
          </div>
          <button class="remove-item" type="button" data-action="remove" data-sku="${sku}">Remove</button>
        </div>
      `;
    }).join("");
  }

  function isWeightUnit(unit) {
    return ["kg", "mt"].includes(String(unit).toLowerCase());
  }

  function convertWeightQuantity(quantity, fromUnit, toUnit) {
    if (fromUnit.toUpperCase() === toUnit.toUpperCase()) return quantity;
    return Number((fromUnit.toLowerCase() === "kg" ? quantity / 1000 : quantity * 1000).toPrecision(12));
  }

  function notify(message) {
    const toast = byId("toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
  }

  function openWhatsApp(message) {
    const number = String(state.content.site.whatsappNumber || "").replace(/\D/g, "");
    if (!number) {
      notify("WhatsApp number is not set. Please contact the site owner.");
      return false;
    }
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
    return true;
  }

  function openEmail(subject, message) {
    const email = String(state.content.site.email || "").trim();
    if (!email) {
      notify("Email address is not set. Please contact the site owner.");
      return false;
    }
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    return true;
  }

  function toggleCart(open) {
    const cart = byId("quote-cart");
    if (open) state.cartReturnFocus = document.activeElement;
    byId("cart-backdrop").hidden = !open;
    cart.classList.toggle("is-open", open);
    cart.setAttribute("aria-hidden", String(!open));
    cart.inert = !open;
    document.body.classList.toggle("cart-open", open);
    if (open) cart.querySelector("input, button")?.focus();
    else state.cartReturnFocus?.focus?.();
  }

  function addProduct(sku) {
    const product = state.content.products.find((item) => item.sku === sku);
    if (!product) return;
    const existing = state.cart.find((item) => item.sku === sku);
    if (existing) existing.qty += 1;
    else state.cart.push({ sku, name: product.name, unit: product.unit, qty: product.unit === "MT" ? 10 : 100 });
    renderCart();
    renderProducts();
    notify(`${product.name} added. Tap Quote cart to review and send your request.`);
  }

  function bindEvents() {
    document.addEventListener("click", (event) => {
      const action = event.target.closest("[data-action]");
      if (action) {
        if (action.dataset.action === "filter") {
          state.category = action.dataset.category;
          renderFilters();
          renderProducts();
        } else if (action.dataset.action === "add") {
          addProduct(action.dataset.sku);
        } else if (action.dataset.action === "remove") {
          state.cart = state.cart.filter((item) => item.sku !== action.dataset.sku);
          renderCart();
          renderProducts();
        } else if (action.dataset.action === "product-inquiry") {
          const product = state.content.products.find((item) => item.sku === action.dataset.sku);
          if (product) openWhatsApp(`Hello ${state.content.site.companyName},\n\nI would like to request a wholesale/export quote for:\n• ${product.name} (${product.sku})\n• Unit: ${product.unit}\n\nPlease share your best price and availability.`);
        } else if (action.dataset.action === "product-email-inquiry") {
          const product = state.content.products.find((item) => item.sku === action.dataset.sku);
          if (product) openEmail(
            `Wholesale/export quote request — ${product.name}`,
            `Hello ${state.content.site.companyName},\n\nI would like to request a wholesale/export quote for:\n- ${product.name} (${product.sku})\n- Unit: ${product.unit}\n\nPlease share your best price and availability.`
          );
        } else if (action.dataset.action === "open-cart") {
          toggleCart(true);
        } else if (action.dataset.action === "close-cart") {
          toggleCart(false);
        } else if (action.dataset.action === "direct-whatsapp") {
          openWhatsApp(`Hello ${state.content.site.companyName}, I would like to inquire about your wholesale and export commodities.`);
        } else if (action.dataset.action === "direct-email") {
          openEmail(
            `Wholesale and export inquiry — ${state.content.site.companyName}`,
            `Hello ${state.content.site.companyName},\n\nI would like to inquire about your wholesale and export commodities.`
          );
        }
      }
      if (event.target.id === "cart-backdrop") toggleCart(false);
      if (event.target.closest(".primary-nav a")) {
        document.querySelector(".primary-nav").classList.remove("is-open");
        byId("menu-toggle").setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("change", (event) => {
      const action = event.target.dataset.action;
      const item = state.cart.find((row) => row.sku === event.target.dataset.sku);
      if (action === "quantity") {
        const quantity = Number(event.target.value);
        if (item) item.qty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
        event.target.value = String(item?.qty || 1);
      } else if (action === "unit" && item && isWeightUnit(item.unit) && isWeightUnit(event.target.value)) {
        item.qty = convertWeightQuantity(item.qty, item.unit, event.target.value);
        item.unit = event.target.value;
        event.target.closest(".cart-item").querySelector('[data-action="quantity"]').value = String(item.qty);
      }
    });

    byId("catalog-search").addEventListener("input", (event) => {
      state.query = event.target.value;
      renderProducts();
    });

    byId("inquiry-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const channel = event.submitter?.dataset.channel;
      const subject = `Website inquiry — ${state.content.site.companyName}`;
      const message = `WEBSITE INQUIRY — ${state.content.site.companyName}\nName: ${form.get("name")}\nCompany: ${form.get("company") || "Not specified"}\nDestination: ${form.get("destination") || "Not specified"}\nPreferred currency: ${form.get("currency")}\n\n${form.get("message")}`;
      if (channel === "email") openEmail(subject, message);
      else openWhatsApp(`*${message.split("\n")[0]}*\nName: *${form.get("name")}*\nCompany: ${form.get("company") || "Not specified"}\nDestination: ${form.get("destination") || "Not specified"}\nPreferred currency: ${form.get("currency")}\n\n${form.get("message")}`);
    });

    byId("cart-form").addEventListener("submit", (event) => {
      event.preventDefault();
      if (!state.cart.length) {
        notify("Add at least one product to your quote first.");
        return;
      }
      const form = new FormData(event.currentTarget);
      const destination = String(form.get("destination") || "").trim();
      if (!destination) {
        notify("Enter a destination port or city before sending.");
        event.currentTarget.elements.destination.focus();
        return;
      }
      const items = state.cart.map((item, index) => `${index + 1}. ${item.name} (${item.sku}) — Qty: ${item.qty} ${item.unit}`).join("\n");
      const company = form.get("company") || "Not specified";
      const remarks = String(form.get("remarks") || "").trim();
      const remarksLine = remarks ? `Remarks / requirements: ${remarks}\n` : "";
      const subject = `Export quote request — ${state.content.site.companyName}`;
      const message = `EXPORT QUOTE REQUEST — ${state.content.site.companyName}\nName: ${form.get("buyer")}\nCompany: ${company}\nDestination: ${destination}\nPreferred currency: ${form.get("currency")}\n${remarksLine}------------------------\n${items}\n------------------------\nPlease send your best quotation and lead time.`;
      const opened = event.submitter?.dataset.channel === "email"
        ? openEmail(subject, message)
        : openWhatsApp(`*EXPORT QUOTE REQUEST — ${state.content.site.companyName}*\nName: *${form.get("buyer")}*\nCompany: ${company}\nDestination: ${destination}\nPreferred currency: ${form.get("currency")}\n${remarksLine}------------------------\n${items}\n------------------------\nPlease send your best quotation & lead time.`);
      if (!opened) return;
      state.cart = [];
      event.currentTarget.reset();
      renderCart();
      renderProducts();
      toggleCart(false);
    });

    const menuButton = byId("menu-toggle");
    menuButton.addEventListener("click", () => {
      const isOpen = document.querySelector(".primary-nav").classList.toggle("is-open");
      menuButton.setAttribute("aria-expanded", String(isOpen));
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") toggleCart(false);
    });
  }

  async function init() {
    try {
      const response = await fetch("content/site.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`Content request failed (${response.status}).`);
      const content = await response.json();
      if (!content.site?.companyName || !Array.isArray(content.products) || !Array.isArray(content.sections)) {
        throw new Error("The website content file is missing required fields.");
      }
      state.content = content;
      bindText(content);
      renderHighlights();
      renderAbout();
      renderProcess();
      renderSectionLayout();
      renderFilters();
      renderProducts();
      renderCart();
      bindEvents();
      byId("site-status").hidden = true;
    } catch (error) {
      showError("Website content did not load. Refresh the page, or ask the site administrator to check content/site.json.");
      console.error(error);
    }
  }

  init();
})();

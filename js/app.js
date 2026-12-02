const SUPABASE_URL = "https://ktzxeqvrliqauctlbajt.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0enhlcXZybGlxYXVjdGxiYWp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIwMDI0MDYsImV4cCI6MjEwNzU3ODQwNn0.j5m4E_V_qySuVayJCkR3j_2b8wL3cIqKMT_XNHJl8Os";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let products = [];
let currentCategory = "All";
let currentSearch = "";
let currentSort = "default";

/* ---------- PRODUCTS ---------- */

function renderProducts(list) {
  const container = document.getElementById("product-list");
  if (!container) return;
  container.innerHTML = "";
  list.forEach(prod => {
    const stockLabel = prod.stock === 0 ? "Out of Stock"
      : prod.stock <= 5 ? "Low Stock" : "In Stock";
    const stockClass = prod.stock === 0 ? "out" : prod.stock <= 5 ? "low" : "in";
    container.innerHTML += `
      <div class="product">
        <img src="images/${prod.name}.${prod.name === "Smartphone" ? "avif" : "jpg"}" alt="${prod.name}">
        <h3>${prod.name}</h3>
        <p>AED ${prod.price.toLocaleString()}</p>
        <p class="stock ${stockClass}">${stockLabel}</p>
        <button ${prod.stock === 0 ? "disabled" : ""} onclick='addToCart(${JSON.stringify(prod)})'>Add to Cart</button>
        <a href="product-detail.html?id=${prod.product_id}">View details</a>
      </div>`;
  });
}

function applyAll() {
  let result = products.filter(p =>
    (currentCategory === "All" || p.category === currentCategory) &&
    p.name.toLowerCase().includes(currentSearch)
  );
  if (currentSort === "low-high") result.sort((a, b) => a.price - b.price);
  if (currentSort === "high-low") result.sort((a, b) => b.price - a.price);
  renderProducts(result);
}

async function loadProducts() {
  const { data, error } = await supabaseClient
    .from("product").select("*, category(category_name)").order("name");
  if (error) {
    document.getElementById("product-list").innerHTML =
      `<p>Could not load products: ${error.message}</p>`;
    return;
  }
  products = data.map(p => ({ ...p, category: p.category.category_name }));
  renderProducts(products);
}

/* ---------- LAB 9: SMART SEARCH ---------- */

function scoreProduct(product, queryWords) {
  const text = `${product.name} ${product.description || ""} ${product.category || ""}`.toLowerCase();
  let score = 0;
  queryWords.forEach(word => {
    if (text.includes(word)) score += 1;
  });
  return score;
}

function extractMaxPrice(query) {
  const match = query.match(/under\s+(\d+)|below\s+(\d+)/i);
  if (!match) return null;
  return Number(match[1] || match[2]);
}

function smartSearch(query, allProducts) {
  const maxPrice = extractMaxPrice(query);
  const candidates = maxPrice ? allProducts.filter(p => p.price <= maxPrice) : allProducts;

  // remove the "under 200" part so it is not scored as keywords
  const cleaned = query.replace(/(under|below)\s+\d+/gi, "");
  const queryWords = cleaned.toLowerCase().split(/\s+/).filter(w => w.length > 2);

  return candidates
    .map(p => ({ product: p, score: scoreProduct(p, queryWords) }))
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(r => r.product);
}

// Only run product code on pages that have the product list
if (document.getElementById("product-list")) {

  const smartBox = document.getElementById("smart-search");
  if (smartBox) {
    smartBox.addEventListener("input", e => {
      const query = e.target.value;
      const resultsDiv = document.getElementById("smart-results");
      if (query.length < 3) { resultsDiv.innerHTML = ""; return; }

      const matches = smartSearch(query, products);
      resultsDiv.innerHTML = matches.length
        ? matches.map(p => `<p><a href="product-detail.html?id=${p.product_id}">${p.name}</a> — AED ${p.price}</p>`).join("")
        : "<p>No matches. Try different words.</p>";
    });
  }

  const searchBox = document.getElementById("search-box");
  if (searchBox) {
    searchBox.addEventListener("input", e => {
      currentSearch = e.target.value.toLowerCase();
      applyAll();
    });
  }

  document.querySelectorAll(".category-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      currentCategory = btn.dataset.category;
      applyAll();
    });
  });

  const sortSelect = document.getElementById("sort-select");
  if (sortSelect) {
    sortSelect.addEventListener("change", e => {
      currentSort = e.target.value;
      applyAll();
    });
  }

  loadProducts();
}

/* ---------- CART ---------- */

function getCart() {
  return JSON.parse(localStorage.getItem("cart") || "[]");
}

function saveCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
}

function addToCart(product) {
  const cart = getCart();
  const existing = cart.find(item => item.product_id === product.product_id);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ ...product, quantity: 1 });
  }
  saveCart(cart);
  alert(product.name + " added to cart");
}

function removeFromCart(productId) {
  saveCart(getCart().filter(item => item.product_id !== productId));
}

function updateQuantity(productId, quantity) {
  quantity = Number(quantity);
  if (quantity <= 0) return removeFromCart(productId);
  const cart = getCart().map(item =>
    item.product_id === productId ? { ...item, quantity } : item
  );
  saveCart(cart);
}

/* ---------- AUTH ---------- */

async function updateNavForAuth() {
  const navSlot = document.getElementById("auth-nav-slot");
  if (!navSlot) return;
  const { data: { user } } = await supabaseClient.auth.getUser(); 
if (user) {
  navSlot.innerHTML = '<span id="user-greeting"></span> <a href="#" onclick="logout()">Log out</a>';
  document.getElementById('user-greeting').textContent = 'Hi, ' + user.email;
} else {
  navSlot.innerHTML = `<a href="login.html">Login</a> <a href="register.html">Register</a>`;
}
}
async function logout() {
  await supabaseClient.auth.signOut();
  window.location.href = "index.html";
}

async function requireLogin() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) window.location.href = "login.html";
  return user;
}

updateNavForAuth();
(() => {
  "use strict";

  const app = document.getElementById("app");
  const config = window.LOJAO_CONFIG || {};
  const roleNames = { MANAGER: "Gerente", INVESTOR: "Investidor", SELLER: "Vendedor", CUSTOMER: "Cliente" };
  const permissionNames = {
    "dashboard.read": "Dashboard e indicadores",
    "products.read": "Consultar produtos",
    "products.create": "Cadastrar produtos",
    "products.edit": "Gerenciar categorias e marcas; editar produtos próprios",
    "products.edit.own": "Editar produtos próprios",
    "products.delete.own": "Desativar produtos próprios",
    "products.cost.read": "Consultar custos de aquisição",
    "products.cost.manage": "Cadastrar e alterar custos dos produtos",
    "stock.read": "Consultar estoque e movimentações",
    "stock.adjust": "Fazer ajustes e entradas de estoque",
    "sales.create": "Realizar vendas no PDV",
    "sales.read.own": "Consultar vendas próprias",
    "sales.read.all": "Consultar vendas de todos",
    "commissions.read.own": "Consultar comissões próprias",
    "commissions.read.all": "Consultar comissões de todos",
    "employees.read": "Consultar equipe",
    "employees.manage": "Gerenciar equipe e pagamentos",
    "finance.read": "Consultar financeiro e custos",
    "finance.manage": "Registrar e gerenciar despesas",
    "investors.read": "Consultar investidores e participações",
    "investors.manage": "Gerenciar investidores e distribuições",
    "orders.read": "Consultar pedidos e encomendas",
    "orders.manage": "Gerenciar pedidos",
    "reports.read": "Consultar e exportar relatórios",
    "users.read": "Consultar usuários",
    "users.manage": "Convidar usuários e ajustar permissões",
    "activity.read": "Consultar histórico de atividades",
    "settings.read": "Consultar configurações"
  };
  const icons = {
    home: '<svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>',
    pos: '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.2 11.5a2 2 0 0 0 2 1.5h8.5a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/></svg>',
    products: '<svg viewBox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>',
    stock: '<svg viewBox="0 0 24 24"><path d="M4 5h16v15H4zM8 5V3h8v2M8 10h8M8 14h5"/></svg>',
    sales: '<svg viewBox="0 0 24 24"><path d="M4 19V5M4 19h17M8 15l4-4 3 2 5-7"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8M18 15a6 6 0 0 1 4 6"/></svg>',
    finance: '<svg viewBox="0 0 24 24"><path d="M3 6h18v14H3zM3 9h18M7 15h4"/><path d="M7 3h10"/></svg>',
    investors: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2"/><path d="M2 20a7 7 0 0 1 14 0M16 15a5 5 0 0 1 6 5"/></svg>',
    orders: '<svg viewBox="0 0 24 24"><path d="M4 4h16v17H4zM8 8h8M8 12h8M8 16h5"/></svg>',
    report: '<svg viewBox="0 0 24 24"><path d="M4 20V4M4 20h17M8 16v-4M13 16V7M18 16v-7"/></svg>',
    log: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    store: '<svg viewBox="0 0 24 24"><path d="M4 10v10h16V10M2 4h20l-2 6H4L2 4Z"/><path d="M9 20v-6h6v6"/></svg>',
    logout: '<svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg>'
  };
  let supabase;
  let authUser = null;
  let profile = null;
  let currentRoute = "";
  let posItems = [];
  let cachedProducts = [];
  let cachedCategories = [];
  let productSearch = "";
  let productModalId = null;
  let publicCart = [];
  let favoriteIds = new Set();
  let realtimeChannel = null;
  let realtimeTimer = null;
  let toastTimer;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const money = (value) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value || 0));
  const dateTime = (value) => value ? new Date(value).toLocaleString("pt-BR") : "—";
  const dateOnly = (value) => value ? new Date(value).toLocaleDateString("pt-BR") : "—";
  const userRole = () => profile?.role || "CUSTOMER";
  const has = (permission) => {
    if (!profile?.active) return false;
    if (userRole() === "MANAGER") return true;
    if (userRole() === "SELLER") return ["sales.create", "sales.read.own", "products.read", "commissions.read.own", "payments.read.own"].includes(permission);
    return userRole() === "INVESTOR" && profile.permissions?.[permission] === true;
  };
  const publicImage = (path) => {
    if (!path || !supabase) return "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=700&q=75";
    return supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  };

  function toast(message, error = false) {
    const node = document.getElementById("toast");
    node.textContent = message;
    node.style.background = error ? "var(--red)" : "var(--navy)";
    node.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove("show"), 3200);
  }

  function friendlyError(error) {
    const message = error?.message || "Não foi possível concluir a operação.";
    const known = {
      "Invalid login credentials": "E-mail ou senha inválidos.",
      "Email not confirmed": "Confirme seu e-mail antes de entrar.",
      "not authorized": "Seu perfil não tem permissão para esta operação.",
      "insufficient stock": "Estoque insuficiente para concluir esta operação.",
      "payment total does not match sale": "A soma dos pagamentos deve ser igual ao total da venda.",
      "discount requires manager": "Desconto somente com autorização do gerente."
    };
    const match = Object.keys(known).find((key) => message.toLowerCase().includes(key.toLowerCase()));
    return match ? known[match] : message;
  }

  async function query(promise) {
    const { data, error } = await promise;
    if (error) throw error;
    return data;
  }

  function configScreen() {
    app.innerHTML = `<main class="login-screen"><section class="login-art"><span class="eyebrow" style="color:var(--yellow)">LOJÃO DO JEANS · GESTÃO</span><h1>Um único sistema.<br>Uma loja inteira conectada.</h1><p>Configure a conexão pública do Supabase para iniciar o sistema integrado com autenticação e permissões no banco de dados.</p></section><section class="login-box-wrap"><div class="login-box"><span class="brand-mark">LJ</span><h2>Configuração necessária</h2><p>O projeto ainda não tem as credenciais públicas do Supabase.</p><div class="notice">Edite <strong>config.js</strong> com a URL do projeto e a chave <strong>anon/public</strong>. Nunca use a chave <strong>service_role</strong> no site.</div><p style="margin-top:16px">Depois, aplique a migração SQL e configure as contas iniciais conforme o README.</p></div></section></main>`;
  }

  function loginScreen() {
    app.innerHTML = `<main class="login-screen"><section class="login-art"><span class="eyebrow" style="color:var(--yellow)">LOJÃO DO JEANS · GESTÃO</span><h1>Gestão simples.<br>Loja em movimento.</h1><p>Entre para acessar o painel adequado ao seu perfil. Os dados e as permissões são protegidos pelo Supabase.</p></section><section class="login-box-wrap"><div class="login-box"><form id="login-form"><span class="brand-mark">LJ</span><h2>Acesse sua conta</h2><p>Entre com o e-mail e senha cadastrados pela loja.</p><div class="field"><label for="login-email">E-mail</label><input id="login-email" type="email" autocomplete="username" required></div><div class="field"><label for="login-password">Senha</label><input id="login-password" type="password" autocomplete="current-password" required></div><div id="login-error" class="error"></div><button class="button blue" style="width:100%;margin-top:10px">ENTRAR NO SISTEMA</button><button type="button" class="public-link" id="show-signup" style="width:100%;border:0;background:transparent">Criar conta de cliente</button><a class="public-link" href="#loja">Ir para o catálogo público</a></form><form id="signup-form" hidden><h2>Conta de cliente</h2><p>Crie sua conta opcional para acompanhar seus pedidos.</p><div class="field"><label>Nome</label><input name="name" required minlength="2"></div><div class="field"><label>E-mail</label><input name="email" type="email" required></div><div class="field"><label>Senha (mínimo 8 caracteres)</label><input name="password" type="password" minlength="8" required></div><div id="signup-error" class="error"></div><button class="button blue" style="width:100%">CRIAR CONTA</button><button type="button" class="public-link" id="show-login" style="width:100%;border:0;background:transparent">Voltar ao login</button></form></div></section></main>`;
    document.getElementById("login-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const errorNode = document.getElementById("login-error");
      errorNode.textContent = "";
      const button = event.currentTarget.querySelector("button");
      button.disabled = true;
      try {
        const { error } = await supabase.auth.signInWithPassword({
          email: document.getElementById("login-email").value.trim(),
          password: document.getElementById("login-password").value
        });
        if (error) throw error;
        await loadIdentity();
        location.hash = roleHome();
      } catch (error) {
        errorNode.textContent = friendlyError(error);
      } finally {
        button.disabled = false;
      }
    });
    document.getElementById("show-signup").addEventListener("click", () => {
      document.getElementById("login-form").hidden = true;
      document.getElementById("signup-form").hidden = false;
    });
    document.getElementById("show-login").addEventListener("click", () => {
      document.getElementById("signup-form").hidden = true;
      document.getElementById("login-form").hidden = false;
    });
    document.getElementById("signup-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const fd = new FormData(form);
      const errorNode = document.getElementById("signup-error");
      const button = form.querySelector("button");
      errorNode.textContent = "";
      button.disabled = true;
      try {
        const { data, error } = await supabase.auth.signUp({
          email: String(fd.get("email")).trim(),
          password: String(fd.get("password")),
          options: { data: { name: String(fd.get("name")).trim() } }
        });
        if (error) throw error;
        if (data.session) {
          await loadIdentity();
          location.hash = "#minha-conta";
        } else {
          errorNode.className = "success-text";
          errorNode.textContent = "Conta criada. Confirme seu e-mail para entrar.";
        }
      } catch (error) {
        errorNode.textContent = friendlyError(error);
      } finally { button.disabled = false; }
    });
  }

  function roleHome() {
    if (userRole() === "MANAGER") return "#admin";
    if (userRole() === "INVESTOR") return "#investidor";
    if (userRole() === "SELLER") return "#vendedor";
    return "#loja";
  }

  const routeMeta = {
    admin: { title: "Visão geral", icon: "home", permission: "dashboard.read", group: "OPERAÇÃO" },
    investor: { title: "Visão do investidor", icon: "home", permission: "dashboard.read", group: "OPERAÇÃO" },
    vendedor: { title: "Ponto de venda", icon: "pos", permission: "sales.create", group: "OPERAÇÃO" },
    pdv: { title: "Ponto de venda", icon: "pos", permission: "sales.create", group: "OPERAÇÃO" },
    produtos: { title: "Produtos", icon: "products", permission: "products.read", group: "CATÁLOGO" },
    estoque: { title: "Estoque", icon: "stock", permission: "stock.read", group: "CATÁLOGO" },
    vendas: { title: "Vendas", icon: "sales", permission: "sales.read.own", group: "OPERAÇÃO" },
    comissoes: { title: "Minhas comissões", icon: "finance", permission: "commissions.read.own", group: "PESSOAL" },
    pagamentos: { title: "Meus pagamentos", icon: "finance", permission: "payments.read.own", group: "PESSOAL" },
    equipe: { title: "Equipe", icon: "users", permission: "employees.manage", group: "ADMINISTRAÇÃO" },
    financeiro: { title: "Financeiro", icon: "finance", permission: "finance.read", group: "ADMINISTRAÇÃO" },
    investidores: { title: "Investidores", icon: "investors", permission: "investors.read", group: "ADMINISTRAÇÃO" },
    pedidos: { title: "Pedidos e encomendas", icon: "orders", permission: "orders.read", group: "COMERCIAL" },
    relatorios: { title: "Relatórios", icon: "report", permission: "reports.read", group: "ANÁLISE" },
    usuarios: { title: "Usuários e permissões", icon: "users", permission: "users.manage", group: "ADMINISTRAÇÃO" },
    atividade: { title: "Histórico de atividades", icon: "log", permission: "activity.read", group: "ADMINISTRAÇÃO" }
  };

  function permittedRoute(route) {
    const meta = routeMeta[route];
    if (!meta || !has(meta.permission)) return false;
    if (userRole() === "SELLER" && ["admin", "investor", "financeiro", "equipe", "investidores", "usuarios", "atividade"].includes(route)) return false;
    if (userRole() === "INVESTOR" && ["equipe", "atividade"].includes(route)) return false;
    return true;
  }

  function navigation() {
    const routes = Object.keys(routeMeta).filter(permittedRoute);
    const groups = [...new Set(routes.map((route) => routeMeta[route].group))];
    return groups.map((group) => `<div class="nav-label">${group}</div><div class="nav-list">${
      routes.filter((route) => routeMeta[route].group === group).map((route) =>
        `<button class="nav-link ${currentRoute === route ? "active" : ""}" data-route="${route}">${icons[routeMeta[route].icon]}<span>${routeMeta[route].title}</span></button>`
      ).join("")
    }</div>`).join("");
  }

  function appShell(route) {
    const title = routeMeta[route]?.title || "Gestão comercial";
    const initials = (profile?.name || "U").trim().split(/\s+/).slice(0,2).map((part) => part[0]).join("").toUpperCase();
    app.innerHTML = `<div class="app-shell"><aside class="sidebar" id="sidebar"><a class="brand" href="${roleHome()}"><span class="brand-mark">LJ</span><span><b>LOJÃO DO JEANS</b><small>GESTÃO COMERCIAL</small></span></a>${navigation()}<div class="side-bottom"><button class="nav-link" data-route="loja">${icons.store}<span>Catálogo público</span></button><button class="nav-link" id="logout">${icons.logout}<span>Sair do sistema</span></button></div></aside><main class="main"><header class="topbar"><div class="top-left"><button class="button light hamburger" id="menu-button" aria-label="Abrir menu">☰</button><span class="topbar-title">${esc(title)}</span></div><div class="top-right"><span class="role-pill">${roleNames[userRole()]}</span><div class="user-chip"><span class="avatar">${esc(initials)}</span><span>${esc(profile?.name || profile?.email)}</span></div></div></header><section class="content" id="page-content"><div class="empty">Carregando dados...</div></section></main></div>`;
    document.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => {
      if (button.dataset.route === "loja") location.hash = "#loja";
      else location.hash = `#${button.dataset.route}`;
    }));
    document.querySelectorAll("[data-edit-permissions]").forEach(button=>button.addEventListener("click",()=>{
      const user=users.find(item=>item.id===button.dataset.editPermissions);
      const fields=Object.entries(permissionNames).map(([key,label])=>`<label class="field" style="display:flex;align-items:center;gap:8px"><input type="checkbox" data-existing-permission="${esc(key)}" ${user.permissions?.[key]===true?"checked":""}><span>${esc(label)}</span></label>`).join("");
      document.body.insertAdjacentHTML("beforeend",`<div class="modal-backdrop" id="permissions-modal"><form class="modal" id="permissions-form"><div class="modal-head"><h2>Permissões de ${esc(user.name)}</h2><button type="button" class="button light" id="close-permissions">Fechar</button></div><p class="muted">Produtos de investidores só podem ser editados pelo próprio criador; gerente pode administrar todos.</p><div class="form-grid">${fields}</div><div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="button blue">SALVAR PERMISSÕES</button></div></form></div>`);
      const modal=document.getElementById("permissions-modal");
      document.getElementById("close-permissions").addEventListener("click",()=>modal.remove());
      document.getElementById("permissions-form").addEventListener("submit",async(event)=>{
        event.preventDefault();
        const permissions=Object.fromEntries([...document.querySelectorAll("[data-existing-permission]")].map(node=>[node.dataset.existingPermission,node.checked]));
        try{await query(supabase.from("profiles").update({permissions}).eq("id",user.id));modal.remove();toast("Permissões atualizadas no Supabase.");await renderUsers();}
        catch(error){toast(friendlyError(error),true);}
      });
    }));
    document.getElementById("logout").addEventListener("click", async () => {
      const { error } = await supabase.auth.signOut();
      if (error) toast(friendlyError(error), true);
      authUser = null;
      profile = null;
      location.hash = "#login";
    });
    document.getElementById("menu-button").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
  }

  function pageHead(title, description, action = "") {
    return `<div class="page-head"><div><div class="eyebrow">LOJÃO DO JEANS</div><h1>${esc(title)}</h1><p>${esc(description || "")}</p></div>${action}</div>`;
  }

  function stat(title, value, hint = "") {
    return `<article class="stat"><div class="stat-title">${esc(title)}</div><div class="stat-value">${esc(value)}</div><div class="stat-hint">${esc(hint)}</div></article>`;
  }

  async function getProducts(publicOnly = false, search = "") {
    const data = await query(supabase.rpc("read_products", {
      p_public: publicOnly,
      p_search: search,
      p_category_id: null
    }));
    return Array.isArray(data) ? data : [];
  }

  async function getSales(limit = 100) {
    const data = await query(supabase.rpc("read_sales", { p_limit: limit }));
    return Array.isArray(data) ? data : [];
  }

  async function renderRoute(route) {
    if (!supabase) return configScreen();
    if (route === "loja") return renderStore();
    if (!authUser) return loginScreen();
    if (!profile?.active) {
      await supabase.auth.signOut();
      toast("Seu acesso está desativado. Fale com o gerente.", true);
      return loginScreen();
    }
    if (userRole() === "CUSTOMER") {
      if (route === "minha-conta") return renderCustomerOrders();
      return renderStore();
    }
    if (route === "login") route = roleHome().slice(1);
    if (route === "admin" && userRole() !== "MANAGER") route = roleHome().slice(1);
    if (route === "investor" && userRole() !== "INVESTOR" && userRole() !== "MANAGER") route = roleHome().slice(1);
    if (route === "vendedor" && userRole() !== "SELLER" && userRole() !== "MANAGER") route = roleHome().slice(1);
    if (route === "vendedor") route = "pdv";
    if (!permittedRoute(route)) {
      const fallback = roleHome().slice(1);
      if (route !== fallback && routeMeta[fallback] && permittedRoute(fallback)) {
        location.hash = `#${fallback}`;
        return;
      }
      app.innerHTML = `<main class="login-box-wrap"><div class="notice">Este perfil não tem permissão para acessar esta página. Se precisar, fale com o gerente da loja.</div></main>`;
      return;
    }
    currentRoute = route;
    appShell(route);
    try {
      if (route === "admin" || route === "investor") await renderDashboard(route);
      else if (route === "pdv") await renderPOS();
      else if (route === "produtos") await renderProducts();
      else if (route === "estoque") await renderStock();
      else if (route === "vendas") await renderSales();
      else if (route === "comissoes") await renderCommissions();
      else if (route === "pagamentos") await renderMyPayments();
      else if (route === "equipe") await renderEmployees();
      else if (route === "financeiro") await renderFinance();
      else if (route === "investidores") await renderInvestors();
      else if (route === "pedidos") await renderOrders();
      else if (route === "relatorios") await renderReports();
      else if (route === "usuarios") await renderUsers();
      else if (route === "atividade") await renderActivity();
    } catch (error) {
      document.getElementById("page-content").innerHTML = `<div class="notice error">Não foi possível carregar esta página: ${esc(friendlyError(error))}</div>`;
      console.error("Page load:", error);
    }
  }

  async function loadIdentity() {
    const { data: { user } } = await supabase.auth.getUser();
    authUser = user;
    if (!user) { profile = null; return; }
    profile = await query(supabase.from("profiles").select("id,name,email,role,permissions,active,phone").eq("id", user.id).single());
  }

  async function startRealtime() {
    if (realtimeChannel) {
      await supabase.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
    if (!supabase) return;
    const tables=["products","product_variants","categories","brands"];
    if (authUser) {
      tables.push("profiles");
      if(has("sales.read.own")||has("sales.read.all"))tables.push("sales");
      if(has("stock.read"))tables.push("stock_movements");
      if(has("orders.read"))tables.push("orders");
      if(has("finance.read"))tables.push("expenses");
      if(has("commissions.read.own")||has("commissions.read.all"))tables.push("commissions");
      if(has("employees.read"))tables.push("employee_payments");
      if(has("investors.read"))tables.push("investors","investor_contributions","investor_distributions");
    }
    realtimeChannel=supabase.channel(`lojao-${authUser?.id||"public"}`);
    for(const table of tables){
      realtimeChannel=realtimeChannel.on("postgres_changes",{event:"*",schema:"public",table},(payload)=>{
        if(table==="profiles"&&payload.new?.id===authUser?.id){
          loadIdentity().then(routeChanged).catch(error=>{console.error("Reload profile:",error);toast(friendlyError(error),true);});
          return;
        }
        if(document.activeElement?.matches("input,textarea,select")||document.querySelector(".modal-backdrop"))return;
        clearTimeout(realtimeTimer);
        realtimeTimer=setTimeout(()=>routeChanged().catch(error=>{console.error("Refresh after database change:",error);toast(friendlyError(error),true);}),350);
      });
    }
    realtimeChannel.subscribe((status)=>{
      if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")console.error("Supabase Realtime subscription:",status);
    });
  }

  async function renderDashboard(route) {
    const salesAllowed=has("sales.read.own")||has("sales.read.all");
    const [sales, products] = await Promise.all([
      salesAllowed ? getSales(300) : Promise.resolve([]),
      has("products.read") ? getProducts(false) : Promise.resolve([])
    ]);
    const valid = sales.filter((sale) => sale.status === "COMPLETED");
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const daySales = valid.filter((sale) => new Date(sale.created_at) >= today);
    const monthSales = valid.filter((sale) => new Date(sale.created_at) >= startMonth);
    const dayRevenue = daySales.reduce((sum, sale) => sum + Number(sale.total), 0);
    const monthRevenue = monthSales.reduce((sum, sale) => sum + Number(sale.total), 0);
    const grossProfit = monthSales.reduce((sum, sale) => sum + Number(sale.total) - Number(sale.cost_total || 0), 0);
    const [expenses, commissions, orders] = await Promise.all([
      has("finance.read") ? supabase.from("expenses").select("amount,created_at").gte("created_at", startMonth.toISOString()) : Promise.resolve({ data: [] }),
      has("commissions.read.all") ? supabase.from("commissions").select("amount,paid_at").is("reversed_at", null) :
        has("commissions.read.own") ? supabase.from("commissions").select("amount,paid_at").eq("seller_id", authUser.id).is("reversed_at", null) :
          Promise.resolve({ data: [] }),
      has("orders.read") ? supabase.from("orders").select("id,status").eq("status", "NEW") : Promise.resolve({ data: [] })
    ]);
    if (expenses.error) throw expenses.error;
    if (commissions.error) throw commissions.error;
    if (orders.error) throw orders.error;
    const expenseTotal = (expenses.data || []).reduce((sum, item) => sum + Number(item.amount), 0);
    const pendingCommission = (commissions.data || []).filter((item) => !item.paid_at).reduce((sum, item) => sum + Number(item.amount), 0);
    const units = products.reduce((sum, product) => sum + product.variants.reduce((total, variant) => total + Number(variant.quantity), 0), 0);
    const lowStock = products.filter((product) => product.variants.reduce((total, variant) => total + Number(variant.quantity), 0) <= Number(product.minimum_stock)).length;
    const expensesAllowed = has("finance.read");
    const header = pageHead(route === "investor" ? "Visão do investidor" : "Bom dia, " + (profile.name.split(" ")[0] || "gerente"), "Resumo operacional atualizado diretamente do Supabase.");
    const cards = route === "pdv" ? "" : [
      ...(salesAllowed ? [
        stat("Faturamento hoje", money(dayRevenue), `${daySales.length} vendas concluídas`),
        stat("Faturamento do mês", money(monthRevenue), `${monthSales.length} vendas concluídas`)
      ] : [stat("Vendas", "Restrito", "Solicite sales.read.own ou sales.read.all")]),
      ...(expensesAllowed ? [stat("Lucro bruto do mês", salesAllowed ? money(grossProfit) : "—", "Receita menos custo das peças")] : []),
      ...(expensesAllowed ? [stat("Despesas do mês", money(expenseTotal), "Registros financeiros do período")] : []),
      ...(userRole() === "SELLER" ? [stat("Comissão pendente", money(pendingCommission), "Vendas próprias não pagas")] : []),
      ...(has("stock.read") ? [stat("Peças em estoque", units.toLocaleString("pt-BR"), `${lowStock} produtos no mínimo ou abaixo`)] : []),
      ...(has("orders.read") ? [stat("Pedidos novos", (orders.data || []).length.toLocaleString("pt-BR"), "Aguardando atendimento")] : [])
    ].join("");
    const recent = valid.slice(0, 7).map((sale) => `<div class="row"><div><div class="primary-text">${esc(sale.number)}</div><div class="sub-text">${esc(sale.seller_name)} · ${dateTime(sale.created_at)}</div></div><span class="money">${money(sale.total)}</span></div>`).join("");
    const daily = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const next = new Date(date); next.setDate(date.getDate() + 1);
      const amount = valid.filter((sale) => new Date(sale.created_at) >= date && new Date(sale.created_at) < next).reduce((sum, sale) => sum + Number(sale.total), 0);
      return { Dia: date.toLocaleDateString("pt-BR", { weekday: "short" }), Faturamento: amount };
    });
    document.getElementById("page-content").innerHTML = `${header}<div class="grid stats">${cards}</div><div class="grid columns"><article class="panel"><div class="panel-head"><div><h2>Faturamento · últimos 7 dias</h2></div>${salesAllowed?'<button class="button light" id="export-week">Exportar</button>':""}</div><div class="panel-body">${salesAllowed?`<div class="table-wrap"><table><thead><tr><th>Dia</th><th>Faturamento</th></tr></thead><tbody>${daily.map((day) => `<tr><td>${esc(day.Dia)}</td><td>${money(day.Faturamento)}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Sem permissão para consultar vendas.</div>'}</div></article><article class="panel"><div class="panel-head"><h2>Vendas recentes</h2>${salesAllowed?'<button class="button light" data-route="vendas">Ver vendas</button>':""}</div><div class="panel-body">${salesAllowed?(recent || '<div class="empty">Ainda não há vendas registradas.</div>'):'<div class="empty">Sem permissão para consultar vendas.</div>'}</div></article></div>`;
    document.getElementById("export-week")?.addEventListener("click", () => downloadXlsx("faturamento-7-dias", daily, "Faturamento"));
    document.querySelector('[data-route="vendas"]')?.addEventListener("click", () => location.hash = "#vendas");
  }

  function downloadXlsx(filename, rows, sheetName) {
    if (!window.XLSX) throw new Error("A biblioteca de Excel não foi carregada. Verifique a conexão e tente novamente.");
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
    XLSX.writeFile(workbook, `${filename}.xlsx`);
  }

  async function renderProducts() {
    const [products, categories, brands] = await Promise.all([
      getProducts(false, productSearch),
      query(supabase.from("categories").select("id,name").eq("active", true).order("name")),
      query(supabase.from("brands").select("id,name").eq("active", true).order("name"))
    ]);
    cachedProducts = products;
    cachedCategories = categories;
    const canManage = has("products.create") || has("products.edit") || has("products.edit.own") || has("products.delete.own");
    const action = canManage ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${has("products.edit")?'<button class="button light" id="new-category">+ Categoria</button><button class="button light" id="new-brand">+ Marca</button>':""}${has("products.create")?'<button class="button yellow" id="new-product">+ Novo produto</button>':""}</div>` : "";
    document.getElementById("page-content").innerHTML = `${pageHead("Produtos", "Gerente: todos os produtos. Investidor: produtos cadastrados por ele, conforme suas permissões.", action)}<div class="panel"><div class="panel-body" style="padding-top:15px"><div class="toolbar"><label class="search"><input id="product-search" placeholder="Pesquisar código, nome ou marca..." value="${esc(productSearch)}"></label><button class="button light" id="export-products">Exportar Excel</button></div><div class="table-wrap"><table><thead><tr><th>Produto</th><th>Código</th><th>Categoria / marca</th><th>Preço</th>${has("products.cost.read") ? "<th>Custo</th>" : ""}<th>Estoque</th><th>Catálogo</th>${canManage ? "<th>Ações</th>" : ""}</tr></thead><tbody>${products.map((product) => {
      const total = product.variants.reduce((sum, variant) => sum + Number(variant.quantity), 0);
      const owner = product.created_by === authUser.id;
      const canEditThis = userRole() === "MANAGER" || (userRole() === "INVESTOR" && owner && (has("products.edit") || has("products.edit.own")));
      const canDeleteThis = userRole() === "MANAGER" || (userRole() === "INVESTOR" && owner && has("products.delete.own"));
      const ownerLabel = userRole()==="MANAGER" ? `Por ${product.created_by_name||"loja"}` : userRole()==="INVESTOR" ? (owner?"Seu produto":`De ${product.created_by_name||"outro investidor"}`) : "";
      return `<tr><td><div class="primary-text">${esc(product.name)}</div><div class="sub-text">${esc(product.audience)}${ownerLabel?` · ${esc(ownerLabel)}`:""}</div></td><td>${esc(product.code)}</td><td>${esc(product.category_name || "—")} · ${esc(product.brand_name || "—")}</td><td>${money(product.sale_price)}</td>${has("products.cost.read") ? `<td>${money(product.cost_price)}</td>` : ""}<td>${total}</td><td><span class="badge ${product.published ? "" : "warn"}">${product.published ? "Publicado" : "Rascunho"}</span></td>${canManage ? `<td>${canEditThis?`<button class="button light" data-edit-product="${esc(product.id)}">Editar</button>`:"—"}${canDeleteThis?`<button class="button danger" data-disable-product="${esc(product.id)}">Desativar</button>`:""}</td>` : ""}</tr>`;
    }).join("") || `<tr><td colspan="8" class="empty">Nenhum produto encontrado. Cadastre o primeiro produto pelo botão acima.</td></tr>`}</tbody></table></div></div></div>`;
    document.getElementById("product-search").addEventListener("input", (event) => {
      productSearch = event.target.value;
      clearTimeout(window.productSearchTimer);
      window.productSearchTimer = setTimeout(() => renderProducts().catch((error) => toast(friendlyError(error), true)), 250);
    });
    document.getElementById("new-product")?.addEventListener("click", () => showProductForm(null, categories, brands));
    document.getElementById("new-category")?.addEventListener("click", async () => {
      const name = prompt("Nome da nova categoria:");
      if (!name?.trim()) return;
      try { await query(supabase.from("categories").insert({ name: name.trim() })); toast("Categoria criada."); await renderProducts(); }
      catch (error) { toast(friendlyError(error), true); }
    });
    document.getElementById("new-brand")?.addEventListener("click", async () => {
      const name = prompt("Nome da nova marca:");
      if (!name?.trim()) return;
      try { await query(supabase.from("brands").insert({ name: name.trim() })); toast("Marca criada."); await renderProducts(); }
      catch (error) { toast(friendlyError(error), true); }
    });
    document.getElementById("export-products").addEventListener("click", () => downloadXlsx("produtos", products.map((p) => ({
      Código: p.code, Produto: p.name, Categoria: p.category_name || "", Marca: p.brand_name || "",
      Venda: Number(p.sale_price), ...(has("products.cost.read") ? { Custo: Number(p.cost_price) } : {}),
      Estoque: p.variants.reduce((sum, v) => sum + Number(v.quantity), 0), Publicado: p.published ? "Sim" : "Não"
    })), "Produtos"));
    document.querySelectorAll("[data-edit-product]").forEach((button) => button.addEventListener("click", () => {
      const product = products.find((item) => item.id === button.dataset.editProduct);
      showProductForm(product, categories, brands);
    }));
    document.querySelectorAll("[data-disable-product]").forEach((button) => button.addEventListener("click", async () => {
      if (!confirm("Desativar este produto? Ele será removido do catálogo, mas seu histórico será preservado.")) return;
      try {
        await query(supabase.rpc("deactivate_product", { p_product_id: button.dataset.disableProduct }));
        toast("Produto desativado.");
        await renderProducts();
      } catch (error) { toast(friendlyError(error), true); }
    }));
  }

  function showProductForm(product, categories, brands) {
    productModalId = product?.id || null;
    const categoryOptions = categories.map((item) => `<option value="${esc(item.id)}" ${item.id === product?.category_id ? "selected" : ""}>${esc(item.name)}</option>`).join("");
    const brandOptions = brands.map((item) => `<option value="${esc(item.id)}" ${item.id === product?.brand_id ? "selected" : ""}>${esc(item.name)}</option>`).join("");
    const variants = product?.variants?.length ? product.variants : [{ color: "", size: "", quantity: 0 }];
    const canManageCost = has("products.cost.manage") || userRole() === "MANAGER";
    const costField = canManageCost
      ? `<div class="field"><label>Preço de custo (R$)</label><input name="cost_price" type="number" step=".01" min="0" required value="${esc(product?.cost_price ?? "")}"></div>`
      : product
        ? `<div class="field"><label>Custo de aquisição</label><input type="hidden" name="cost_price" value="0"><span class="muted">${has("products.cost.read") ? money(product.cost_price) : "Preservado; sem permissão para visualizar."}</span></div>`
        : `<div class="field"><label>Preço de custo (R$)</label><input type="hidden" name="cost_price" value="0"><span class="error">Peça ao gerente para habilitar a permissão de cadastrar custos do produto.</span></div>`;
    document.body.insertAdjacentHTML("beforeend", `<div class="modal-backdrop" id="product-modal"><form class="modal" id="product-form"><div class="modal-head"><h2>${product ? "Editar produto" : "Cadastrar produto"}</h2><button type="button" class="button light" id="close-product">Fechar</button></div><div class="form-grid"><div class="field"><label>Código numérico</label><input name="code" required pattern="[0-9]+" value="${esc(product?.code || "")}" ${product ? "readonly" : ""}></div><div class="field"><label>Nome</label><input name="name" required value="${esc(product?.name || "")}"></div><div class="field"><label>Categoria</label><select name="category_id"><option value="">Sem categoria</option>${categoryOptions}</select></div><div class="field"><label>Marca</label><select name="brand_id"><option value="">Sem marca</option>${brandOptions}</select></div><div class="field"><label>Público</label><select name="audience"><option ${product?.audience === "Masculino" ? "selected" : ""}>Masculino</option><option ${product?.audience === "Feminino" ? "selected" : ""}>Feminino</option><option ${!product || product?.audience === "Unissex" ? "selected" : ""}>Unissex</option></select></div><div class="field"><label>Fornecedor</label><input name="supplier_id" placeholder="ID do fornecedor (opcional)" value="${esc(product?.supplier_id || "")}"></div><div class="field"><label>Preço de venda (R$)</label><input name="sale_price" type="number" step=".01" min=".01" required value="${esc(product?.sale_price || "")}"></div>${costField}<div class="field"><label>Estoque mínimo</label><input name="minimum_stock" type="number" min="0" step="1" value="${esc(product?.minimum_stock || 0)}"></div><div class="field"><label>Foto do produto</label><input name="image" type="file" accept="image/png,image/jpeg,image/webp"></div><div class="field full"><label>Descrição</label><textarea name="description">${esc(product?.description || "")}</textarea></div><div class="field"><label><input name="published" type="checkbox" ${product?.published ? "checked" : ""}> Publicar no catálogo</label></div><div class="field full"><label>Tamanhos e cores</label><div class="stack" id="variant-fields">${variants.map((variant) => variantEditor(variant, Boolean(product))).join("")}</div><button class="button light" type="button" id="add-variant" style="margin-top:8px">+ Adicionar tamanho/cor</button><small class="muted">O estoque existente não é alterado por esta tela. Use o módulo Estoque para movimentações.</small></div></div><div class="error" id="product-error"></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:15px"><button class="button blue" type="submit" ${!product && !canManageCost ? "disabled" : ""}>SALVAR PRODUTO</button></div></form></div>`);
    const modal = document.getElementById("product-modal");
    document.getElementById("close-product").addEventListener("click", () => modal.remove());
    document.getElementById("add-variant").addEventListener("click", () => {
      document.getElementById("variant-fields").insertAdjacentHTML("beforeend", variantEditor({ color: "", size: "", quantity: 0 }, false));
    });
    document.getElementById("variant-fields").addEventListener("click", (event) => {
      if (event.target.matches("[data-remove-variant]")) event.target.closest(".form-grid").remove();
    });
    document.getElementById("product-form").addEventListener("submit", submitProductForm);
  }

  function variantEditor(variant, existing) {
    return `<div class="form-grid" style="grid-template-columns:1fr 1fr ${existing ? "auto" : "1fr auto"};gap:7px;align-items:end" ${variant.id ? `data-id="${esc(variant.id)}"` : ""}><div class="field"><label>Cor</label><input data-color required value="${esc(variant.color)}"></div><div class="field"><label>Tamanho</label><input data-size required value="${esc(variant.size)}"></div>${existing ? "" : `<div class="field"><label>Estoque inicial</label><input data-quantity type="number" min="0" step="1" value="${esc(variant.quantity || 0)}"></div>`}<button type="button" data-remove-variant class="button danger" ${existing ? "disabled title=\"Variações com histórico não podem ser removidas por esta tela.\"" : ""}>Remover</button></div>`;
  }

  async function submitProductForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const errorNode = document.getElementById("product-error");
    errorNode.textContent = "";
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const formData = new FormData(form);
      let imagePath = cachedProducts.find((item) => item.id === productModalId)?.image_path || "";
      const image = formData.get("image");
      if (image instanceof File && image.size) {
        if (image.size > 5 * 1024 * 1024) throw new Error("A foto deve ter até 5 MB.");
        const fileName = `${crypto.randomUUID()}.${image.name.split(".").pop().toLowerCase()}`;
        const upload = await supabase.storage.from("product-images").upload(fileName, image, { upsert: false, contentType: image.type });
        if (upload.error) throw upload.error;
        imagePath = upload.data.path;
      }
      const variantRows = [...document.querySelectorAll("#variant-fields > .form-grid")];
      const variants = variantRows.map((row) => ({
        ...(row.dataset.id ? { id: row.dataset.id } : {}),
        color: row.querySelector("[data-color]").value.trim(),
        size: row.querySelector("[data-size]").value.trim(),
        quantity: Number(row.querySelector("[data-quantity]")?.value || 0)
      }));
      const input = {
        ...(productModalId ? { id: productModalId } : {}),
        code: String(formData.get("code")).trim(),
        name: String(formData.get("name")).trim(),
        description: String(formData.get("description") || ""),
        audience: String(formData.get("audience")),
        cost_price: Number(formData.get("cost_price")),
        sale_price: Number(formData.get("sale_price")),
        minimum_stock: Number(formData.get("minimum_stock") || 0),
        published: formData.get("published") === "on",
        image_path: imagePath,
        category_id: String(formData.get("category_id") || ""),
        brand_id: String(formData.get("brand_id") || ""),
        supplier_id: String(formData.get("supplier_id") || ""),
        variants
      };
      await query(supabase.rpc("save_product", { p_product: input }));
      document.getElementById("product-modal").remove();
      toast(productModalId ? "Produto atualizado." : "Produto cadastrado.");
      await renderProducts();
    } catch (error) {
      errorNode.textContent = friendlyError(error);
      console.error("Save product:", error);
    } finally { button.disabled = false; }
  }

  async function renderPOS() {
    const products = await getProducts(false);
    const available = products.flatMap((product) => product.variants.map((variant) => ({
      ...variant, product
    })));
    const rows = available.filter((variant) => `${variant.product.name} ${variant.product.code} ${variant.color} ${variant.size}`.toLowerCase().includes(productSearch.toLowerCase()));
    const subtotal = posItems.reduce((sum, item) => sum + item.quantity * Number(item.product.sale_price), 0);
    document.getElementById("page-content").innerHTML = `${pageHead("Ponto de venda", "Venda rápida com validação atômica de estoque e comissão no Supabase.")}<div class="grid columns"><section class="panel"><div class="panel-head"><h2>Adicionar produtos</h2></div><div class="panel-body"><div class="toolbar"><label class="search"><input id="pos-search" placeholder="Buscar por código, nome, cor ou tamanho..." value="${esc(productSearch)}"></label></div><div class="table-wrap"><table><thead><tr><th>Produto</th><th>Variação</th><th>Disponível</th><th>Preço</th><th></th></tr></thead><tbody>${rows.map((variant) => `<tr><td><span class="primary-text">${esc(variant.product.name)}</span><div class="sub-text">Código ${esc(variant.product.code)}</div></td><td>${esc(variant.color)} / ${esc(variant.size)}</td><td>${variant.quantity}</td><td>${money(variant.product.sale_price)}</td><td><button class="button light" data-add-pos="${esc(variant.id)}" ${variant.quantity < 1 ? "disabled" : ""}>Adicionar</button></td></tr>`).join("") || `<tr><td colspan="5" class="empty">Não há produtos disponíveis para esta busca.</td></tr>`}</tbody></table></div></div></section><section class="panel"><div class="panel-head"><h2>Carrinho</h2><button class="button light" id="clear-cart">Limpar</button></div><div class="panel-body">${posItems.map((item,index) => `<div class="row"><div><div class="primary-text">${esc(item.product.name)}</div><div class="sub-text">${esc(item.color)} / ${esc(item.size)} · ${money(item.product.sale_price)}</div><div style="display:flex;gap:5px;margin-top:6px"><button class="button light" data-pos-qty="${index}" data-delta="-1">−</button><b style="padding:6px">${item.quantity}</b><button class="button light" data-pos-qty="${index}" data-delta="1">+</button><button class="button danger" data-pos-remove="${index}">Remover</button></div></div><b>${money(item.quantity * Number(item.product.sale_price))}</b></div>`).join("") || `<div class="empty">Adicione um produto ao carrinho.</div>`}<div class="row"><span>Subtotal</span><b>${money(subtotal)}</b></div>${userRole() === "MANAGER" ? `<div class="field" style="margin-top:10px"><label>Desconto autorizado (R$)</label><input id="sale-discount" type="number" min="0" step=".01" value="0"></div>` : ""}<div class="field" style="margin-top:10px"><label>Forma de pagamento</label><select id="sale-method"><option value="PIX">PIX</option><option value="CASH">Dinheiro</option><option value="CREDIT">Crédito</option><option value="DEBIT">Débito</option></select></div><div class="field" id="installments-wrap" style="display:none;margin-top:8px"><label>Parcelas</label><select id="installments">${Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1}x</option>`).join("")}</select></div><div class="field" style="margin-top:8px"><label>Valor recebido</label><input id="amount-received" type="number" min="0" step=".01" value="${subtotal.toFixed(2)}"></div><div class="row"><span>Troco</span><b id="change-due">${money(0)}</b></div><button class="button yellow" id="complete-sale" style="width:100%;margin-top:12px" ${posItems.length ? "" : "disabled"}>FINALIZAR VENDA · ${money(subtotal)}</button></div></section></div>`;
    document.getElementById("pos-search").addEventListener("input", (event) => {
      productSearch = event.target.value;
      renderPOS().catch((error) => toast(friendlyError(error), true));
      const input = document.getElementById("pos-search");
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    document.querySelectorAll("[data-add-pos]").forEach((button) => button.addEventListener("click", () => {
      const selected = available.find((variant) => variant.id === button.dataset.addPos);
      const existing = posItems.find((item) => item.variant_id === selected.id);
      if (existing) existing.quantity += 1;
      else posItems.push({ variant_id: selected.id, quantity: 1, product: selected.product, color: selected.color, size: selected.size });
      renderPOS().catch((error) => toast(friendlyError(error), true));
    }));
    document.getElementById("clear-cart").addEventListener("click", () => { posItems = []; renderPOS(); });
    document.querySelectorAll("[data-pos-qty]").forEach((button) => button.addEventListener("click", () => {
      const item = posItems[Number(button.dataset.posQty)];
      item.quantity += Number(button.dataset.delta);
      if (item.quantity <= 0) posItems.splice(Number(button.dataset.posQty),1);
      renderPOS().catch((error) => toast(friendlyError(error), true));
    }));
    document.querySelectorAll("[data-pos-remove]").forEach((button) => button.addEventListener("click", () => {
      posItems.splice(Number(button.dataset.posRemove),1); renderPOS().catch((error) => toast(friendlyError(error),true));
    }));
    document.getElementById("sale-method").addEventListener("change", (event) => {
      document.getElementById("installments-wrap").style.display = event.target.value === "CREDIT" ? "block" : "none";
    });
    const discount = document.getElementById("sale-discount");
    const amountInput = document.getElementById("amount-received");
    const updateChange = () => {
      const total = Math.max(0, subtotal - Number(discount?.value || 0));
      document.getElementById("change-due").textContent = money(Math.max(0, Number(amountInput.value || 0) - total));
    };
    amountInput.addEventListener("input", updateChange);
    discount?.addEventListener("input", updateChange);
    document.getElementById("complete-sale").addEventListener("click", async () => {
      const total = subtotal - Number(discount?.value || 0);
      const received = Number(amountInput.value);
      if (received < total) return toast("Pagamento insuficiente para concluir a venda.", true);
      try {
        await query(supabase.rpc("finalize_sale", {
          p_items: posItems.map(({variant_id,quantity}) => ({ variant_id,quantity })),
          p_payments: [{ method: document.getElementById("sale-method").value, amount: total, installments: Number(document.getElementById("installments").value || 1) }],
          p_discount: Number(discount?.value || 0)
        }));
        posItems = [];
        productSearch = "";
        toast("Venda concluída. Estoque e comissão atualizados.");
        await renderPOS();
      } catch (error) { toast(friendlyError(error), true); console.error("Finalize sale:", error); }
    });
  }

  async function renderStock() {
    const [products, movements] = await Promise.all([
      getProducts(false),
      query(supabase.from("stock_movements").select("id,type,quantity,reason,created_at,products(name,code),product_variants(color,size),profiles(name)").order("created_at",{ascending:false}).limit(150))
    ]);
    const variants = products.flatMap((product) => product.variants.map((variant) => ({...variant, product})));
    const units = variants.reduce((sum, variant) => sum + Number(variant.quantity),0);
    const costValue = has("products.cost.read") ? variants.reduce((sum,variant)=>sum+Number(variant.quantity)*Number(variant.product.cost_price||0),0) : null;
    document.getElementById("page-content").innerHTML = `${pageHead("Estoque", "Saldos por produto, cor e tamanho, com histórico auditável.")}<div class="grid stats">${stat("Peças em estoque",units.toLocaleString("pt-BR"),`${products.length} produtos ativos`)}${stat("Estoque baixo",products.filter((p)=>p.variants.reduce((s,v)=>s+Number(v.quantity),0)<=Number(p.minimum_stock)).length,"Produtos no mínimo ou abaixo")}${stat("Esgotados",products.filter((p)=>p.variants.every((v)=>Number(v.quantity)===0)).length,"Sem unidades disponíveis")}${costValue!==null?stat("Valor pelo custo",money(costValue),"Somente perfis autorizados"): ""}</div><div class="grid columns"><section class="panel"><div class="panel-head"><h2>Saldo por variação</h2><button class="button light" id="export-stock">Exportar Excel</button></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Produto</th><th>Código</th><th>Cor</th><th>Tamanho</th><th>Quantidade</th></tr></thead><tbody>${variants.map((v)=>`<tr><td>${esc(v.product.name)}</td><td>${esc(v.product.code)}</td><td>${esc(v.color)}</td><td>${esc(v.size)}</td><td>${Number(v.quantity)<=Number(v.product.minimum_stock)?`<span class="badge warn">${v.quantity}</span>`:v.quantity}</td></tr>`).join("")||`<tr><td colspan="5" class="empty">Nenhum produto cadastrado.</td></tr>`}</tbody></table></div></div></section><section class="panel"><div class="panel-head"><h2>Movimentação de estoque</h2></div><div class="panel-body"><form id="stock-form" class="stack"><div class="field"><label>Variação do produto</label><select name="variant_id" required>${variants.map((v)=>`<option value="${esc(v.id)}">${esc(v.product.name)} · ${esc(v.color)} / ${esc(v.size)} (${v.quantity})</option>`).join("")}</select></div><div class="field"><label>Tipo</label><select name="type"><option value="ENTRY">Entrada</option><option value="EXCHANGE">Troca</option><option value="RETURN">Devolução</option><option value="LOSS">Perda</option><option value="DAMAGE">Avaria</option><option value="ADJUSTMENT">Ajuste de inventário</option></select></div><div class="field"><label>Quantidade</label><input name="quantity" type="number" min="1" required></div><div class="field"><label>Justificativa</label><input name="reason" minlength="2" required></div>${has("stock.adjust")?'<button class="button blue">REGISTRAR MOVIMENTAÇÃO</button>':'<div class="notice">Seu perfil pode consultar o estoque, mas não possui autorização para alterar quantidades.</div>'}</form></div></section></div><section class="panel" style="margin-top:14px"><div class="panel-head"><h2>Histórico de movimentações</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Data</th><th>Produto</th><th>Variação</th><th>Operação</th><th>Quantidade</th><th>Responsável</th><th>Justificativa</th></tr></thead><tbody>${movements.map((m)=>`<tr><td>${dateTime(m.created_at)}</td><td>${esc(m.products?.name||"")}</td><td>${esc(m.product_variants?.color||"")} / ${esc(m.product_variants?.size||"")}</td><td>${esc(m.type)}</td><td>${m.quantity>0?"+":""}${m.quantity}</td><td>${esc(m.profiles?.name||"")}</td><td>${esc(m.reason||"—")}</td></tr>`).join("")||`<tr><td colspan="7" class="empty">Nenhuma movimentação registrada.</td></tr>`}</tbody></table></div></div></section>`;
    document.getElementById("export-stock").addEventListener("click",()=>downloadXlsx("estoque",variants.map((v)=>({Código:v.product.code,Produto:v.product.name,Cor:v.color,Tamanho:v.size,Quantidade:v.quantity})), "Estoque"));
    document.getElementById("stock-form").addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      try{await query(supabase.rpc("record_stock_movement",{p_variant_id:fd.get("variant_id"),p_type:fd.get("type"),p_quantity:Number(fd.get("quantity")),p_reason:fd.get("reason")}));toast("Movimentação registrada.");await renderStock();}
      catch(error){toast(friendlyError(error),true);}
    });
  }

  async function renderSales() {
    const sales = await getSales(300);
    const isManager = has("sales.read.all");
    const rows = sales.map((sale) => `<tr><td><span class="primary-text">${esc(sale.number)}</span><div class="sub-text">${dateTime(sale.created_at)}</div></td><td>${esc(sale.seller_name)}</td><td>${sale.items.reduce((s,item)=>s+Number(item.quantity),0)} peças</td><td>${money(sale.total)}</td><td>${money(sale.commission_total)}</td><td><span class="badge ${sale.status==="CANCELLED"?"red":""}">${sale.status==="COMPLETED"?"Concluída":"Cancelada"}</span></td><td>${isManager&&sale.status==="COMPLETED"?`<button class="button danger" data-cancel-sale="${esc(sale.id)}">Cancelar</button>`:"—"}</td></tr>`).join("");
    document.getElementById("page-content").innerHTML = `${pageHead("Vendas", isManager ? "Vendas da loja, pagamentos e histórico de cancelamentos." : "Somente suas vendas concluídas e canceladas.")}<div class="panel"><div class="panel-head"><h2>Histórico de vendas</h2><button id="export-sales" class="button light">Exportar Excel</button></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Venda</th><th>Vendedor</th><th>Itens</th><th>Total</th><th>Comissão</th><th>Status</th><th>Ação</th></tr></thead><tbody>${rows||`<tr><td colspan="7" class="empty">Nenhuma venda registrada.</td></tr>`}</tbody></table></div></div></div>`;
    document.getElementById("export-sales").addEventListener("click",()=>downloadXlsx("vendas",sales.map((s)=>({Venda:s.number,Data:dateTime(s.created_at),Vendedor:s.seller_name,Status:s.status,Total:Number(s.total),Comissão:Number(s.commission_total),...(has("finance.read")?{Custo:Number(s.cost_total)}:{})})),"Vendas"));
    document.querySelectorAll("[data-cancel-sale]").forEach((button)=>button.addEventListener("click",async()=>{
      const reason=prompt("Informe o motivo do cancelamento:");
      if(!reason||reason.trim().length<3)return toast("Informe um motivo com pelo menos 3 caracteres.",true);
      try{await query(supabase.rpc("cancel_sale",{p_sale_id:button.dataset.cancelSale,p_reason:reason.trim()}));toast("Venda cancelada e estoque estornado.");await renderSales();}
      catch(error){toast(friendlyError(error),true);}
    }));
  }

  async function renderCommissions() {
    const isManager = has("commissions.read.all");
    const salesAllowed=has("sales.read.own")||has("sales.read.all");
    const [commissions,sales,profiles]=await Promise.all([
      query(supabase.from("commissions").select("id,sale_id,seller_id,amount,paid_at,reversed_at,created_at").order("created_at",{ascending:false}).limit(500)),
      salesAllowed?getSales(500):Promise.resolve([]),
      isManager ? query(supabase.from("profiles").select("id,name").eq("active",true)) : Promise.resolve([])
    ]);
    const visible = isManager ? commissions : commissions.filter(c=>c.seller_id===authUser.id);
    const saleById=new Map(sales.map(s=>[s.id,s]));
    const profileById=new Map(profiles.map(p=>[p.id,p]));
    const rows=visible.filter(c=>!c.reversed_at);
    const pending=rows.filter(c=>!c.paid_at).reduce((s,c)=>s+Number(c.amount),0);
    const paid=rows.filter(c=>c.paid_at).reduce((s,c)=>s+Number(c.amount),0);
    document.getElementById("page-content").innerHTML=`${pageHead(isManager?"Comissões da equipe":"Minhas comissões",isManager?"Comissões pendentes e pagamentos de cada vendedor.":"Valores calculados e congelados no momento de cada venda.")}<div class="grid stats">${stat("Pendente",money(pending),"Aguardando pagamento")}${stat("Pago",money(paid),"Pagamentos registrados")}${stat("Acumulada",money(pending+paid),"Comissões não estornadas")}</div><div class="panel"><div class="panel-head"><h2>Detalhamento</h2>${isManager?'<button class="button yellow" id="pay-selected">Marcar selecionadas como pagas</button>':""}</div><div class="panel-body"><div class="table-wrap"><table><thead><tr>${isManager?"<th></th><th>Vendedor</th>":""}<th>Venda</th><th>Data</th><th>Comissão</th><th>Status</th></tr></thead><tbody>${rows.map(c=>`<tr>${isManager?`<td>${!c.paid_at&&Number(c.amount)>=0?`<input type="checkbox" data-commission-id="${esc(c.id)}">`:""}</td><td>${esc(profileById.get(c.seller_id)?.name||"")}</td>`:""}<td>${esc(saleById.get(c.sale_id)?.number||c.sale_id.slice(0,8))}</td><td>${dateTime(c.created_at)}</td><td>${money(c.amount)}</td><td><span class="badge ${c.paid_at?"":"warn"}">${c.paid_at?"Paga":Number(c.amount)<0?"Ajuste pendente":"Pendente"}</span></td></tr>`).join("")||`<tr><td colspan="${isManager?6:4}" class="empty">Nenhuma comissão registrada.</td></tr>`}</tbody></table></div></div></div>`;
    document.getElementById("pay-selected")?.addEventListener("click",async()=>{
      const ids=[...document.querySelectorAll("[data-commission-id]:checked")].map(node=>node.dataset.commissionId);
      if(!ids.length)return toast("Selecione ao menos uma comissão pendente.",true);
      try{await query(supabase.rpc("pay_commissions",{p_commission_ids:ids}));toast("Pagamentos de comissão registrados.");await renderCommissions();}
      catch(error){toast(friendlyError(error),true);}
    });
  }

  async function renderMyPayments() {
    const {data:employee,error:employeeError}=await supabase.from("employees").select("id").eq("profile_id",authUser.id).maybeSingle();
    if(employeeError)throw employeeError;
    const payments=employee?await query(supabase.from("employee_payments").select("*").eq("employee_id",employee.id).order("created_at",{ascending:false})): [];
    document.getElementById("page-content").innerHTML=`${pageHead("Meus pagamentos","Consulte os pagamentos registrados pelo gerente.")}<div class="panel"><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Período</th><th>Salário / base</th><th>Comissão</th><th>Bonificação</th><th>Descontos</th><th>Total</th><th>Data de registro</th></tr></thead><tbody>${payments.map(p=>`<tr><td>${dateOnly(p.period_start)} – ${dateOnly(p.period_end)}</td><td>${money(p.base_amount)}</td><td>${money(p.commission)}</td><td>${money(p.bonus)}</td><td>${money(Number(p.advance)+Number(p.deductions))}</td><td><b>${money(p.total)}</b></td><td>${dateTime(p.created_at)}</td></tr>`).join("")||`<tr><td colspan="7" class="empty">Nenhum pagamento encontrado.</td></tr>`}</tbody></table></div></div></div>`;
  }

  async function inviteUser(formData) {
    const role=String(formData.get("role")||"SELLER");
    const email=String(formData.get("email")).trim().toLowerCase();
    const {data,error}=await supabase.functions.invoke("invite-user",{body:{
      name:String(formData.get("name")),email,role,
      permissions:role==="INVESTOR"?Object.fromEntries([...document.querySelectorAll("[data-permission]")].map((node)=>[node.dataset.permission,node.checked])):{}
    }});
    if(error)throw error;
    if(data?.error)throw new Error(data.error);
    if(role==="INVESTOR"){
      const {data:invitedProfile,error:profileError}=await supabase.from("profiles").select("id").eq("email",email).maybeSingle();
      if(profileError)throw profileError;
      if(invitedProfile)await query(supabase.from("investors").update({profile_id:invitedProfile.id}).eq("email",email));
    }
    return data;
  }

  async function renderEmployees() {
    const employees=await query(supabase.from("employees").select("id,job_title,hire_date,compensation_type,agreed_amount,pay_frequency,active,profiles(id,name,email,phone,role)").order("hire_date",{ascending:false}));
    document.getElementById("page-content").innerHTML=`${pageHead("Equipe","Convide vendedores e registre os pagamentos dos funcionários.")}<div class="grid columns"><section class="panel"><div class="panel-head"><h2>Convidar funcionário</h2></div><div class="panel-body"><form id="invite-seller" class="stack"><div class="field"><label>Nome</label><input name="name" required minlength="2"></div><div class="field"><label>E-mail</label><input name="email" type="email" required></div><div class="field"><label>Cargo</label><input name="job_title" value="Vendedor" required></div><div class="field"><label>Remuneração</label><select name="compensation_type"><option value="COMMISSION">Comissão</option><option value="FIXED">Salário fixo</option><option value="FIXED_COMMISSION">Fixo + comissão</option><option value="DAILY">Diária</option></select></div><div class="field"><label>Valor acordado (R$)</label><input name="agreed_amount" type="number" min="0" step=".01" value="0"></div><button class="button blue">ENVIAR CONVITE</button><small class="muted">O convite de acesso é enviado pelo Supabase Auth. Configure SMTP para uso em produção.</small></form><hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><h2 style="font:700 13px Manrope;color:var(--navy)">Registrar pagamento</h2><form id="employee-payment" class="stack" style="margin-top:12px"><div class="field"><label>Funcionário</label><select name="employee_id" required>${employees.map(e=>`<option value="${esc(e.id)}">${esc(e.profiles?.name||"")}</option>`).join("")}</select></div><div class="form-grid"><div class="field"><label>Início do período</label><input name="period_start" type="date" required></div><div class="field"><label>Fim do período</label><input name="period_end" type="date" required></div></div><div class="form-grid"><div class="field"><label>Base / salário</label><input name="base_amount" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Comissão</label><input name="commission" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Bônus</label><input name="bonus" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Adiantamentos</label><input name="advance" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Descontos</label><input name="deductions" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Forma</label><select name="method"><option>PIX</option><option>Dinheiro</option><option>Transferência</option></select></div></div><button class="button yellow">REGISTRAR PAGAMENTO</button></form></div></section><section class="panel"><div class="panel-head"><h2>Funcionários cadastrados</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Cargo</th><th>Remuneração</th><th>Status</th></tr></thead><tbody>${employees.map(e=>`<tr><td>${esc(e.profiles?.name||"")}</td><td>${esc(e.profiles?.email||"")}</td><td>${esc(e.job_title)}</td><td>${esc(e.compensation_type)} · ${money(e.agreed_amount)}</td><td><span class="badge">${e.active?"Ativo":"Inativo"}</span></td></tr>`).join("")||`<tr><td colspan="5" class="empty">Nenhum funcionário cadastrado.</td></tr>`}</tbody></table></div></div></section></div>`;
    document.getElementById("invite-seller").addEventListener("submit",async(event)=>{
      event.preventDefault();const form=event.currentTarget;const fd=new FormData(form);const button=form.querySelector("button");button.disabled=true;
      try{await inviteUser(fd);const {data:profileData,error}=await supabase.from("profiles").select("id").eq("email",String(fd.get("email")).toLowerCase()).maybeSingle();if(error)throw error;if(profileData)await query(supabase.from("employees").insert({profile_id:profileData.id,job_title:fd.get("job_title"),compensation_type:fd.get("compensation_type"),agreed_amount:Number(fd.get("agreed_amount"))}));toast("Convite enviado pelo Supabase Auth.");await renderEmployees();}
      catch(error){toast(friendlyError(error),true);}
      finally{button.disabled=false;}
    });
    document.getElementById("employee-payment").addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      try{const base=Number(fd.get("base_amount")),commission=Number(fd.get("commission")),bonus=Number(fd.get("bonus")),advance=Number(fd.get("advance")),deductions=Number(fd.get("deductions"));const total=base+commission+bonus-advance-deductions;if(total<0)throw new Error("O valor total não pode ser negativo.");await query(supabase.from("employee_payments").insert({employee_id:fd.get("employee_id"),period_start:fd.get("period_start"),period_end:fd.get("period_end"),base_amount:base,commission,bonus,advance,deductions,total,method:fd.get("method")}));toast("Pagamento registrado.");await renderEmployees();}
      catch(error){toast(friendlyError(error),true);}
    });
  }

  async function renderFinance() {
    const isManager=userRole()==="MANAGER";
    const salesAllowed=has("sales.read.own")||has("sales.read.all");
    const [expenses,sales,registers,settings]=await Promise.all([
      query(supabase.from("expenses").select("*").order("created_at",{ascending:false}).limit(200)),
      salesAllowed?getSales(400):Promise.resolve([]),
      query(supabase.from("cash_registers").select("*").order("opened_at",{ascending:false}).limit(20)),
      isManager?query(supabase.from("system_settings").select("value").eq("key","commission_rules").single()):Promise.resolve(null)
    ]);
    const completed=sales.filter(s=>s.status==="COMPLETED");
    const revenue=completed.reduce((sum,s)=>sum+Number(s.total),0);
    const cogs=completed.reduce((sum,s)=>sum+Number(s.cost_total||0),0);
    const expenseSum=expenses.reduce((sum,e)=>sum+Number(e.amount),0);
    const open=registers.find(r=>r.status==="OPEN");
    document.getElementById("page-content").innerHTML=`${pageHead("Financeiro","Faturamento, custo das peças, comissões e despesas separados.")}${salesAllowed?"":'<div class="notice" style="margin-bottom:14px">Os indicadores de vendas não são exibidos porque seu perfil não tem permissão para consultar vendas.</div>'}<div class="grid stats">${stat("Faturamento registrado",salesAllowed?money(revenue):"—","Vendas concluídas consultadas")}${stat("Custo das mercadorias",salesAllowed?money(cogs):"—","Custos congelados nas vendas")}${stat("Despesas lançadas",money(expenseSum),"Despesas registradas")}${stat("Resultado bruto",salesAllowed?money(revenue-cogs-expenseSum):"—","Antes de outras despesas e impostos")}</div><div class="grid columns">${isManager?`<section class="panel"><div class="panel-head"><h2>Gestão financeira</h2></div><div class="panel-body"><form id="expense-form" class="form-grid"><div class="field full"><label>Descrição</label><input name="description" required></div><div class="field"><label>Categoria</label><input name="category" required placeholder="Aluguel, energia..."></div><div class="field"><label>Valor (R$)</label><input name="amount" type="number" min=".01" step=".01" required></div><div class="field"><label>Vencimento</label><input name="due_date" type="date"></div><div class="field"><label>Pagamento</label><input name="paid_at" type="date"></div><div class="field full"><button class="button blue">REGISTRAR DESPESA</button></div></form><hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><h2 style="font:700 13px Manrope;color:var(--navy)">Caixa</h2>${open?`<div class="notice" style="margin:10px 0">Caixa aberto desde ${dateTime(open.opened_at)} · Abertura ${money(open.opening_amount)}</div><form id="close-register" class="toolbar"><input name="closing_amount" type="number" min="0" step=".01" placeholder="Valor contado no fechamento" required><button class="button yellow">FECHAR CAIXA</button></form>`:`<form id="open-register" class="toolbar"><input name="opening_amount" type="number" min="0" step=".01" placeholder="Valor inicial do caixa" required><button class="button yellow">ABRIR CAIXA</button></form>`}<hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><h2 style="font:700 13px Manrope;color:var(--navy)">Regras de comissão</h2><form id="commission-rules" class="form-grid" style="margin-top:10px"><div class="field"><label>Limite de lucro por peça</label><input name="threshold" type="number" min="0" step=".01" value="${esc(settings.value.threshold)}"></div><div class="field"><label>Comissão acima do limite</label><input name="above" type="number" min="0" step=".01" value="${esc(settings.value.above)}"></div><div class="field"><label>Comissão no limite ou abaixo</label><input name="atOrBelow" type="number" min="0" step=".01" value="${esc(settings.value.atOrBelow)}"></div><div class="field"><button class="button light">SALVAR REGRAS</button></div></form></div></section>`:""}<section class="panel"><div class="panel-head"><h2>Despesas recentes</h2><button class="button light" id="export-expenses">Exportar Excel</button></div><div class="panel-body">${expenses.map(e=>`<div class="row"><div><div class="primary-text">${esc(e.description)}</div><div class="sub-text">${esc(e.category)} · ${dateTime(e.created_at)}</div></div><div style="text-align:right"><b>${money(e.amount)}</b><div class="sub-text">${e.paid_at?"Pago":"Em aberto"}</div></div></div>`).join("")||`<div class="empty">Nenhuma despesa registrada.</div>`}</div></section></div>`;
    document.getElementById("expense-form")?.addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      try{await query(supabase.from("expenses").insert({description:fd.get("description"),category:fd.get("category"),amount:Number(fd.get("amount")),due_date:fd.get("due_date")||null,paid_at:fd.get("paid_at")?new Date(`${fd.get("paid_at")}T12:00:00`).toISOString():null,created_by:authUser.id}));toast("Despesa registrada.");await renderFinance();}
      catch(error){toast(friendlyError(error),true);}
    });
    document.getElementById("export-expenses").addEventListener("click",()=>downloadXlsx("despesas",expenses.map(e=>({Descrição:e.description,Categoria:e.category,Valor:Number(e.amount),Vencimento:e.due_date||"",Pago:e.paid_at?"Sim":"Não"})),"Despesas"));
    document.getElementById("open-register")?.addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      try{await query(supabase.from("cash_registers").insert({opened_by:authUser.id,opening_amount:Number(fd.get("opening_amount"))}));toast("Caixa aberto.");await renderFinance();}
      catch(error){toast(friendlyError(error),true);}
    });
    document.getElementById("close-register")?.addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      try{await query(supabase.from("cash_registers").update({status:"CLOSED",closed_at:new Date().toISOString(),closing_amount:Number(fd.get("closing_amount"))}).eq("id",open.id));toast("Caixa fechado.");await renderFinance();}
      catch(error){toast(friendlyError(error),true);}
    });
    document.getElementById("commission-rules")?.addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      const value={threshold:Number(fd.get("threshold")),above:Number(fd.get("above")),atOrBelow:Number(fd.get("atOrBelow"))};
      try{await query(supabase.from("system_settings").update({value,updated_by:authUser.id}).eq("key","commission_rules"));toast("Novas regras valem para as próximas vendas.");}
      catch(error){toast(friendlyError(error),true);}
    });
  }

  async function renderInvestors() {
    const investors=await query(supabase.from("investors").select("*,profiles(name,email)").order("name"));
    const manager=userRole()==="MANAGER";
    const total=investors.reduce((sum,i)=>sum+Number(i.share_percent),0);
    const investorIds=investors.map(i=>i.id);
    const [contributions,distributions]=investorIds.length?await Promise.all([
      query(supabase.from("investor_contributions").select("id,investor_id,amount,note,created_at").in("investor_id",investorIds).order("created_at",{ascending:false})),
      query(supabase.from("investor_distributions").select("id,investor_id,amount,period_start,period_end,created_at").in("investor_id",investorIds).order("created_at",{ascending:false}))
    ]):[[],[]];
    let netProfit=null;
    if(has("finance.read")&&(has("sales.read.all")||has("sales.read.own"))){
      const [sales,expenses]=await Promise.all([
        getSales(1000),
        query(supabase.from("expenses").select("amount"))
      ]);
      netProfit=sales.filter(s=>s.status==="COMPLETED").reduce((sum,s)=>sum+Number(s.total)-Number(s.cost_total||0)-Number(s.commission_total||0),0)
        -expenses.reduce((sum,e)=>sum+Number(e.amount),0);
    }
    const myInvestor=investors.find(i=>i.profile_id===authUser.id);
    const myDistributions=distributions.filter(d=>d.investor_id===myInvestor?.id);
    const myReceived=myDistributions.reduce((sum,d)=>sum+Number(d.amount),0);
    const myEntitlement=myInvestor&&netProfit!==null?netProfit*Number(myInvestor.share_percent)/100:null;
    const stats=manager
      ? `${stat("Investidores ativos",investors.filter(i=>i.active).length,"Participações cadastradas")}${stat("Percentual configurado",`${total.toFixed(2)}%`,Math.abs(total-100)<.01?"Participação totalizada":"Ajuste para totalizar 100%")}${stat("Lucro líquido apurado",netProfit===null?"—":money(netProfit),"Vendas − custo − comissão − despesas")}${stat("Lucro ainda não distribuído",netProfit===null?"—":money(Math.max(0,netProfit-distributions.reduce((sum,d)=>sum+Number(d.amount),0))),"Distribuições registradas")}`
      : `${stat("Sua participação",`${Number(myInvestor?.share_percent||0).toFixed(2)}%`,myInvestor?.name||"Vínculo de investidor pendente")}${stat("Lucro atribuído",myEntitlement===null?"—":money(myEntitlement),"Cálculo sobre lucro líquido consultável")}${stat("Distribuído",money(myReceived),"Distribuições confirmadas")}${stat("Saldo estimado",myEntitlement===null?"—":money(Math.max(0,myEntitlement-myReceived)),netProfit===null?"Solicite acesso ao financeiro e às vendas":"Valor estimado ainda não distribuído")}`;
    document.getElementById("page-content").innerHTML=`${pageHead("Investidores","Participação societária, aportes e distribuições registradas.")}<div class="grid stats">${stats}</div><div class="grid columns"><section class="panel"><div class="panel-head"><h2>Participações</h2>${manager?'<button class="button light" id="edit-shares">Ajustar percentuais</button>':""}</div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Investidor</th><th>Participação</th><th>Capital investido</th><th>Status</th></tr></thead><tbody>${investors.map(i=>`<tr><td>${esc(i.name)}${i.profile_id===authUser.id?'<div class="sub-text">Sua conta</div>':""}</td><td>${Number(i.share_percent).toFixed(2)}%</td><td>${money(i.capital_invested)}</td><td><span class="badge">${i.active?"Ativo":"Inativo"}</span></td></tr>`).join("")||`<tr><td colspan="4" class="empty">Investidores ainda não cadastrados.</td></tr>`}</tbody></table></div>${manager?`<form id="investor-form" class="form-grid" style="margin-top:15px"><div class="field"><label>Nome</label><input name="name" required></div><div class="field"><label>E-mail da conta (opcional)</label><input name="email" type="email"></div><div class="field"><label>Participação inicial (%)</label><input name="share_percent" type="number" min="0" max="100" step=".01" required></div><div class="field"><label>Capital investido (R$)</label><input name="capital_invested" type="number" min="0" step=".01" value="0"></div><div class="field full"><button class="button blue">CADASTRAR INVESTIDOR</button></div></form>`:""}</div></section><section class="panel"><div class="panel-head"><h2>${manager?"Registrar aporte ou distribuição":"Seu histórico de aportes e distribuições"}</h2></div><div class="panel-body">${manager?`<form id="distribution-form" class="stack"><div class="field"><label>Investidor</label><select name="investor_id" required>${investors.filter(i=>i.active).map(i=>`<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("")}</select></div><div class="field"><label>Tipo</label><select name="type"><option value="DISTRIBUTION">Distribuição de lucro</option><option value="CONTRIBUTION">Aporte</option></select></div><div class="field"><label>Valor (R$)</label><input name="amount" type="number" min=".01" step=".01" required></div><div class="form-grid"><div class="field"><label>Período início (distribuição)</label><input name="period_start" type="date"></div><div class="field"><label>Período fim (distribuição)</label><input name="period_end" type="date"></div></div><div class="field"><label>Observação</label><input name="note"></div><button class="button yellow">REGISTRAR MOVIMENTAÇÃO</button></form>`:`<div class="notice">O gerente confirma aportes e distribuições. Os valores exibidos são calculados a partir dos registros financeiros autorizados.</div>`}<div class="table-wrap" style="margin-top:15px"><table><thead><tr><th>Data</th><th>Investidor</th><th>Movimentação</th><th>Valor</th><th>Período</th></tr></thead><tbody>${[...contributions.map(c=>({...c,kind:"Aporte"})),...distributions.map(d=>({...d,kind:"Distribuição"}))].filter(item=>manager||item.investor_id===myInvestor?.id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).map(item=>`<tr><td>${dateTime(item.created_at)}</td><td>${esc(investors.find(i=>i.id===item.investor_id)?.name||"")}</td><td>${item.kind}</td><td>${money(item.amount)}</td><td>${item.period_start?`${dateOnly(item.period_start)} – ${dateOnly(item.period_end)}`:esc(item.note||"—")}</td></tr>`).join("")||`<tr><td colspan="5" class="empty">Sem movimentações registradas.</td></tr>`}</tbody></table></div></div></section></div>`;
    document.getElementById("investor-form")?.addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      try{
        const email=String(fd.get("email")||"").trim().toLowerCase();
        const {data:existingProfile,error:profileError}=email?await supabase.from("profiles").select("id").eq("email",email).maybeSingle():{data:null,error:null};
        if(profileError)throw profileError;
        await query(supabase.from("investors").insert({name:fd.get("name"),email:email||null,profile_id:existingProfile?.id||null,share_percent:Number(fd.get("share_percent")),capital_invested:Number(fd.get("capital_invested"))}));
        toast(existingProfile?"Investidor cadastrado e vinculado à conta.":"Investidor cadastrado. Envie o convite com o mesmo e-mail na área Usuários.");
        await renderInvestors();
      }
      catch(error){toast(friendlyError(error),true);}
    });
    document.getElementById("distribution-form")?.addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);const amount=Number(fd.get("amount"));const selected=investors.find(i=>i.id===fd.get("investor_id"));
      try{await query(supabase.rpc("record_investor_movement",{p_investor_id:selected.id,p_type:fd.get("type"),p_amount:amount,p_period_start:fd.get("period_start")||null,p_period_end:fd.get("period_end")||null,p_note:fd.get("note")||null}));
        toast("Movimentação registrada.");await renderInvestors();}
      catch(error){toast(friendlyError(error),true);}
    });
    document.getElementById("edit-shares")?.addEventListener("click",()=>{
      const fields=investors.filter(i=>i.active).map(i=>`<div class="field"><label>${esc(i.name)} (%)</label><input data-share="${esc(i.id)}" type="number" min="0" max="100" step=".01" value="${Number(i.share_percent).toFixed(2)}" required></div>`).join("");
      document.body.insertAdjacentHTML("beforeend",`<div class="modal-backdrop" id="shares-modal"><form class="modal" id="shares-form"><div class="modal-head"><h2>Distribuição societária</h2><button class="button light" type="button" id="close-shares">Fechar</button></div><p class="muted">A soma das participações ativas deve ser exatamente 100%.</p><div class="stack">${fields}</div><div class="error" id="shares-error"></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="button blue">SALVAR PARTICIPAÇÕES</button></div></form></div>`);
      const modal=document.getElementById("shares-modal");
      document.getElementById("close-shares").addEventListener("click",()=>modal.remove());
      document.getElementById("shares-form").addEventListener("submit",async(event)=>{
        event.preventDefault();
        const shares=[...document.querySelectorAll("[data-share]")].map(input=>({id:input.dataset.share,share_percent:Number(input.value)}));
        if(Math.round(shares.reduce((sum,item)=>sum+item.share_percent,0)*100)/100!==100){document.getElementById("shares-error").textContent="A soma precisa totalizar 100%.";return;}
        try{await query(supabase.rpc("set_investor_shares",{p_shares:shares}));modal.remove();toast("Participações atualizadas.");await renderInvestors();}
        catch(error){document.getElementById("shares-error").textContent=friendlyError(error);}
      });
    });
  }

  async function renderOrders() {
    const orders=await query(supabase.from("orders").select("*,order_items(*)").order("created_at",{ascending:false}).limit(200));
    document.getElementById("page-content").innerHTML=`${pageHead("Pedidos e encomendas","Pedidos gerados pelo catálogo público, com indicação de pré-encomenda.")}<div class="panel"><div class="panel-head"><h2>Pedidos recebidos</h2><button class="button light" id="export-orders">Exportar Excel</button></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Itens</th><th>Total</th><th>Status</th><th>Atualizar</th></tr></thead><tbody>${orders.map(o=>`<tr><td><b>${esc(o.number)}</b><div class="sub-text">${dateTime(o.created_at)}</div></td><td>${esc(o.customer_name||"Cliente") }<div class="sub-text">${esc(o.customer_phone||"")}</div></td><td>${o.order_items.length} itens${o.order_items.some(i=>i.preorder)?' · <span class="badge warn">Encomenda</span>':""}</td><td>${money(o.total)}</td><td><span class="badge">${esc(o.status)}</span></td><td><select data-order-status="${esc(o.id)}"><option value="NEW" ${o.status==="NEW"?"selected":""}>Novo</option><option value="CONTACTED" ${o.status==="CONTACTED"?"selected":""}>Contatado</option><option value="COMPLETED" ${o.status==="COMPLETED"?"selected":""}>Concluído</option><option value="CANCELLED" ${o.status==="CANCELLED"?"selected":""}>Cancelado</option></select></td></tr>`).join("")||`<tr><td colspan="6" class="empty">Ainda não há pedidos.</td></tr>`}</tbody></table></div></div></div>`;
    document.getElementById("export-orders").addEventListener("click",()=>downloadXlsx("encomendas",orders.map(o=>({Pedido:o.number,Cliente:o.customer_name||"",Telefone:o.customer_phone||"",Data:dateTime(o.created_at),Status:o.status,Total:Number(o.total),Encomenda:o.order_items.some(i=>i.preorder)?"Sim":"Não"})),"Pedidos"));
    document.querySelectorAll("[data-order-status]").forEach(select=>select.addEventListener("change",async()=>{
      try{await query(supabase.from("orders").update({status:select.value}).eq("id",select.dataset.orderStatus));toast("Status do pedido atualizado.");}
      catch(error){toast(friendlyError(error),true);await renderOrders();}
    }));
  }

  async function renderReports() {
    const [sales,products,expenses]=await Promise.all([getSales(500),getProducts(false),has("finance.read")?query(supabase.from("expenses").select("*").order("created_at",{ascending:false})):Promise.resolve([])]);
    document.getElementById("page-content").innerHTML=`${pageHead("Relatórios","Exporte planilhas Excel com os dados liberados para o seu perfil.")}<div class="grid stats">${stat("Vendas disponíveis",sales.length,"Escopo definido por permissão")}${stat("Produtos disponíveis",products.length,"Produtos ativos")}${has("finance.read")?stat("Despesas",expenses.length,"Registros financeiros"): ""}</div><div class="grid columns">${reportCard("Vendas","Detalhes de venda, vendedor, valores e situação.","export-report-sales")}${reportCard("Estoque","Saldos atuais por produto, cor e tamanho.","export-report-stock")}${has("finance.read")?reportCard("Despesas","Despesas financeiras registradas.","export-report-expenses"):""}</div>`;
    document.getElementById("export-report-sales").addEventListener("click",()=>downloadXlsx("relatorio-vendas",sales.map(s=>({Venda:s.number,Data:dateTime(s.created_at),Vendedor:s.seller_name,Status:s.status,Total:Number(s.total),Comissão:Number(s.commission_total),...(has("finance.read")?{Custo:Number(s.cost_total)}:{})})),"Vendas"));
    document.getElementById("export-report-stock").addEventListener("click",()=>downloadXlsx("relatorio-estoque",products.flatMap(p=>p.variants.map(v=>({Código:p.code,Produto:p.name,Cor:v.color,Tamanho:v.size,Quantidade:v.quantity}))),"Estoque"));
    document.getElementById("export-report-expenses")?.addEventListener("click",()=>downloadXlsx("relatorio-despesas",expenses.map(e=>({Descrição:e.description,Categoria:e.category,Valor:Number(e.amount),Data:dateTime(e.created_at)})),"Despesas"));
  }
  function reportCard(title,description,id){return `<article class="panel"><div class="panel-head"><h2>${esc(title)}</h2></div><div class="panel-body"><p class="muted">${esc(description)}</p><button class="button blue" id="${id}">BAIXAR EXCEL</button></div></article>`;}

  async function renderUsers() {
    const users=await query(supabase.from("profiles").select("id,name,email,role,permissions,active,created_at").order("created_at",{ascending:false}).limit(300));
    const permissionFields=Object.entries(permissionNames).map(([key,label])=>`<label class="field" style="display:flex;align-items:center;gap:8px"><input type="checkbox" data-permission="${esc(key)}"> <span>${esc(label)}</span></label>`).join("");
    document.getElementById("page-content").innerHTML=`${pageHead("Usuários e permissões","Os papéis e as permissões são aplicados também pelas políticas RLS.")}<div class="grid columns"><section class="panel"><div class="panel-head"><h2>Convidar usuário</h2></div><div class="panel-body"><form id="invite-user-form" class="stack"><div class="field"><label>Nome</label><input name="name" required minlength="2"></div><div class="field"><label>E-mail</label><input name="email" type="email" required></div><div class="field"><label>Perfil</label><select name="role"><option value="SELLER">Vendedor</option><option value="INVESTOR">Investidor</option>${userRole()==="MANAGER"?'<option value="MANAGER">Gerente</option>':""}</select></div><div id="permissions-panel" class="notice"><b>Permissões individuais do investidor</b><div class="form-grid" style="margin-top:10px">${permissionFields}</div></div><button class="button blue">ENVIAR CONVITE</button><small class="muted">O Supabase Auth enviará um convite para criar senha.</small></form></div></section><section class="panel"><div class="panel-head"><h2>Contas cadastradas</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Usuário</th><th>Perfil</th><th>Permissões</th><th>Status</th></tr></thead><tbody>${users.map(u=>`<tr><td>${esc(u.name)}<div class="sub-text">${esc(u.email)}</div></td><td><select data-user-role="${esc(u.id)}" ${u.id===authUser.id?"disabled":""}><option value="MANAGER" ${u.role==="MANAGER"?"selected":""}>Gerente</option><option value="INVESTOR" ${u.role==="INVESTOR"?"selected":""}>Investidor</option><option value="SELLER" ${u.role==="SELLER"?"selected":""}>Vendedor</option><option value="CUSTOMER" ${u.role==="CUSTOMER"?"selected":""}>Cliente</option></select></td><td>${u.role==="INVESTOR"?`<button class="button light" data-edit-permissions="${esc(u.id)}">${Object.keys(u.permissions||{}).filter(k=>u.permissions[k]).length} permissões · Editar</button>`:`${Object.keys(u.permissions||{}).filter(k=>u.permissions[k]).length} permissões`}</td><td><button class="button ${u.active?"light":"yellow"}" data-user-active="${esc(u.id)}" data-active="${u.active}">${u.active?"Ativo":"Desativado"}</button></td></tr>`).join("")||`<tr><td colspan="4" class="empty">Nenhum usuário.</td></tr>`}</tbody></table></div></div></section></div>`;
    const roleSelect=document.querySelector('[name="role"]');const permissionPanel=document.getElementById("permissions-panel");
    const updatePermissions=()=>permissionPanel.style.display=roleSelect.value==="INVESTOR"?"block":"none";
    roleSelect.addEventListener("change",updatePermissions);updatePermissions();
    document.getElementById("invite-user-form").addEventListener("submit",async(event)=>{
      event.preventDefault();const form=event.currentTarget;const button=form.querySelector("button");button.disabled=true;
      try{await inviteUser(new FormData(form));toast("Convite enviado.");await renderUsers();}
      catch(error){toast(friendlyError(error),true);}
      finally{button.disabled=false;}
    });
    document.querySelectorAll("[data-user-role]").forEach(select=>select.addEventListener("change",async()=>{
      if(select.dataset.userRole===authUser.id)return;
      try{await query(supabase.from("profiles").update({role:select.value,permissions:select.value==="INVESTOR"?{}:{}}).eq("id",select.dataset.userRole));toast("Perfil atualizado.");}
      catch(error){toast(friendlyError(error),true);await renderUsers();}
    }));
    document.querySelectorAll("[data-user-active]").forEach(button=>button.addEventListener("click",async()=>{
      if(button.dataset.userActive===authUser.id)return toast("Não é possível desativar sua própria conta.",true);
      try{await query(supabase.from("profiles").update({active:button.dataset.active!=="true"}).eq("id",button.dataset.userActive));toast("Acesso atualizado.");await renderUsers();}
      catch(error){toast(friendlyError(error),true);}
    }));
  }

  async function renderActivity() {
    const logs=await query(supabase.from("activity_logs").select("id,user_id,action,entity,entity_id,before_data,after_data,created_at,profiles(name,email)").order("created_at",{ascending:false}).limit(300));
    document.getElementById("page-content").innerHTML=`${pageHead("Histórico de atividades","Operações críticas registradas no banco de dados.")}<div class="panel"><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Data e hora</th><th>Responsável</th><th>Operação</th><th>Registro</th><th>Detalhes</th></tr></thead><tbody>${logs.map(l=>`<tr><td>${dateTime(l.created_at)}</td><td>${esc(l.profiles?.name||"Sistema")}</td><td>${esc(l.action)}</td><td>${esc(l.entity)} · ${esc(l.entity_id||"")}</td><td><button class="button light" data-log="${l.id}">Ver</button></td></tr>`).join("")||`<tr><td colspan="5" class="empty">Nenhum evento registrado.</td></tr>`}</tbody></table></div></div></div>`;
    document.querySelectorAll("[data-log]").forEach(button=>button.addEventListener("click",()=>{
      const entry=logs.find(item=>String(item.id)===button.dataset.log);
      document.body.insertAdjacentHTML("beforeend",`<div class="modal-backdrop" id="log-modal"><div class="modal"><div class="modal-head"><h2>Detalhes da operação</h2><button class="button light" onclick="document.getElementById('log-modal').remove()">Fechar</button></div><pre style="white-space:pre-wrap;overflow:auto;font-size:10px">${esc(JSON.stringify({before:entry.before_data,after:entry.after_data},null,2))}</pre></div></div>`);
    }));
  }

  async function renderCustomerOrders() {
    const [orders,favorites,products]=await Promise.all([
      query(supabase.from("orders").select("*,order_items(*)").eq("customer_id",authUser.id).order("created_at",{ascending:false}).limit(100)),
      query(supabase.from("customer_favorites").select("product_id").eq("customer_id",authUser.id)),
      getProducts(true)
    ]);
    const favoriteProducts=products.filter(product=>favorites.some(item=>item.product_id===product.id));
    app.innerHTML=`<header class="store-head"><a class="brand" href="#loja"><span class="brand-mark">LJ</span><span><b style="font:800 14px Manrope;color:var(--navy)">LOJÃO DO JEANS</b><small style="display:block;color:var(--muted);font-size:9px;letter-spacing:1.5px">MINHA CONTA</small></span></a><button class="button light" id="customer-logout">Sair</button></header><main class="store-content"><div class="page-head"><div><div class="eyebrow">CLIENTE</div><h1>Olá, ${esc(profile.name||profile.email)}</h1><p>Acompanhe seus pedidos e produtos favoritos.</p></div><a class="button yellow" href="#loja">VOLTAR À LOJA</a></div><section class="panel"><div class="panel-head"><h2>Meus pedidos</h2></div><div class="panel-body">${orders.map(order=>`<div class="row"><div><div class="primary-text">${esc(order.number)} · ${dateOnly(order.created_at)}</div><div class="sub-text">${order.order_items.map(item=>`${esc(item.product_name)} ${esc(item.color)}/${esc(item.size)} × ${item.quantity}${item.preorder?" (encomenda)":""}`).join(" · ")}</div></div><div style="text-align:right"><b>${money(order.total)}</b><div class="sub-text">${esc(order.status)}</div></div></div>`).join("")||`<div class="empty">Seus pedidos confirmados pelo catálogo aparecerão aqui.</div>`}</div></section><section class="panel" style="margin-top:14px"><div class="panel-head"><h2>Meus favoritos</h2></div><div class="panel-body"><div class="product-grid">${favoriteProducts.map(product=>storeProductCard(product)).join("")||`<div class="empty">Você ainda não salvou produtos favoritos.</div>`}</div></div></section></main>`;
    document.getElementById("customer-logout").addEventListener("click",async()=>{
      const {error}=await supabase.auth.signOut();
      if(error)return toast(friendlyError(error),true);
      authUser=null;profile=null;location.hash="#loja";
    });
    bindStoreButtons(favoriteProducts);
  }

  async function renderStore() {
    const [products,categoriesResult]=await Promise.all([getProducts(true),supabase.from("categories").select("id,name").eq("active",true).order("name")]);
    if(categoriesResult.error)throw categoriesResult.error;
    const categories=categoriesResult.data;
    favoriteIds = userRole()==="CUSTOMER" && authUser
      ? new Set((await query(supabase.from("customer_favorites").select("product_id").eq("customer_id",authUser.id))).map(item=>item.product_id))
      : new Set();
    const catalog=products.filter(p=>p.published);
    const accountLabel=authUser?(userRole()==="CUSTOMER"?"Minha conta":"Painel"):"Entrar";
    app.innerHTML=`<header class="store-head"><a class="brand" href="#loja"><span class="brand-mark">LJ</span><span><b style="font:800 14px Manrope;color:var(--navy)">LOJÃO DO JEANS</b><small style="display:block;color:var(--muted);font-size:9px;letter-spacing:1.5px">CATÁLOGO ONLINE</small></span></a><div style="display:flex;gap:8px">${authUser&&userRole()==="CUSTOMER"?'<button class="button light" id="customer-orders">Meus pedidos</button>':""}<button class="button light" id="store-login">${accountLabel}</button><button class="button yellow" id="store-cart">Minha sacola <span id="public-cart-count">0</span></button></div></header><section class="store-hero"><div class="eyebrow" style="color:var(--yellow)">MODA · JEANS · ESTILO</div><h1>Seu estilo.<br>Seu próximo jeans.</h1><p>Explore o catálogo e converse com nossa equipe para confirmar tamanhos, cores e disponibilidade.</p><a class="button yellow" href="#catalog-items">VER CATÁLOGO</a></section><main class="store-content"><div class="catalog-top"><div><h2 style="margin:0;color:var(--navy);font:800 22px Manrope">Produtos publicados</h2><p class="muted" style="font-size:11px">Disponibilidade exibida conforme o estoque atual.</p></div><label class="search" style="max-width:290px"><input id="catalog-search" placeholder="Pesquisar produtos..."></label></div><div class="toolbar" id="catalog-categories"><button class="button light" data-catalog-category="">Todos</button>${categories.map(c=>`<button class="button light" data-catalog-category="${esc(c.id)}">${esc(c.name)}</button>`).join("")}</div><div class="product-grid" id="catalog-items">${catalog.map(p=>storeProductCard(p)).join("")||`<div class="empty">A loja ainda não publicou produtos.</div>`}</div></main><footer style="padding:24px;text-align:center;background:var(--navy);color:#dce5f0;font-size:10px">Lojão do Jeans · Atendimento pelo WhatsApp · <a href="https://wa.me/5583996190030" target="_blank" rel="noopener noreferrer">Fale com a loja</a></footer>`;
    let activeCategory="";
    const filter=()=>{
      const q=document.getElementById("catalog-search").value.toLocaleLowerCase("pt-BR");
      const list=catalog.filter(p=>(!activeCategory||p.category_id===activeCategory)&&`${p.name} ${p.code} ${p.brand_name||""}`.toLocaleLowerCase("pt-BR").includes(q));
      document.getElementById("catalog-items").innerHTML=list.map(storeProductCard).join("")||`<div class="empty">Nenhum produto encontrado.</div>`;
      bindStoreButtons(list);
    };
    document.getElementById("catalog-search").addEventListener("input",filter);
    document.getElementById("catalog-categories").addEventListener("click",(event)=>{
      const button=event.target.closest("[data-catalog-category]");if(!button)return;activeCategory=button.dataset.catalogCategory;filter();
    });
    const countNode=document.getElementById("public-cart-count");
    countNode.textContent=publicCart.reduce((sum,item)=>sum+item.quantity,0);
    document.getElementById("customer-orders")?.addEventListener("click",()=>location.hash="#minha-conta");
    document.getElementById("store-login").addEventListener("click",()=>location.hash=authUser?(userRole()==="CUSTOMER"?"#minha-conta":roleHome()):"#login");
    document.getElementById("store-cart").addEventListener("click",()=>openPublicCart(catalog));
    bindStoreButtons(catalog);
  }

  function storeProductCard(product) {
    const variants=product.variants||[];
    const sizes=[...new Set(variants.map(v=>v.size))];
    const available=variants.reduce((sum,v)=>sum+Number(v.quantity),0);
    return `<article class="product-card"><img src="${esc(publicImage(product.image_path))}" alt="${esc(product.name)}" loading="lazy"><div class="product-card-body"><div class="sub-text">${esc(product.brand_name||product.category_name||"Lojão do Jeans")}</div><h3>${esc(product.name)}</h3><div class="product-price">${money(product.sale_price)}</div><div class="sub-text">${available>0?`${available} peça(s) em estoque`:"Sem estoque · consulte encomenda"}</div><div class="product-controls"><select aria-label="Tamanho" data-store-size="${esc(product.id)}">${sizes.map(s=>`<option>${esc(s)}</option>`).join("")||"<option>Consulte</option>"}</select><select aria-label="Cor" data-store-color="${esc(product.id)}">${[...new Set(variants.map(v=>v.color))].map(c=>`<option>${esc(c)}</option>`).join("")||"<option>Consulte</option>"}</select></div><div style="display:flex;gap:6px;margin-top:8px"><button class="button blue" style="flex:1" data-store-add="${esc(product.id)}">Adicionar / encomendar</button>${userRole()==="CUSTOMER"&&authUser?`<button class="button light" data-favorite="${esc(product.id)}" aria-label="${favoriteIds.has(product.id)?"Remover dos favoritos":"Adicionar aos favoritos"}">${favoriteIds.has(product.id)?"♥":"♡"}</button>`:""}</div></div></article>`;
  }

  function bindStoreButtons(products=cachedProducts) {
    const productList=products;
    document.querySelectorAll("[data-store-add]").forEach(button=>button.addEventListener("click",()=>{
      const product=productList.find(p=>p.id===button.dataset.storeAdd);if(!product)return;
      const card=button.closest(".product-card");
      const size=card.querySelector("[data-store-size]").value;
      const color=card.querySelector("[data-store-color]").value;
      const variant=product.variants.find(v=>v.size===size&&v.color===color);
      if(!variant)return toast("Selecione uma variação disponível.",true);
      const cart=readPublicCart();const existing=cart.find(i=>i.variant_id===variant.id);
      if(existing)existing.quantity++;else cart.push({variant_id:variant.id,product_id:product.id,code:product.code,name:product.name,size,color,price:Number(product.sale_price),quantity:1,preorder:Number(variant.quantity)===0});
      publicCart=cart;
      document.getElementById("public-cart-count").textContent=cart.reduce((s,i)=>s+i.quantity,0);
      toast("Produto adicionado à sacola.");
    }));
    document.querySelectorAll("[data-favorite]").forEach(button=>button.addEventListener("click",async()=>{
      const productId=button.dataset.favorite;
      try{
        if(favoriteIds.has(productId)){await query(supabase.from("customer_favorites").delete().eq("customer_id",authUser.id).eq("product_id",productId));favoriteIds.delete(productId);}
        else{await query(supabase.from("customer_favorites").insert({customer_id:authUser.id,product_id:productId}));favoriteIds.add(productId);}
        button.textContent=favoriteIds.has(productId)?"♥":"♡";
        button.setAttribute("aria-label",favoriteIds.has(productId)?"Remover dos favoritos":"Adicionar aos favoritos");
      }catch(error){toast(friendlyError(error),true);}
    }));
  }

  function readPublicCart() {
    return publicCart;
  }

  function openPublicCart(products) {
    const cart=readPublicCart();
    document.body.insertAdjacentHTML("beforeend",`<div class="modal-backdrop" id="public-cart-modal"><form id="public-order-form" class="modal"><div class="modal-head"><h2>Sua sacola</h2><button type="button" class="button light" id="close-public-cart">Fechar</button></div><div class="stack">${cart.map((item,index)=>`<div class="row"><div><b>${esc(item.name)}</b><div class="sub-text">${esc(item.color)} / ${esc(item.size)} · ${item.preorder?"Encomenda":"Em estoque"}</div><div class="sub-text">${money(item.price)} · Quantidade <input data-public-qty="${index}" type="number" min="1" max="99" value="${item.quantity}" style="width:58px"></div></div><button type="button" class="button danger" data-public-remove="${index}">Remover</button></div>`).join("")||`<div class="empty">Sacola vazia.</div>`}</div><div class="form-grid" style="margin-top:14px"><div class="field"><label>Seu nome</label><input name="customer_name" required minlength="2"></div><div class="field"><label>WhatsApp / telefone</label><input name="customer_phone" required minlength="8"></div></div><div class="row"><span>Total</span><b>${money(cart.reduce((s,i)=>s+i.price*i.quantity,0))}</b></div><div class="notice">O pedido será salvo no sistema antes de abrir o WhatsApp. Você precisará confirmar o envio da mensagem.</div><button class="button blue" style="width:100%;margin-top:12px" ${cart.length?"":"disabled"}>GERAR PEDIDO E ABRIR WHATSAPP</button></form></div>`);
    document.getElementById("close-public-cart").addEventListener("click",()=>document.getElementById("public-cart-modal").remove());
    document.querySelectorAll("[data-public-remove]").forEach(button=>button.addEventListener("click",()=>{const items=readPublicCart();items.splice(Number(button.dataset.publicRemove),1);publicCart=items;document.getElementById("public-cart-modal").remove();openPublicCart(products);}));
    document.getElementById("public-order-form").addEventListener("submit",async(event)=>{
      event.preventDefault();
      const currentCart=readPublicCart();if(!currentCart.length)return toast("Adicione produtos à sacola.",true);
      document.querySelectorAll("[data-public-qty]").forEach(input=>{currentCart[Number(input.dataset.publicQty)].quantity=Number(input.value);});
      publicCart=currentCart;
      const fd=new FormData(event.currentTarget);const button=event.currentTarget.querySelector('[type="submit"]');button.disabled=true;
      try{
        const result=await query(supabase.rpc("create_public_order",{p_customer_name:fd.get("customer_name"),p_customer_phone:fd.get("customer_phone"),p_items:currentCart.map(i=>({variant_id:i.variant_id,quantity:i.quantity}))}));
        const total=Number(result.total);
        const lines=result.items.map(i=>`• ${i.product_name} (${i.product_code}) · ${i.color}/${i.size} · ${i.quantity} un. · ${money(i.unit_price*i.quantity)}${i.preorder?" · ENCOMENDA":""}`);
        const text=["Olá! Quero consultar este pedido do Lojão do Jeans:",`Pedido: ${result.number}`,`Cliente: ${fd.get("customer_name")}`,`Telefone: ${fd.get("customer_phone")}`,"",...lines,"",`Total: ${money(total)}`].join("\n");
        publicCart=[];
        const count=document.getElementById("public-cart-count");if(count)count.textContent="0";
        window.open(`https://wa.me/5583996190030?text=${encodeURIComponent(text)}`,"_blank","noopener,noreferrer");
        document.getElementById("public-cart-modal").remove();
        toast(`Pedido ${result.number} registrado. Envie a mensagem no WhatsApp para concluir.`);
      }catch(error){toast(friendlyError(error),true);console.error("Create public order:",error);}
      finally{button.disabled=false;}
    });
  }

  async function routeChanged() {
    const route=(location.hash.replace(/^#/,"").split("?")[0]||"").toLowerCase();
    currentRoute=route;
    await renderRoute(route||"login");
  }

  async function initialize() {
    if (!config.supabaseUrl || !config.supabaseAnonKey || !window.supabase?.createClient) {
      configScreen();
      return;
    }
    supabase=window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
    });
    const {data:{session},error}=await supabase.auth.getSession();
    if(error)throw error;
    authUser=session?.user||null;
    if(authUser) {
      try { await loadIdentity(); }
      catch(error) { console.error("Load profile:",error); await supabase.auth.signOut(); authUser=null;profile=null;toast("Perfil não configurado. Fale com o gerente.",true); }
    }
    await startRealtime();
    supabase.auth.onAuthStateChange((event,sessionValue)=>{
      window.setTimeout(async()=>{
        authUser=sessionValue?.user||null;
        try { if(authUser) await loadIdentity(); else profile=null; await startRealtime(); await routeChanged(); }
        catch(error){console.error("Auth state:",error);toast(friendlyError(error),true);}
      },0);
    });
    window.addEventListener("hashchange",()=>routeChanged().catch(error=>{console.error(error);toast(friendlyError(error),true);}));
    if (!location.hash) location.hash=authUser?roleHome():"#loja";
    else await routeChanged();
  }

  initialize().catch((error)=>{
    console.error("Application startup:",error);
    app.innerHTML=`<main class="login-box-wrap"><div class="notice error">O sistema não conseguiu iniciar: ${esc(friendlyError(error))}</div></main>`;
  });
})();

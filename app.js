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
  const supabaseJs = window.supabase;
  let supabase;
  let authUser = null;
  let profile = null;
  let investorAccount = null;
  let employeeAccount = null;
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
  const userRole = () => String(profile?.role || "CUSTOMER").toUpperCase();
  const isManager = () => userRole() === "MANAGER";
  const isInvestorAccount = () => Boolean(investorAccount?.id);
  const hasInvestorAccess = () => isInvestorAccount() || userRole() === "INVESTOR" || profile?.permissions?.["investors.read"] === true;
  const has = (permission) => {
    if (!profile?.active) return false;
    if (isManager()) return true;
    // Investor access is additive: a seller keeps their original role and seller permissions.
    if (hasInvestorAccess() && [
      "dashboard.read", "products.read", "sales.read.all", "commissions.read.all",
      "finance.read", "investors.read", "reports.read", "stock.read"
    ].includes(permission)) return true;
    if (isInvestorAccount() && ["products.create", "products.edit.own", "products.cost.read", "products.cost.manage"].includes(permission)) return true;
    if (userRole() === "SELLER") return ["sales.create", "sales.read.own", "products.read", "commissions.read.own", "payments.read.own"].includes(permission) || profile.permissions?.[permission] === true;
    return profile.permissions?.[permission] === true;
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
      "discount requires manager": "Desconto somente com autorização do gerente.",
      "cash register must be open before accepting cash": "Abra o caixa antes de receber pagamentos em dinheiro."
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
    if (hasInvestorAccess()) return "#investor";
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
    if (userRole() === "SELLER" && ["admin", "equipe", "usuarios", "atividade"].includes(route)) return false;
    if (userRole() === "SELLER" && route === "financeiro" && !hasInvestorAccess()) return false;
    if (isInvestorAccount() && ["equipe", "atividade", "usuarios"].includes(route)) return false;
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
    app.innerHTML = `<a class="skip-link" href="#page-content">Pular para o conteúdo</a><div class="app-shell"><aside class="sidebar" id="sidebar" aria-label="Menu principal"><a class="brand" href="${roleHome()}"><span class="brand-mark">LJ</span><span><b>LOJÃO DO JEANS</b><small>GESTÃO COMERCIAL</small></span></a>${navigation()}<div class="side-bottom"><button class="nav-link" data-route="loja">${icons.store}<span>Catálogo público</span></button><button class="nav-link" id="logout">${icons.logout}<span>Sair do sistema</span></button></div></aside><main class="main"><header class="topbar"><div class="top-left"><button class="button light hamburger" id="menu-button" aria-label="Abrir menu">☰</button><span class="topbar-title">${esc(title)}</span></div><div class="top-right"><span class="role-pill">${roleNames[userRole()]}</span><div class="user-chip"><span class="avatar">${esc(initials)}</span><span>${esc(profile?.name || profile?.email)}</span></div></div></header><section class="content" id="page-content"><div class="empty">Carregando dados...</div></section></main></div>`;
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
        try{await query(supabase.from("profiles").update({permissions}).eq("id",user.id));modal.remove();toast("Permissões atualizadas no Supabase.");await renderUnavailable("Usuários e permissões");}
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

  async function renderUnavailable(title) {
    const node = document.getElementById("page-content");
    if (node) node.innerHTML = `${pageHead(title, "Esta tela não possui implementação no pacote recebido.")}<div class="notice">O arquivo ZIP original não contém o módulo desta tela. As demais áreas disponíveis continuam acessíveis.</div>`;
  }

  async function renderRoute(route) {
    if (!supabase) return configScreen();
    if (route === "loja") return renderUnavailable("Catálogo público");
    if (!authUser) return loginScreen();
    if (!profile?.active) {
      await supabase.auth.signOut();
      toast("Seu acesso está desativado. Fale com o gerente.", true);
      return loginScreen();
    }
    if (userRole() === "CUSTOMER" && !has("investors.read")) {
      if (route === "minha-conta") return renderUnavailable("Minha conta");
      return renderUnavailable("Catálogo público");
    }
    if (route === "login") route = roleHome().slice(1);
    if (route === "admin" && userRole() !== "MANAGER") route = roleHome().slice(1);
    if (route === "investor" && userRole() !== "MANAGER" && !has("investors.read")) route = roleHome().slice(1);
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
      else if (route === "pedidos") await renderUnavailable("Pedidos e encomendas");
      else if (route === "relatorios") await renderReports();
      else if (route === "usuarios") await renderUnavailable("Usuários e permissões");
      else if (route === "atividade") await renderUnavailable("Histórico de atividades");
    } catch (error) {
      document.getElementById("page-content").innerHTML = `<div class="notice error">Não foi possível carregar esta página: ${esc(friendlyError(error))}</div>`;
      console.error("Page load:", error);
    }
  }

  async function loadIdentity() {
    const { data: { user } } = await supabase.auth.getUser();
    authUser = user;
    if (!user) { profile = null; investorAccount = null; employeeAccount = null; return; }
    profile = await query(supabase.from("profiles").select("id,name,email,role,permissions,active,phone").eq("id", user.id).single());
    const canCheckInvestorLink = userRole() === "MANAGER" || userRole() === "INVESTOR" || profile.permissions?.["investors.read"] === true;
    const [investorResult, employeeResult] = await Promise.all([
      canCheckInvestorLink
        ? supabase.from("investors").select("id,profile_id,name,email,active").eq("profile_id", user.id).eq("active", true).maybeSingle()
        : Promise.resolve({data:null,error:null}),
      supabase.from("employees").select("id,profile_id,job_title,hire_date,compensation_type,agreed_amount,pay_frequency,active").eq("profile_id", user.id).eq("active", true).maybeSingle()
    ]);
    if (investorResult.error) { console.warn("Não foi possível carregar vínculo de investidor:", investorResult.error); investorAccount = null; }
    else investorAccount = investorResult.data || null;
    if (employeeResult.error) { console.warn("Não foi possível carregar cadastro de remuneração:", employeeResult.error); employeeAccount = null; }
    else employeeAccount = employeeResult.data || null;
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
    const scopedSales = has("sales.read.all") ? sales : sales.filter(sale => sale.seller_id === authUser.id);
    const valid = scopedSales.filter((sale) => sale.status === "COMPLETED");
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
    const commissionRows = commissions.data || [];
    const pendingCommission = commissionRows.filter((item) => !item.paid_at).reduce((sum, item) => sum + Number(item.amount), 0);
    const todayCommission = commissionRows.filter(item => new Date(item.created_at) >= today && !item.reversed_at).reduce((sum,item) => sum + Number(item.amount),0);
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
      ...(employeeAccount || userRole() === "SELLER" ? [stat("Comissão pendente", money(pendingCommission), "Vendas próprias ainda não pagas"), stat("Comissão de hoje", money(todayCommission), "Gerada nas vendas de hoje")] : []),
      ...(employeeAccount ? [stat("Valor contratado", money(employeeAccount.agreed_amount), `${({DAILY:"Diária",WEEKLY:"Semanal",FORTNIGHTLY:"Quinzenal",MONTHLY:"Mensal"}[employeeAccount.pay_frequency] || "Periodicidade não definida")} · ${({COMMISSION:"Comissão",FIXED:"Fixo",FIXED_COMMISSION:"Fixo + comissão",DAILY:"Diária"}[employeeAccount.compensation_type] || "Remuneração")}`)] : []),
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
    document.getElementById("page-content").innerHTML = `${header}<div class="grid stats">${cards}</div><div class="grid columns"><article class="panel"><div class="panel-head"><div><h2>Faturamento · últimos 7 dias</h2></div>${salesAllowed?'<button class="button light" id="export-week">Exportar</button>':""}</div><div class="panel-body">${salesAllowed?`<div class="table-wrap"><table><thead><tr><th>Dia</th><th>Faturamento</th></tr></thead><tbody>${daily.map((day) => `<tr><td>${esc(day.Dia)}</td><td>${money(day.Faturacao)}</td></tr>`).join("")}</tbody></table></div>`:'<div class="empty">Sem permissão para consultar vendas.</div>'}</div></article><article class="panel"><div class="panel-head"><h2>Vendas recentes</h2>${salesAllowed?'<button class="button light" data-route="vendas">Ver vendas</button>':""}</div><div class="panel-body">${salesAllowed?(recent || '<div class="empty">Ainda não há vendas registradas.</div>'):'<div class="empty">Sem permissão para consultar vendas.</div>'}</div></article></div>`;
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
    const canAssignInvestor = isManager() || isInvestorAccount();
    const [products, categories, brands, investors] = await Promise.all([
      getProducts(false, productSearch),
      query(supabase.from("categories").select("id,name").eq("active", true).order("name")),
      query(supabase.from("brands").select("id,name").eq("active", true).order("name")),
      canAssignInvestor
        ? (isManager()
          ? query(supabase.from("investors").select("id,name,email,profile_id,active").eq("active", true).order("name"))
          : Promise.resolve(investorAccount ? [investorAccount] : []))
        : Promise.resolve([])
    ]);
    cachedProducts = products;
    cachedCategories = categories;
    const canManage = has("products.create") || has("products.edit") || has("products.edit.own") || has("products.delete.own");
    const action = canManage ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${has("products.edit")?'<button class="button light" id="new-category">+ Categoria</button>':""}${has("products.create")?'<button class="button yellow" id="new-product">+ Novo produto</button>':""}</div>` : "";
    document.getElementById("page-content").innerHTML = `${pageHead("Produtos", "Gerente: todos os produtos. Investidor: produtos cadastrados por ele, conforme suas permissões.", action)}<div class="panel"><div class="panel-body" style="padding-top:15px"><div class="toolbar"><label class="search"><input id="product-search" placeholder="Pesquisar código, nome ou marca..." value="${esc(productSearch)}"></label><button class="button light" id="export-products">Exportar Excel</button></div><div class="table-wrap"><table><thead><tr><th>Produto</th><th>Código</th><th>Categoria / marca</th><th>Preço</th>${has("products.cost.read") ? "<th>Custo</th>" : ""}<th>Estoque</th><th>Catálogo</th>${canManage ? "<th>Ações</th>" : ""}</tr></thead><tbody>${products.map((product) => {
      const total = product.variants.reduce((sum, variant) => sum + Number(variant.quantity), 0);
      const owner = Boolean(investorAccount && product.investor_id === investorAccount.id);
      const canEditThis = isManager() || (owner && has("products.edit.own"));
      const canDeleteThis = isManager() || (owner && has("products.delete.own"));
      const ownerLabel = isManager() ? `Investidor: ${product.investor_name||"não vinculado"}` : isInvestorAccount() ? (owner?"Seu produto":"Produto de outro investidor") : "";
      return `<tr><td><div class="primary-text">${esc(product.name)}</div><div class="sub-text">${esc(product.audience)}${ownerLabel?` · ${esc(ownerLabel)}`:""}</div></td><td>${esc(product.code)}</td><td>${esc(product.category_name || "—")} · ${esc(product.brand_name || "—")}</td><td>${money(product.sale_price)}</td>${has("products.cost.read") ? `<td>${money(product.cost_price)}</td>` : ""}<td>${total}</td><td><span class="badge ${product.published ? "" : "warn"}">${product.published ? "Publicado" : "Rascunho"}</span></td>${canManage ? `<td>${canEditThis?`<button class="button light" data-edit-product="${esc(product.id)}">Editar</button>`:"—"}${canDeleteThis?`<button class="button danger" data-disable-product="${esc(product.id)}">Desativar</button>`:""}</td>` : ""}</tr>`;
    }).join("") || `<tr><td colspan="8" class="empty">Nenhum produto encontrado. Cadastre o primeiro produto pelo botão acima.</td></tr>`}</tbody></table></div></div></div>`;
    document.getElementById("product-search").addEventListener("input", (event) => {
      productSearch = event.target.value;
      clearTimeout(window.productSearchTimer);
      window.productSearchTimer = setTimeout(() => renderProducts().catch((error) => toast(friendlyError(error), true)), 250);
    });
    document.getElementById("new-product")?.addEventListener("click", () => showProductForm(null, categories, brands, investors, canAssignInvestor));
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
      showProductForm(product, categories, brands, investors, canAssignInvestor);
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

  function showProductForm(product, categories, brands, investors = [], canAssignInvestor = userRole() === "MANAGER") {
    productModalId = product?.id || null;
    const categoryOptions = categories.map((item) => `<option value="${esc(item.id)}" ${item.id === product?.category_id ? "selected" : ""}>${esc(item.name)}</option>`).join("");
    const investorOptions = investors.map((item) => `<option value="${esc(item.id)}" ${item.id === product?.investor_id ? "selected" : ""}>${esc(item.name)}${item.email ? ` · ${esc(item.email)}` : ""}</option>`).join("");
    const investorField = canAssignInvestor ? (isManager()
      ? `<div class="field"><label for="product-investor">Investidor responsável</label><select id="product-investor" name="investor_id" ${!product && investors.length ? "required" : ""}><option value="">${investors.length ? "Selecione o investidor" : "Sem investidores cadastrados"}</option>${investorOptions}</select>${investors.length ? '<small class="muted">Selecione o dono deste produto. As vendas serão atribuídas a ele.</small>' : '<small class="muted">Cadastre um investidor na tela Investidores.</small>'}</div>`
      : `<div class="field"><label>Investidor responsável</label><input value="${esc(investorAccount?.name || "Sua conta de investidor")}" disabled><input type="hidden" name="investor_id" value="${esc(investorAccount?.id || "")}"><small class="muted">O produto será vinculado à sua conta.</small></div>`) : "";
    const variants = product?.variants?.length ? product.variants : [{ color: "", size: "", quantity: 0 }];
    const canManageCost = has("products.cost.manage") || userRole() === "MANAGER";
    const costField = canManageCost
      ? `<div class="field"><label>Preço de custo (R$)</label><input name="cost_price" type="number" step=".01" min="0" required value="${esc(product?.cost_price ?? "")}"></div>`
      : product
        ? `<div class="field"><label>Custo de aquisição</label><input type="hidden" name="cost_price" value="0"><span class="muted">${has("products.cost.read") ? money(product.cost_price) : "Preservado; sem permissão para visualizar."}</span></div>`
        : `<div class="field"><label>Preço de custo (R$)</label><input type="hidden" name="cost_price" value="0"><span class="error">Peça ao gerente para habilitar a permissão de cadastrar custos do produto.</span></div>`;
    document.body.insertAdjacentHTML("beforeend", `<div class="modal-backdrop" id="product-modal"><form class="modal" id="product-form"><div class="modal-head"><h2>${product ? "Editar produto" : "Cadastrar produto"}</h2><button type="button" class="button light" id="close-product">Fechar</button></div><div class="form-grid"><div class="field"><label>Código numérico</label><input name="code" required pattern="[0-9]+" value="${esc(product?.code || "")}" ${product ? "readonly" : ""}></div><div class="field"><label>Nome</label><input name="name" required value="${esc(product?.name || "")}"></div><div class="field"><label>Categoria</label><select name="category_id"><option value="">Sem categoria</option>${categoryOptions}</select></div><div class="field"><label>Marca</label><input name="brand_name" required value="${esc(product?.brand_name || "")}" placeholder="Digite o nome da marca"></div><div class="field"><label>Público</label><select name="audience"><option ${product?.audience === "Masculino" ? "selected" : ""}>Masculino</option><option ${product?.audience === "Feminino" ? "selected" : ""}>Feminino</option><option ${!product || product?.audience === "Unissex" ? "selected" : ""}>Unissex</option></select></div>${investorField}<div class="field"><label>Fornecedor</label><input name="supplier_id" placeholder="ID do fornecedor (opcional)" value="${esc(product?.supplier_id || "")}"></div><div class="field"><label>Preço de venda (R$)</label><input name="sale_price" type="number" step=".01" min=".01" required value="${esc(product?.sale_price || "")}"></div>${costField}<div class="field"><label>Estoque mínimo</label><input name="minimum_stock" type="number" min="0" step="1" value="${esc(product?.minimum_stock || 0)}"></div><div class="field"><label>Foto do produto</label><input name="image" type="file" accept="image/png,image/jpeg,image/webp"></div><div class="field full"><label>Descrição</label><textarea name="description">${esc(product?.description || "")}</textarea></div><div class="field"><label><input name="published" type="checkbox" ${product?.published ? "checked" : ""}> Publicar no catálogo</label></div><div class="field full"><label>Tamanhos e cores</label><div class="stack" id="variant-fields">${variants.map((variant) => variantEditor(variant, Boolean(product))).join("")}</div><button class="button light" type="button" id="add-variant" style="margin-top:8px">+ Adicionar tamanho/cor</button><small class="muted">O estoque existente não é alterado por esta tela. Use o módulo Estoque para movimentações.</small></div></div><div class="error" id="product-error"></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:15px"><button class="button blue" type="submit" ${!product && !canManageCost ? "disabled" : ""}>SALVAR PRODUTO</button></div></form></div>`);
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
      const brandName = String(formData.get("brand_name") || "").trim();
      let brandId = "";
      if (brandName) {
        const existingBrand = await supabase.from("brands").select("id").ilike("name", brandName).maybeSingle();
        if (existingBrand.error) throw existingBrand.error;
        if (existingBrand.data?.id) brandId = existingBrand.data.id;
        else {
          const createdBrand = await query(supabase.from("brands").insert({ name: brandName }).select("id").single());
          brandId = createdBrand.id;
        }
      }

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
        category_id: String(formData.get("category_id") || "") || null,
        brand_id: brandId || null,
        supplier_id: String(formData.get("supplier_id") || "") || null,
        investor_id: String(formData.get("investor_id") || (productModalId ? cachedProducts.find(item => item.id === productModalId)?.investor_id : "") || "") || null,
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
    let openCashRegister = null;
    let cashRegisterReadable = true;
    try {
      const registers = await query(supabase.from("cash_registers").select("id,opened_at,opening_amount,status").eq("status","OPEN").order("opened_at",{ascending:false}).limit(1));
      openCashRegister = registers?.[0] || null;
    } catch (registerError) {
      cashRegisterReadable = false;
      console.warn("Não foi possível consultar o caixa no PDV:", registerError);
    }
    const available = products.flatMap(product => (product.variants || []).filter(variant => Number(variant.quantity) > 0).map(variant => ({ ...variant, product })));
    const search = productSearch.trim().toLocaleLowerCase("pt-BR");
    const rows = available.filter(variant =>
      `${variant.product.name} ${variant.product.code} ${variant.product.brand_name || ""} ${variant.color} ${variant.size}`
        .toLocaleLowerCase("pt-BR").includes(search)
    );
    const subtotal = posItems.reduce((sum, item) => sum + item.quantity * Number(item.product.sale_price), 0);
    document.getElementById("page-content").innerHTML = `${pageHead("Ponto de venda", "Venda rápida com validação de estoque e comissão no Supabase.")}
      <div class="grid columns"><section class="panel"><div class="panel-head"><h2>Adicionar produtos</h2></div><div class="panel-body">
      <div class="toolbar"><label class="search"><input id="pos-search" placeholder="Buscar por código, nome, marca, cor ou tamanho" value="${esc(productSearch)}"></label></div>
      <div class="table-wrap"><table><thead><tr><th>Produto</th><th>Marca</th><th>Variação</th><th>Disponível</th><th>Preço</th><th></th></tr></thead><tbody>
      ${rows.map(v => `<tr><td><span class="primary-text">${esc(v.product.name)}</span><div class="sub-text">Código ${esc(v.product.code)}</div></td><td>${esc(v.product.brand_name || "—")}</td><td>${esc(v.color)} / ${esc(v.size)}</td><td>${Number(v.quantity)}</td><td>${money(v.product.sale_price)}</td><td><button class="button light" data-add-pos="${esc(v.id)}" ${Number(v.quantity) < 1 ? "disabled" : ""}>Adicionar</button></td></tr>`).join("") || `<tr><td colspan="6" class="empty">Não há produtos disponíveis para esta busca.</td></tr>`}
      </tbody></table></div></div></section><section class="panel"><div class="panel-head"><h2>Carrinho</h2><button class="button light" id="clear-cart">Limpar</button></div><div class="panel-body">
      ${posItems.map((item,index) => `<div class="row"><div><div class="primary-text">${esc(item.product.name)}</div><div class="sub-text">${esc(item.product.brand_name || "—")} · ${esc(item.color)} / ${esc(item.size)} · ${money(item.product.sale_price)}</div><div style="display:flex;gap:5px;margin-top:6px"><button class="button light" data-pos-qty="${index}" data-delta="-1">−</button><b style="padding:6px">${item.quantity}</b><button class="button light" data-pos-qty="${index}" data-delta="1">+</button><button class="button danger" data-pos-remove="${index}">Remover</button></div></div><b>${money(item.quantity * Number(item.product.sale_price))}</b></div>`).join("") || `<div class="empty">Adicione um produto ao carrinho.</div>`}
      <div class="row"><span>Subtotal</span><b>${money(subtotal)}</b></div>
      ${userRole() === "MANAGER" ? `<div class="field" style="margin-top:10px"><label>Desconto autorizado (R$)</label><input id="sale-discount" type="number" min="0" max="${subtotal.toFixed(2)}" step=".01" value="0"></div>` : ""}
      ${!openCashRegister ? `<div class="notice" style="margin:10px 0">${cashRegisterReadable ? "O caixa está fechado. PIX, débito e crédito continuam disponíveis; para receber em dinheiro, abra o caixa abaixo." : "Não foi possível confirmar o status do caixa. O pagamento em dinheiro ficará bloqueado até a consulta funcionar."}</div>${cashRegisterReadable ? `<form id="pos-open-register" class="toolbar"><label class="field">Fundo inicial do caixa (R$)<input name="opening_amount" type="number" min="0" step=".01" value="0" required></label><button class="button yellow">ABRIR CAIXA</button></form>` : ""}` : `<div class="notice" style="margin:10px 0">Caixa aberto · Fundo inicial ${money(openCashRegister.opening_amount)}.</div>`}
      <div class="field" style="margin-top:10px"><label>Forma de pagamento</label><select id="sale-method"><option value="PIX">PIX</option><option value="CASH" ${!openCashRegister || !cashRegisterReadable ? "disabled" : ""}>Dinheiro${!openCashRegister ? " (abra o caixa primeiro)" : ""}</option><option value="CREDIT">Crédito</option><option value="DEBIT">Débito</option></select></div>
      <div class="field" id="installments-wrap" style="display:none;margin-top:8px"><label>Parcelas</label><select id="installments">${Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1}x</option>`).join("")}</select></div>
      <div class="field" style="margin-top:8px"><label>Valor recebido</label><input id="amount-received" type="number" min="0" step=".01" value="${subtotal.toFixed(2)}"></div><div class="row"><span>Troco</span><b id="change-due">${money(0)}</b></div>
      <button class="button yellow" id="complete-sale" style="width:100%;margin-top:12px" ${posItems.length ? "" : "disabled"}>FINALIZAR VENDA</button></div></section></div>`;

    document.getElementById("pos-open-register")?.addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        const fd = new FormData(form);
        const openingAmount = Number(fd.get("opening_amount"));
        if (!Number.isFinite(openingAmount) || openingAmount < 0) throw new Error("Informe um fundo inicial válido.");
        await query(supabase.from("cash_registers").insert({opened_by:authUser.id,opening_amount:openingAmount}));
        toast("Caixa aberto. Pagamentos em dinheiro liberados.");
        await renderPOS();
      } catch(error) { toast(friendlyError(error),true); button.disabled = false; }
    });
    const searchInput = document.getElementById("pos-search");
    searchInput.addEventListener("input", event => { productSearch = event.target.value; renderPOS().catch(error => toast(friendlyError(error), true)); });
    document.querySelectorAll("[data-add-pos]").forEach(button => button.addEventListener("click", () => {
      const selected = available.find(v => v.id === button.dataset.addPos);
      if (!selected || Number(selected.quantity) < 1) return;
      const existing = posItems.find(item => item.variant_id === selected.id);
      if (existing) {
        if (existing.quantity + 1 > Number(selected.quantity)) return toast("Quantidade maior que o estoque disponível.", true);
        existing.quantity += 1;
      } else posItems.push({ variant_id:selected.id, quantity:1, product:selected.product, color:selected.color, size:selected.size, stock:Number(selected.quantity) });
      renderPOS().catch(error => toast(friendlyError(error), true));
    }));
    document.getElementById("clear-cart").addEventListener("click", () => { posItems = []; renderPOS().catch(error => toast(friendlyError(error), true)); });
    document.querySelectorAll("[data-pos-qty]").forEach(button => button.addEventListener("click", () => {
      const index = Number(button.dataset.posQty), item = posItems[index], delta = Number(button.dataset.delta);
      if (!item) return;
      if (delta > 0 && item.quantity + delta > Number(item.stock)) return toast("Quantidade maior que o estoque disponível.", true);
      item.quantity += delta;
      if (item.quantity <= 0) posItems.splice(index, 1);
      renderPOS().catch(error => toast(friendlyError(error), true));
    }));
    document.querySelectorAll("[data-pos-remove]").forEach(button => button.addEventListener("click", () => { posItems.splice(Number(button.dataset.posRemove),1); renderPOS().catch(error => toast(friendlyError(error),true)); }));
    const methodInput = document.getElementById("sale-method"), receivedInput = document.getElementById("amount-received"), discountInput = document.getElementById("sale-discount");
    methodInput.addEventListener("change", event => { document.getElementById("installments-wrap").style.display = event.target.value === "CREDIT" ? "block" : "none"; });
    const updateChange = () => {
      const discountValue = Number(discountInput?.value || 0), total = subtotal - discountValue;
      document.getElementById("change-due").textContent = money(methodInput.value === "CASH" ? Math.max(0, Number(receivedInput.value || 0) - total) : 0);
    };
    receivedInput.addEventListener("input", updateChange); discountInput?.addEventListener("input", updateChange);
    document.getElementById("complete-sale").addEventListener("click", async event => {
      const button = event.currentTarget;
      const discountValue = Number(discountInput?.value || 0), total = Math.round((subtotal - discountValue) * 100) / 100;
      const received = Number(receivedInput.value), method = methodInput.value;
      if (method === "CASH" && !openCashRegister) return toast("Abra o caixa antes de receber em dinheiro.", true);
      if (!posItems.length) return toast("Adicione produtos ao carrinho.", true);
      if (!Number.isFinite(discountValue) || discountValue < 0 || discountValue > subtotal) return toast("Desconto inválido.", true);
      if (!Number.isFinite(received) || received < 0 || (method === "CASH" && received < total)) return toast("Valor recebido insuficiente ou inválido.", true);
      if (method !== "CASH" && Math.abs(received - total) > 0.009) return toast("Para esta forma de pagamento, informe o valor exato da venda.", true);
      if (posItems.some(item => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > item.stock)) return toast("Revise as quantidades: há item acima do estoque.", true);
      button.disabled = true;
      try {
        // finalize_sale recebe o valor liquidado da venda; o excedente em dinheiro é troco,
        // não um valor adicional a ser somado aos pagamentos da venda.
        await query(supabase.rpc("finalize_sale", {
          p_items: posItems.map(({variant_id,quantity}) => ({ variant_id, quantity })),
          p_payments: [{ method, amount: total, installments: method === "CREDIT" ? Number(document.getElementById("installments").value || 1) : 1 }],
          p_discount: discountValue
        }));
        const change = method === "CASH" ? Math.max(0, received - total) : 0;
        posItems = []; productSearch = "";
        toast(change > 0 ? `Venda concluída. Troco: ${money(change)}.` : "Venda concluída. Estoque e comissão atualizados.");
        await renderPOS();
      } catch (error) { toast(friendlyError(error), true); console.error("Finalize sale:", error); button.disabled = false; }
    });
  }

  async function renderStock() {
    const [products, movements] = await Promise.all([
      getProducts(false),
      query(supabase.from("stock_movements").select("id,type,quantity,reason,created_at,products(name,code),product_variants(color,size),profiles(name,email)").order("created_at",{ascending:false}).limit(150))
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
    const salesResult = await getSales(300);
    const canViewAllSales = has("sales.read.all");
    const canCancelSales = userRole() === "MANAGER";
    const sales = canViewAllSales ? salesResult : salesResult.filter(sale => sale.seller_id === authUser.id);
    const rows = sales.map((sale) => `<tr><td><span class="primary-text">${esc(sale.number)}</span><div class="sub-text">${dateTime(sale.created_at)}</div></td><td>${esc(sale.seller_name)}</td><td>${sale.items.reduce((s,item)=>s+Number(item.quantity),0)} peças</td><td>${money(sale.total)}</td><td>${money(sale.commission_total)}</td><td><span class="badge ${sale.status==="CANCELLED"?"red":""}">${sale.status==="COMPLETED"?"Concluída":"Cancelada"}</span></td><td>${canCancelSales&&sale.status==="COMPLETED"?`<button class="button danger" data-cancel-sale="${esc(sale.id)}">Cancelar</button>`:"—"}</td></tr>`).join("");
    document.getElementById("page-content").innerHTML = `${pageHead("Vendas", canViewAllSales ? "Vendas da loja e histórico de cancelamentos." : "Somente suas vendas concluídas e canceladas.")}<div class="panel"><div class="panel-head"><h2>Histórico de vendas</h2><button id="export-sales" class="button light">Exportar Excel</button></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Venda</th><th>Vendedor</th><th>Itens</th><th>Total</th><th>Comissão</th><th>Status</th><th>Ação</th></tr></thead><tbody>${rows||`<tr><td colspan="7" class="empty">Nenhuma venda registrada.</td></tr>`}</tbody></table></div></div></div>`;
    document.getElementById("export-sales").addEventListener("click",()=>downloadXlsx("vendas",sales.map(s=>({Venda:s.number,Data:dateTime(s.created_at),Vendedor:s.seller_name,Status:s.status,Total:Number(s.total),Comissão:Number(s.commission_total),...(has("finance.read")?{Custo:Number(s.cost_total)}:{})})),"Vendas"));
    document.querySelectorAll("[data-cancel-sale]").forEach((button)=>button.addEventListener("click",async()=>{
      const reason=prompt("Informe o motivo do cancelamento:");
      if(!reason||reason.trim().length<3)return toast("Informe um motivo com pelo menos 3 caracteres.",true);
      try{await query(supabase.rpc("cancel_sale",{p_sale_id:button.dataset.cancelSale,p_reason:reason.trim()}));toast("Venda cancelada e estoque estornado.");await renderSales();}
      catch(error){toast(friendlyError(error),true);}
    }));
  }

  async function renderCommissions() {
    const isManager = has("commissions.read.all");
    const canManagePayments = userRole() === "MANAGER" || profile.permissions?.["employees.manage"] === true;
    const salesAllowed=has("sales.read.own")||has("sales.read.all");
    const [commissions,sales,profiles]=await Promise.all([
      query(supabase.from("commissions").select("id,sale_id,seller_id,amount,paid_at,reversed_at,created_at").order("created_at",{ascending:false}).limit(500)),
      salesAllowed?getSales(500):Promise.resolve([]),
      isManager ? query(supabase.from("profiles").select("id,name").eq("active",true)) : Promise.resolve([])
    ]);
    const visible = isManager ? commissions : commissions.filter(c=>c.seller_id===authUser.id);
    const params = new URLSearchParams(location.hash.split("?")[1] || "");
    const period = params.get("period") || "today";
    const now = new Date();
    const start = new Date(now.getFullYear(),now.getMonth(),now.getDate());
    if(period==="week") start.setDate(start.getDate()-6);
    else if(period==="fortnight") start.setDate(start.getDate()-13);
    else if(period==="month") start.setDate(1);
    else if(period==="all") start.setTime(0);
    const filtered = visible.filter(c => !c.reversed_at && (period==="all" || new Date(c.created_at)>=start));
    const saleById=new Map(sales.map(s=>[s.id,s]));
    const profileById=new Map(profiles.map(p=>[p.id,p]));
    const pending=filtered.filter(c=>!c.paid_at).reduce((s,c)=>s+Number(c.amount),0);
    const paid=filtered.filter(c=>c.paid_at).reduce((s,c)=>s+Number(c.amount),0);
    const commissionTotal=pending+paid;
    const frequencyKey = employeeAccount?.pay_frequency;
    const frequencyPeriod = ({DAILY:"today",WEEKLY:"week",FORTNIGHTLY:"fortnight",MONTHLY:"month"}[frequencyKey]);
    const baseMatches = employeeAccount && (employeeAccount.compensation_type === "DAILY" ? period === "today" : frequencyPeriod===period && ["FIXED","FIXED_COMMISSION"].includes(employeeAccount.compensation_type));
    const baseLabel = employeeAccount?.compensation_type === "DAILY" ? "Diária combinada" : ({DAILY:"Base diária",WEEKLY:"Base semanal",FORTNIGHTLY:"Base quinzenal",MONTHLY:"Base mensal"}[frequencyKey] || "Base contratada");
    const rows=filtered.map(c=>`<tr>${canManagePayments?`<td>${!c.paid_at&&Number(c.amount)>=0?`<input type="checkbox" data-commission-id="${esc(c.id)}" aria-label="Selecionar comissão ${money(c.amount)}">`:""}</td>`:""}${isManager?`<td>${esc(profileById.get(c.seller_id)?.name||"")}</td>`:""}<td>${esc(saleById.get(c.sale_id)?.number||c.sale_id.slice(0,8))}</td><td>${dateTime(c.created_at)}</td><td>${money(c.amount)}</td><td><span class="badge ${c.paid_at?"":"warn"}">${c.paid_at?"Paga":"Pendente"}</span></td></tr>`).join("");
    document.getElementById("page-content").innerHTML=`${pageHead(isManager?"Comissões da equipe":"Meus ganhos",isManager?"Consulte as comissões de todos os vendedores.":"Veja suas comissões por dia, semana, quinzena ou mês.")}<div class="panel"><div class="panel-body"><div class="toolbar"><label class="field">Período<select id="commission-period"><option value="today" ${period==="today"?"selected":""}>Hoje</option><option value="week" ${period==="week"?"selected":""}>Últimos 7 dias</option><option value="fortnight" ${period==="fortnight"?"selected":""}>Últimos 14 dias</option><option value="month" ${period==="month"?"selected":""}>Este mês</option><option value="all" ${period==="all"?"selected":""}>Todo o período</option></select></label></div><div class="grid stats">${stat("Comissão gerada",money(commissionTotal),"No período selecionado")}${stat("Pendente",money(pending),"Ainda não paga")}${stat("Já paga",money(paid),"Pagamentos confirmados")}${baseMatches?stat(baseLabel,money(employeeAccount.agreed_amount),"Valor combinado para este ciclo"):stat("Remuneração fixa",employeeAccount?money(employeeAccount.agreed_amount):"—",employeeAccount?`${({DAILY:"Diária",WEEKLY:"Semanal",FORTNIGHTLY:"Quinzenal",MONTHLY:"Mensal"}[frequencyKey]||"Periodicidade não definida")} · não somada à comissão`:"Sem remuneração fixa cadastrada")}</div><div class="notice" style="margin:12px 0">A comissão é calculada a partir das vendas registradas. O valor fixo/diária é exibido separadamente; diárias e pagamentos só são confirmados após o gerente registrar o período trabalhado e o pagamento.</div></div></div><div class="panel" style="margin-top:14px"><div class="panel-head"><h2>Detalhamento</h2>${canManagePayments?'<button class="button yellow" id="pay-selected">Marcar selecionadas como pagas</button>':""}</div><div class="panel-body"><div class="table-wrap"><table><thead><tr>${canManagePayments?"<th></th>":""}${isManager?"<th>Vendedor</th>":""}<th>Venda</th><th>Data</th><th>Comissão</th><th>Status</th></tr></thead><tbody>${rows||`<tr><td colspan="${4+(isManager?1:0)+(canManagePayments?1:0)}" class="empty">Nenhuma comissão encontrada neste período.</td></tr>`}</tbody></table></div></div></div>`;
    document.getElementById("commission-period").addEventListener("change",event=>{location.hash=`#comissoes?period=${encodeURIComponent(event.target.value)}`;});
    document.getElementById("pay-selected")?.addEventListener("click",async()=>{
      const ids=[...document.querySelectorAll("[data-commission-id]:checked")].map(node=>node.dataset.commissionId);
      if(!ids.length)return toast("Selecione ao menos uma comissão pendente.",true);
      try{await query(supabase.rpc("pay_commissions",{p_commission_ids:ids}));toast("Pagamentos de comissão registrados.");await renderCommissions();}
      catch(error){toast(friendlyError(error),true);}
    });
  }

  async function renderMyPayments() {
    const {data:employee,error:employeeError}=await supabase.from("employees").select("id,job_title,compensation_type,agreed_amount,pay_frequency,hire_date").eq("profile_id",authUser.id).maybeSingle();
    if(employeeError)throw employeeError;
    const payments=employee?await query(supabase.from("employee_payments").select("*").eq("employee_id",employee.id).order("created_at",{ascending:false})): [];
    const frequencyLabel = ({DAILY:"Diária",WEEKLY:"Semanal",FORTNIGHTLY:"Quinzenal",MONTHLY:"Mensal"}[employee?.pay_frequency] || "Não definida");
    const compensationLabel = ({COMMISSION:"Somente comissão",FIXED:"Valor fixo",FIXED_COMMISSION:"Fixo + comissão",DAILY:"Diária"}[employee?.compensation_type] || employee?.compensation_type || "Não definido");
    document.getElementById("page-content").innerHTML=`${pageHead("Meus ganhos e pagamentos","Acompanhe suas comissões, o valor contratado e os pagamentos confirmados.")}<div class="grid stats">${stat("Modelo de remuneração",compensationLabel,"Conforme cadastro da equipe")}${stat("Periodicidade",frequencyLabel,"Frequência combinada")}${stat("Valor contratado",money(employee?.agreed_amount||0),"Base informada pelo gerente")}${stat("Pagamentos registrados",money(payments.reduce((sum,p)=>sum+Number(p.total||0),0)),"Histórico confirmado")}</div><div class="notice" style="margin-bottom:14px">Os valores desta tela são informativos. O pagamento só é considerado confirmado quando aparece no histórico abaixo. Diárias dependem do registro dos dias trabalhados pelo gerente.</div><div class="panel"><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Período</th><th>Salário / base</th><th>Comissão</th><th>Bonificação</th><th>Descontos</th><th>Total</th><th>Data de registro</th></tr></thead><tbody>${payments.map(p=>`<tr><td>${dateOnly(p.period_start)} – ${dateOnly(p.period_end)}</td><td>${money(p.base_amount)}</td><td>${money(p.commission)}</td><td>${money(p.bonus)}</td><td>${money(Number(p.advance)+Number(p.deductions))}</td><td><b>${money(p.total)}</b></td><td>${dateTime(p.created_at)}</td></tr>`).join("")||`<tr><td colspan="7" class="empty">Nenhum pagamento encontrado.</td></tr>`}</tbody></table></div></div></div>`;
  }

  async function inviteUser(formData) {
    const role=String(formData.get("role")||"SELLER");
    const email=String(formData.get("email")).trim().toLowerCase();
    const {data,error} = await supabase.functions.invoke("invite-user",{body:{
      name:String(formData.get("name")),email,role,
      permissions:role==="INVESTOR"?Object.fromEntries([...document.querySelectorAll("[data-permission]")].map((node)=>[node.dataset.permission,node.checked])):{}
    }});
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    if (role === "INVESTOR") {
      const { data: invitedProfile, error: profileError } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
      if (profileError) throw profileError;
      if (invitedProfile) await query(supabase.from("investors").update({ profile_id: invitedProfile.id }).eq("email", email));
    }
    return data;
  }

  async function renderEmployees() {
    const [employees, profiles, existingInvestors] = await Promise.all([
      query(supabase.from("employees").select("id,job_title,hire_date,compensation_type,agreed_amount,pay_frequency,active,profiles(id,name,email,phone,role)").order("hire_date",{ascending:false})),
      query(supabase.from("profiles").select("id,name,email,role,active,permissions").order("name")),
      query(supabase.from("investors").select("profile_id"))
    ]);
    const investorProfileIds = new Set(existingInvestors.map(item => item.profile_id));
    const promotableProfiles = profiles.filter(item => item.active && !investorProfileIds.has(item.id));
    document.getElementById("page-content").innerHTML=`${pageHead("Equipe","Convide vendedores e registre os pagamentos dos funcionários.")}<div class="grid columns"><section class="panel"><div class="panel-head"><h2>Convidar funcionário</h2></div><div class="panel-body"><form id="invite-seller" class="stack"><div class="field"><label>Nome</label><input name="name" required minlength="2"></div><div class="field"><label>E-mail</label><input name="email" type="email" required></div><div class="field"><label>Cargo</label><input name="job_title" value="Vendedor" required></div><div class="field"><label>Como será remunerado?</label><select name="compensation_type"><option value="COMMISSION">Somente comissão</option><option value="FIXED">Valor fixo</option><option value="FIXED_COMMISSION">Fixo + comissão</option><option value="DAILY">Diária</option></select></div><div class="field"><label>Frequência de pagamento</label><select name="pay_frequency"><option value="DAILY">Diariamente</option><option value="WEEKLY">Semanalmente</option><option value="FORTNIGHTLY">Quinzenalmente</option><option value="MONTHLY" selected>Mensalmente</option></select></div><div class="field"><label>Valor combinado por período (R$)</label><input name="agreed_amount" type="number" min="0" step=".01" value="0" required></div><button class="button blue">ENVIAR CONVITE</button><small class="muted">A comissão das vendas é registrada separadamente. Diárias dependem do registro dos dias trabalhados.</small></form><hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><h2 style="font:700 13px Manrope;color:var(--navy)">Registrar pagamento</h2><form id="employee-payment" class="stack" style="margin-top:12px"><div class="field"><label>Funcionário</label><select name="employee_id" required>${employees.map(e=>`<option value="${esc(e.id)}" data-agreed-amount="${Number(e.agreed_amount||0)}" data-compensation-type="${esc(e.compensation_type)}" data-frequency="${esc(e.pay_frequency||"")}">${esc(e.profiles?.name||"")}</option>`).join("")}</select></div><div class="form-grid"><div class="field"><label>Início do período</label><input name="period_start" type="date" required></div><div class="field"><label>Fim do período</label><input name="period_end" type="date" required></div></div><div class="form-grid"><div class="field"><label>Dias trabalhados (para diária)</label><input name="days_worked" id="employee-days-worked" type="number" min="0" step="1" value="0"></div><div class="field"><label>Base / salário do período</label><input name="base_amount" id="employee-base-amount" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Comissão</label><input name="commission" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Bônus</label><input name="bonus" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Adiantamentos</label><input name="advance" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Descontos</label><input name="deductions" type="number" min="0" step=".01" value="0"></div><div class="field"><label>Forma</label><select name="method"><option>PIX</option><option>Dinheiro</option><option>Transferência</option></select></div></div><button class="button yellow">REGISTRAR PAGAMENTO</button></form></div></section><section class="panel"><div class="panel-head"><h2>Promover usuário a investidor</h2></div><div class="panel-body"><p class="muted">A promoção cria o vínculo de investidor sem alterar o perfil atual do usuário (vendedor, gerente ou outro).</p><form id="promote-investor" class="stack"><div class="field"><label>Usuário</label><select name="profile_id" required>${promotableProfiles.map(item=>`<option value="${esc(item.id)}">${esc(item.name)} · ${esc(item.email)} · ${esc(roleNames[item.role]||item.role)}</option>`).join("")}</select></div><button class="button blue" ${promotableProfiles.length?"":"disabled"}>PROMOVER A INVESTIDOR</button></form></div></section><section class="panel"><div class="panel-head"><h2>Funcionários cadastrados</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Cargo</th><th>Remuneração</th><th>Pagamento</th><th>Status</th></tr></thead><tbody>${employees.map(e=>`<tr><td>${esc(e.profiles?.name||"")}</td><td>${esc(e.profiles?.email||"")}</td><td>${esc(e.job_title)}</td><td>${esc(e.compensation_type)} · ${money(e.agreed_amount)}</td><td>${({DAILY:"Diário",WEEKLY:"Semanal",FORTNIGHTLY:"Quinzenal",MONTHLY:"Mensal"}[e.pay_frequency]||"Não definido")}</td><td><span class="badge">${e.active?"Ativo":"Inativo"}</span></td></tr>`).join("")||`<tr><td colspan="6" class="empty">Nenhum funcionário cadastrado.</td></tr>`}</tbody></table></div></div></section></div>`;
    document.getElementById("promote-investor")?.addEventListener("submit", async event => {
      event.preventDefault(); const form=event.currentTarget; const fd=new FormData(form); const profileRow=profiles.find(item=>item.id===fd.get("profile_id"));
      if(!profileRow) return toast("Selecione um usuário válido.", true);
      try {
        await query(supabase.from("investors").insert({profile_id:profileRow.id,name:profileRow.name,email:profileRow.email,share_percent:0,capital_investido:0,active:true}));
        const permissions={...(profileRow.permissions||{}),"dashboard.read":true,"investors.read":true};
        await query(supabase.from("profiles").update({permissions}).eq("id",profileRow.id));
        toast("Vínculo de investidor criado. O perfil original foi preservado."); await renderEmployees();
      } catch(error) { toast(friendlyError(error), true); }
    });
    document.getElementById("invite-seller").addEventListener("submit",async(event)=>{
      event.preventDefault();const form=event.currentTarget;const fd=new FormData(form);const button=form.querySelector("button");button.disabled=true;
      try{await inviteUser(fd);const {data:profileData,error}=await supabase.from("profiles").select("id").eq("email",String(fd.get("email")).toLowerCase()).maybeSingle();if(error)throw error;if(profileData)await query(supabase.from("employees").insert({profile_id:profileData.id,job_title:fd.get("job_title"),compensation_type:fd.get("compensation_type"),agreed_amount:Number(fd.get("agreed_amount")),pay_frequency:fd.get("pay_frequency")}));toast("Convite enviado pelo Supabase Auth.");await renderEmployees();}
      catch(error){toast(friendlyError(error),true);}
      finally{button.disabled=false;}
    });
    const paymentEmployeeSelect = document.querySelector('#employee-payment select[name="employee_id"]');
    const paymentBaseInput = document.getElementById("employee-base-amount");
    const paymentDaysInput = document.getElementById("employee-days-worked");
    const updateEmployeeBase = () => {
      const selected = paymentEmployeeSelect?.selectedOptions?.[0];
      if (!selected || !paymentBaseInput) return;
      const agreed = Number(selected.dataset.agreedAmount || 0);
      paymentBaseInput.value = selected.dataset.compensationType === "DAILY"
        ? (agreed * Number(paymentDaysInput?.value || 0)).toFixed(2)
        : agreed.toFixed(2);
    };
    paymentEmployeeSelect?.addEventListener("change", updateEmployeeBase);
    paymentDaysInput?.addEventListener("input", updateEmployeeBase);
    updateEmployeeBase();
    document.getElementById("employee-payment").addEventListener("submit",async(event)=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);
      try{const selectedEmployee = paymentEmployeeSelect?.selectedOptions?.[0];const daysWorked=Number(fd.get("days_worked")||0);if(selectedEmployee?.dataset.compensationType==="DAILY"&&(!Number.isInteger(daysWorked)||daysWorked<1))throw new Error("Informe quantos dias foram trabalhados para calcular a diária.");const base=Number(fd.get("base_amount")),commission=Number(fd.get("commission")),bonus=Number(fd.get("bonus")),advance=Number(fd.get("advance")),deductions=Number(fd.get("deductions"));const total=base+commission+bonus-advance-deductions;if(total<0)throw new Error("O valor total não pode ser negativo.");await query(supabase.from("employee_payments").insert({employee_id:fd.get("employee_id"),period_start:fd.get("period_start"),period_end:fd.get("period_end"),base_amount:base,commission,bonus,advance,deductions,total,method:fd.get("method")}));toast("Pagamento registrado.");await renderEmployees();}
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
    document.getElementById("page-content").innerHTML=`${pageHead("Financeiro","Faturamento, custo das peças, comissões e despesas separados.")}${salesAllowed?"":'<div class="notice" style="margin-bottom:14px">Os indicadores de vendas não são exibidos porque seu perfil não tem permissão para consultar vendas.</div>'}<div class="grid stats">${stat("Faturamento registrado",salesAllowed?money(revenue):"—","Vendas concluídas consultadas")}${stat("Custo das mercadorias",salesAllowed?money(cogs):"—","Custos congelados nas vendas")}${stat("Despesas lançadas",money(expenseSum),"Registros financeiros")}${stat("Resultado bruto",salesAllowed?money(revenue-cogs-expenseSum):"—","Antes de outras despesas e impostos")}</div><div class="grid columns">${isManager?`<section class="panel"><div class="panel-head"><h2>Gestão financeira</h2></div><div class="panel-body"><form id="expense-form" class="form-grid"><div class="field"><label>Descrição</label><input name="description" required></div><div class="field"><label>Categoria</label><input name="category" required placeholder="Aluguel, energia..."></div><div class="field"><label>Valor (R$)</label><input name="amount" type="number" min="0" step=".01" required></div><div class="field"><label>Vencimento</label><input name="due_date" type="date"></div><div class="field"><label>Pagamento</label><input name="paid_at" type="date"></div><div class="field full"><button class="button blue">REGISTRAR DESPESA</button></div></form><hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><h2 style="font:700 13px Manrope;color:var(--navy)">Caixa</h2>${open?`<div class="notice" style="margin:10px 0">Caixa aberto desde ${dateTime(open.opened_at)} · Abertura ${money(open.opening_amount)}</div><form id="close-register" class="toolbar"><input name="closing_amount" type="number" min="0" step=".01" placeholder="Valor contado no fechamento" required><button class="button yellow">FECHAR CAIXA</button></form>`:`<form id="open-register" class="toolbar"><input name="opening_amount" type="number" min="0" step=".01" placeholder="Valor inicial do caixa" required><button class="button yellow">ABRIR CAIXA</button></form>`}<hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><h2 style="font:700 13px Manrope;color:var(--navy)">Regras de comissão</h2><form id="commission-rules" class="form-grid" style="margin-top:10px"><div class="field"><label>Limite de lucro por peça</label><input name="threshold" type="number" min="0" step=".01" value="${esc(settings.value.threshold)}"></div><div class="field"><label>Comissão acima do limite</label><input name="above" type="number" min="0" step=".01" value="${esc(settings.value.above)}"></div><div class="field"><label>Comissão no limite ou abaixo</label><input name="atOrBelow" type="number" min="0" step=".01" value="${esc(settings.value.atOrBelow)}"></div><div class="field"><button class="button light">SALVAR REGRAS</button></div></form></div></section>`:""}<section class="panel"><div class="panel-head"><h2>Despesas recentes</h2><button class="button light" id="export-expenses">Exportar Excel</button></div><div class="panel-body">${expenses.map(e=>`<div class="row"><div><div class="primary-text">${esc(e.description)}</div><div class="sub-text">${esc(e.category)} · ${dateTime(e.created_at)}</div></div><div style="text-align:right"><b>${money(e.amount)}</b><div class="sub-text">${e.paid_at?"Pago":"Em aberto"}</div></div></div>`).join("")||`<div class="empty">Nenhuma despesa registrada.</div>`}</div></section></div>`;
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

  async function renderReports() {
    const sales = (await getSales(1000)).filter(sale => sale.status === "COMPLETED");
    const investors = has("investors.read") ? await query(supabase.from("investors").select("id,name").order("name")) : [];
    const selected = new URLSearchParams(location.hash.split("?")[1] || "").get("investor") || "all";
    const selectedInvestors = selected === "all" ? investors : investors.filter(i=>i.id===selected);
    const attributionUnavailable = sales.some(s=>s.status==="COMPLETED") && !salesHaveInvestorAttribution(sales);
    const reportLines = selectedInvestors.flatMap(investor => {
      const result = getInvestorSaleLines(sales, investor.id);
      return result.lines.map(line=>({...line,investor_name:investor.name}));
    });
    const totals = reportLines.reduce((acc,line)=>{
      if(Number.isFinite(line.value))acc.value+=line.value;else acc.valueComplete=false;
      if(Number.isFinite(line.cost))acc.cost+=line.cost;else acc.costComplete=false;
      if(Number.isFinite(line.commission))acc.commission+=line.commission;else acc.commissionComplete=false;
      if(Number.isFinite(line.net))acc.net+=line.net;else acc.netComplete=false;
      return acc;
    },{value:0,cost:0,commission:0,net:0,valueComplete:true,costComplete:true,commissionComplete:true,netComplete:true});
    const rows = reportLines.map(line=>`<tr><td>${esc(line.sale_number)}</td><td>${dateTime(line.created_at)}</td><td>${esc(line.investor_name)}</td><td>${esc(line.product_name)} · ${line.quantity} un.</td><td>${Number.isFinite(line.value)?money(line.value):"—"}</td><td>${Number.isFinite(line.cost)?money(line.cost):"—"}</td><td>${Number.isFinite(line.commission)?money(line.commission):"—"}</td><td>${Number.isFinite(line.net)?`<b>${money(line.net)}</b>`:"—"}</td></tr>`).join("");
    document.getElementById("page-content").innerHTML = `${pageHead("Relatório de vendas", "Resultado detalhado por produto e investidor: venda, custo, comissão e líquido.")}
      <section class="panel"><div class="panel-body"><div class="toolbar"><label class="field">Investidor<select id="report-investor"><option value="all">Todos os investidores</option>${investors.map(i=>`<option value="${esc(i.id)}" ${selected===i.id?"selected":""}>${esc(i.name)}</option>`).join("")}</select></label><button class="button light" id="export-report">Exportar Excel</button></div>
      <div class="grid stats">${stat("Valor das vendas",!attributionUnavailable&&totals.valueComplete?money(totals.value):"—",`${reportLines.length} itens vendidos`)}${stat("Custo",!attributionUnavailable&&totals.costComplete?money(totals.cost):"—","Custo registrado por item")}${stat("Comissão",!attributionUnavailable&&totals.commissionComplete?money(totals.commission):"—","Comissão atribuída por item")}${stat("Líquido",!attributionUnavailable&&totals.netComplete?money(totals.net):"—","Venda − custo − comissão")}</div>
      <div class="table-wrap"><table><thead><tr><th>Venda</th><th>Data</th><th>Investidor</th><th>Produto</th><th>Valor da venda</th><th>Custo</th><th>Comissão</th><th>Líquido</th></tr></thead><tbody>${rows || `<tr><td colspan="8" class="empty">Nenhuma venda com investidor identificado foi encontrada.</td></tr>`}</tbody></table></div></div></section>
      <div class="notice" style="margin-top:12px">${attributionUnavailable?"O banco ainda não retorna o investidor em cada item das vendas. Os totais ficam indisponíveis até a correção da RPC read_sales.":"Para vendas com vários investidores no mesmo carrinho, o banco precisa retornar o investidor, custo e comissão em cada item vendido. Itens sem esses dados não são atribuídos artificialmente."}</div>`;
    document.getElementById("report-investor").addEventListener("change", event => { const value=event.target.value; location.hash = value === "all" ? "#relatorios" : `#relatorios?investor=${encodeURIComponent(value)}`; });
    document.getElementById("export-report").addEventListener("click", () => downloadXlsx("relatorio-vendas", reportLines.map(line=>({Venda:line.sale_number,Data:dateTime(line.created_at),Investidor:line.investor_name,Produto:line.product_name,Quantidade:line.quantity,Valor:Number.isFinite(line.value)?line.value:"",Custo:Number.isFinite(line.cost)?line.cost:"",Comissão:Number.isFinite(line.commission)?line.commission:"",Líquido:Number.isFinite(line.net)?line.net:""})), "Vendas"));
  }

  function salesHaveInvestorAttribution(sales) {
    return sales.some(sale => sale.status === "COMPLETED" && (
      (Array.isArray(sale.items) && sale.items.some(item => item.investor_id || item.product_investor_id || item.product?.investor_id || item.products?.investor_id)) ||
      (Array.isArray(sale.items) && sale.items.length === 1 && sale.investor_id)
    ));
  }

  function getInvestorSaleLines(sales, investorId) {
    const lines = [];
    let incomplete = false;
    for (const sale of sales) {
      if (sale.status !== "COMPLETED") continue;
      const items = Array.isArray(sale.items) ? sale.items : [];
      for (const item of items) {
        const itemInvestorId = item.investor_id || item.product_investor_id || item.product?.investor_id || item.products?.investor_id || null;
        const quantity = Number(item.quantity || 1);
        const belongsToInvestor = itemInvestorId
          ? itemInvestorId === investorId
          : items.length === 1 && sale.investor_id === investorId;
        if (!belongsToInvestor) continue;
        const valueRaw = item.net_total ?? item.line_total ?? item.total ?? item.subtotal;
        const unitPrice = item.unit_price ?? item.sale_price ?? item.price;
        const value = valueRaw != null ? Number(valueRaw) : unitPrice != null ? Number(unitPrice) * quantity : (items.length === 1 && sale.total != null ? Number(sale.total) : null);
        const costRaw = item.cost_total ?? item.total_cost;
        const unitCost = item.unit_cost ?? item.cost_price;
        const cost = costRaw != null ? Number(costRaw) : unitCost != null ? Number(unitCost) * quantity : (items.length === 1 && sale.cost_total != null ? Number(sale.cost_total) : null);
        const commissionRaw = item.commission_total ?? item.commission_amount;
        const commission = commissionRaw != null ? Number(commissionRaw) : (items.length === 1 && sale.commission_total != null ? Number(sale.commission_total) : null);
        if (![value,cost,commission].every(Number.isFinite)) incomplete = true;
        lines.push({
          sale_id: sale.id, sale_number: sale.number || sale.id,
          created_at: sale.created_at,
          product_name: item.product_name || item.name || item.product?.name || item.products?.name || "Produto vendido",
          quantity, value, cost, commission,
          net: [value,cost,commission].every(Number.isFinite) ? value-cost-commission : null
        });
      }
    }
    return { lines, incomplete };
  }

  async function renderInvestors() {
    const manager = userRole() === "MANAGER";
    const canAnalyzeAll = manager || hasInvestorAccess();
    const [investors, products, sales] = await Promise.all([
      query(supabase.from("investors").select("id,name,email,profile_id,active").order("name")),
      getProducts(false),
      has("sales.read.all") ? getSales(1000) : Promise.resolve([])
    ]);
    const requestedInvestor = new URLSearchParams(location.hash.split("?")[1] || "").get("investor");
    const myInvestor = investors.find(i => i.profile_id === authUser.id) || investorAccount;
    const selectedInvestorId = canAnalyzeAll ? (requestedInvestor || "all") : myInvestor?.id;
    const selectedInvestors = selectedInvestorId === "all" ? investors : investors.filter(i=>i.id===selectedInvestorId);
    const ownProducts = products.filter(p => selectedInvestors.some(i=>i.id===p.investor_id));
    const stockUnits = ownProducts.reduce((sum,p)=>sum+(p.variants||[]).reduce((sub,v)=>sub+Number(v.quantity||0),0),0);
    const lineResults = selectedInvestors.map(investor=>({investor,...getInvestorSaleLines(sales,investor.id)}));
    const lines = lineResults.flatMap(result=>result.lines.map(line=>({...line,investor_name:result.investor.name})));
    const incomplete = lineResults.some(result=>result.incomplete);
    const attributionUnavailable = sales.some(s=>s.status==="COMPLETED") && !salesHaveInvestorAttribution(sales);
    const totals = lines.reduce((acc,line)=>{
      if (Number.isFinite(line.value)) acc.value += line.value; else acc.valueComplete=false;
      if (Number.isFinite(line.cost)) acc.cost += line.cost; else acc.costComplete=false;
      if (Number.isFinite(line.commission)) acc.commission += line.commission; else acc.commissionComplete=false;
      if (Number.isFinite(line.net)) acc.net += line.net; else acc.netComplete=false;
      return acc;
    },{value:0,cost:0,commission:0,net:0,valueComplete:true,costComplete:true,commissionComplete:true,netComplete:true});
    const investorNameById = new Map(investors.map(i=>[i.id,i.name]));
    const productRows = ownProducts.map(p=>`<tr><td>${esc(investorNameById.get(p.investor_id)||"—")}</td><td><b>${esc(p.name)}</b><div class="sub-text">Código ${esc(p.code)} · ${esc(p.brand_name||"Sem marca")}</div></td><td>${p.variants.reduce((n,v)=>n+Number(v.quantity||0),0)}</td><td>${money(p.sale_price)}</td><td>${money(p.cost_price)}</td></tr>`).join("");
    const saleRows = lines.map(line=>`<tr><td>${esc(line.investor_name)}</td><td>${esc(line.sale_number)}</td><td>${dateTime(line.created_at)}</td><td>${esc(line.product_name)} · ${line.quantity} un.</td><td>${Number.isFinite(line.value)?money(line.value):"—"}</td><td>${Number.isFinite(line.cost)?money(line.cost):"—"}</td><td>${Number.isFinite(line.commission)?money(line.commission):"—"}</td><td><b>${Number.isFinite(line.net)?money(line.net):"—"}</b></td></tr>`).join("");
    const selector = canAnalyzeAll ? `<div class="field" style="max-width:380px;margin-bottom:16px"><label for="investor-view-select">Analisar investidor</label><select id="investor-view-select"><option value="all" ${selectedInvestorId==="all"?"selected":""}>Todos os investidores</option>${investors.map(i=>`<option value="${esc(i.id)}" ${selectedInvestorId===i.id?"selected":""}>${esc(i.name)}</option>`).join("")}</select></div>` : "";
    const createForm = manager ? `<section class="panel" style="margin-top:14px"><div class="panel-head"><h2>Adicionar investidor</h2></div><div class="panel-body"><form id="investor-form" class="form-grid"><div class="field"><label>Nome completo</label><input name="name" required minlength="2" autocomplete="name"></div><div class="field"><label>E-mail</label><input name="email" type="email" required autocomplete="email"></div><input type="hidden" name="role" value="INVESTOR"><div class="field full"><small class="muted">Somente nome e e-mail. O investidor é vinculado aos produtos; não precisa informar capital ou percentual.</small></div><div class="field full"><button class="button blue">CADASTRAR E ENVIAR CONVITE</button></div></form></div></section>` : "";
    document.getElementById("page-content").innerHTML = `${pageHead("Investidores","Cada investidor é responsável pelos produtos vinculados a ele. O resultado é calculado pelas vendas desses produtos.")}${selector}<div class="grid stats">${stat("Produtos vinculados",ownProducts.length,"Produtos sob responsabilidade do investidor")}${stat("Unidades em estoque",stockUnits,"Saldo atual dos produtos")}${stat("Valor vendido",!attributionUnavailable&&totals.valueComplete?money(totals.value):"—","Vendas atribuídas por item")}${stat("Custo",!attributionUnavailable&&totals.costComplete?money(totals.cost):"—","Custo registrado na venda")}${stat("Comissão",!attributionUnavailable&&totals.commissionComplete?money(totals.commission):"—","Comissão atribuída aos itens")}${stat("Líquido",!attributionUnavailable&&totals.netComplete?money(totals.net):"—","Venda − custo − comissão")}</div>${attributionUnavailable?'<div class="notice" style="margin-bottom:14px">O histórico de vendas ainda não informa o investidor de cada item. Por isso, o faturamento e o líquido não serão estimados até o banco retornar essa informação.</div>':""}${incomplete?'<div class="notice" style="margin-bottom:14px">Algumas vendas ainda não trazem custo ou comissão separados por produto. Esses valores ficam como indisponíveis para evitar um cálculo incorreto. O banco precisa retornar o investidor, o custo e a comissão em cada item vendido.</div>':""}<section class="panel"><div class="panel-head"><h2>Produtos ${selectedInvestorId==="all"?"de todos os investidores":"do investidor selecionado"}</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Investidor</th><th>Produto</th><th>Estoque</th><th>Preço de venda</th><th>Custo atual</th></tr></thead><tbody>${productRows||'<tr><td colspan="5" class="empty">Nenhum produto vinculado ao filtro selecionado.</td></tr>'}</tbody></table></div></div></section><section class="panel" style="margin-top:14px"><div class="panel-head"><h2>Vendas dos produtos ${selectedInvestorId==="all"?"de todos os investidores":"do investidor selecionado"}</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Investidor</th><th>Venda</th><th>Data</th><th>Produto</th><th>Venda</th><th>Custo</th><th>Comissão</th><th>Líquido</th></tr></thead><tbody>${saleRows||'<tr><td colspan="8" class="empty">Nenhuma venda com identificação de produto/investidor foi retornada pelo banco.</td></tr>'}</tbody></table></div></div></section>${createForm}`;
    document.getElementById("investor-view-select")?.addEventListener("change",event=>{location.hash=event.target.value==="all"?"#investidores":`#investidores?investor=${encodeURIComponent(event.target.value)}`;});
    document.getElementById("investor-form")?.addEventListener("submit", async event=>{
      event.preventDefault();
      const form=event.currentTarget, fd=new FormData(form), button=form.querySelector("button");
      button.disabled=true;
      let createdInvestorId=null, invitationSent=false;
      try {
        const name=String(fd.get("name")||"").trim(), email=String(fd.get("email")||"").trim().toLowerCase();
        if(name.length<2||!email)throw new Error("Informe nome completo e e-mail.");
        const existingInvestor=await supabase.from("investors").select("id").eq("email",email).maybeSingle();
        if(existingInvestor.error)throw existingInvestor.error;
        if(existingInvestor.data)throw new Error("Já existe um investidor cadastrado com este e-mail.");
        const existingProfile=await supabase.from("profiles").select("id,permissions,role").eq("email",email).maybeSingle();
        if(existingProfile.error)throw existingProfile.error;
        const profileId=existingProfile.data?.id||null;
        const inserted=await query(supabase.from("investors").insert({name,email,profile_id:profileId,share_percent:0,capital_investido:0,active:true}).select("id").single());
        createdInvestorId=inserted.id;
        if(profileId){
          const permissions={...(existingProfile.data.permissions||{}),"dashboard.read":true,"investors.read":true};
          await query(supabase.from("profiles").update({permissions}).eq("id",profileId));
        } else {
          await inviteUser(fd); invitationSent=true;
          const invitedProfile=await supabase.from("profiles").select("id").eq("email",email).maybeSingle();
          if(invitedProfile.error)throw invitedProfile.error;
          if(invitedProfile.data?.id)await query(supabase.from("investors").update({profile_id:invitedProfile.data.id}).eq("id",createdInvestorId));
        }
        toast(profileId?"Investidor vinculado à conta existente. O perfil original foi preservado.":"Investidor cadastrado e convite enviado.");
        await renderInvestors();
      } catch(error) {
        if(createdInvestorId&&!invitationSent){try{await query(supabase.from("investors").delete().eq("id",createdInvestorId));}catch(cleanupError){console.error("Investor rollback:",cleanupError);}}
        toast(friendlyError(error),true);
      } finally {button.disabled=false;}
    });
  }

      function routeChanged() {
        const route = (location.hash.replace(/^#/, "").split("?")[0]) || roleHome().slice(1);
        return renderRoute(route);
      }
    
      async function init() {
        if (!config.supabaseUrl || !config.supabaseAnonKey) return configScreen();
        if (!supabaseJs?.createClient) throw new Error("Biblioteca Supabase JS não carregou. Verifique a conexão e tente novamente.");
        supabase = supabaseJs.createClient(config.supabaseUrl, config.supabaseAnonKey);
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          await loadIdentity();
          await startRealtime();
        }
        routeChanged();
      }
    
      window.addEventListener("hashchange", routeChanged);
      init().catch((error) => {
        console.error(error);
        app.innerHTML = `<main class="login-box-wrap"><div class="notice error">Não foi possível iniciar o sistema: ${esc(friendlyError(error))}</div></main>`;
      });
    })();

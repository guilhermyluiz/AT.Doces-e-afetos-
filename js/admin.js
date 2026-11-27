
const client = window.supabaseClient;

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");

const loginMessage = document.getElementById("loginMessage");
const formMessage = document.getElementById("formMessage");

const loginForm = document.getElementById("loginForm");
const productForm = document.getElementById("productForm");
const productList = document.getElementById("adminProductsList");

let produtosAdmin = [];
let salvando = false;

function msg(el, texto = "", tipo = "") {
    if (!el) return;

    el.textContent = texto;
    el.className = "message" + (tipo ? " " + tipo : "");
}

function esc(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[c]));
}

function money(valor) {
    if (valor === null || valor === undefined || valor === "") {
        return "Consulte o preço";
    }

    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function precoTexto(p) {
    if (p.price === null || p.price === undefined) {
        return "Consulte o preço";
    }

    return (p.price_from ? "A partir de " : "") +
        money(p.price) +
        (p.price_unit ? " " + p.price_unit : "");
}

function mostrarLogin() {
    loginView.hidden = false;
    dashboardView.hidden = true;
}

function mostrarPainel() {
    loginView.hidden = true;
    dashboardView.hidden = false;
}

// =====================================
// VERIFICAR ACESSO DO ADMINISTRADOR
// =====================================

async function verificarAcesso() {
    if (!client) {
        mostrarLogin();

        msg(
            loginMessage,
            "Supabase não conectado. Confira o arquivo supabase-config.js.",
            "error"
        );

        return;
    }

    try {
        const { data, error } = await client.auth.getSession();

        if (error) throw error;

        if (!data.session) {
            mostrarLogin();
            return;
        }

        const { data: userData, error: userError } =
            await client.auth.getUser();

        if (userError) throw userError;

        const user = userData.user;

        if (user?.app_metadata?.role !== "admin") {
            await client.auth.signOut();

            mostrarLogin();

            msg(
                loginMessage,
                "Seu usuário não possui permissão de administrador.",
                "error"
            );

            return;
        }

        mostrarPainel();
        await carregarLista();

    } catch (error) {
        console.error("Erro ao verificar acesso:", error);

        mostrarLogin();

        msg(
            loginMessage,
            "Não foi possível verificar seu acesso. Tente novamente.",
            "error"
        );
    }
}

// =====================================
// LOGIN
// =====================================

loginForm.addEventListener("submit", async e => {
    e.preventDefault();

    if (!client) {
        msg(loginMessage, "Supabase não está conectado.", "error");
        return;
    }

    const botao = loginForm.querySelector('[type="submit"]');

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    botao.disabled = true;
    msg(loginMessage, "Verificando acesso...");

    try {
        const { error } = await client.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        await verificarAcesso();

    } catch (error) {
        console.error("Erro no login:", error);

        msg(
            loginMessage,
            "Não foi possível entrar. Confira seu e-mail e sua senha.",
            "error"
        );

    } finally {
        botao.disabled = false;
    }
});

// =====================================
// SAIR
// =====================================

document.getElementById("logoutBtn").addEventListener("click", async () => {
    try {
        const { error } = await client.auth.signOut();

        if (error) throw error;

        mostrarLogin();
        loginForm.reset();

        msg(loginMessage, "Você saiu do painel.", "success");

    } catch (error) {
        alert("Erro ao sair: " + error.message);
    }
});

// =====================================
// LIMPAR FORMULÁRIO
// =====================================

function limpar() {
    productForm.reset();

    document.getElementById("productId").value = "";
    document.getElementById("productActive").checked = true;
    document.getElementById("productPriceFrom").checked = false;

    document.getElementById("formTitle").textContent =
        "Adicionar produto";

    document.getElementById("cancelEditBtn").hidden = true;

    msg(formMessage, "");
}

document.getElementById("cancelEditBtn")
    .addEventListener("click", limpar);

// =====================================
// CARREGAR PRODUTOS
// =====================================

async function carregarLista() {
    productList.innerHTML = "<p>Carregando produtos...</p>";

    try {
        const { data, error } = await client
            .from("produtos")
            .select("*")
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true });

        if (error) throw error;

        produtosAdmin = data || [];

        document.getElementById("productCount").textContent =
            `${produtosAdmin.length} produto(s)`;

        if (!produtosAdmin.length) {
            productList.innerHTML =
                "<p>Nenhum produto cadastrado.</p>";
            return;
        }

        productList.innerHTML = produtosAdmin.map(p => `
            <article class="admin-product">

                <img
                    src="${esc(p.image_url || "")}"
                    alt="${esc(p.name)}"
                    loading="lazy"
                    onerror="this.style.display='none'"
                >

                <div>
                    <h3>${esc(p.name)}</h3>

                    <p>${esc(p.description || "")}</p>

                    <p class="price">
                        ${esc(precoTexto(p))}
                    </p>

                    ${p.active
                        ? '<span class="status-visible">Visível na loja</span>'
                        : '<span class="status-hidden">Oculto na loja</span>'
                    }
                </div>

                <div class="product-actions">
                    <button
                        class="small-btn"
                        type="button"
                        data-edit="${esc(p.id)}"
                    >
                        Editar
                    </button>

                    <button
                        class="small-btn delete"
                        type="button"
                        data-delete="${esc(p.id)}"
                    >
                        Excluir
                    </button>
                </div>

            </article>
        `).join("");

        productList.querySelectorAll("[data-edit]").forEach(botao => {
            botao.addEventListener("click", () => {
                editar(botao.dataset.edit);
            });
        });

        productList.querySelectorAll("[data-delete]").forEach(botao => {
            botao.addEventListener("click", () => {
                excluir(botao.dataset.delete);
            });
        });

    } catch (error) {
        console.error("Erro ao carregar produtos:", error);

        productList.innerHTML = `
            <p>Não foi possível carregar os produtos.</p>
            <button class="secondary-btn" id="retryProducts" type="button">
                Tentar novamente
            </button>
        `;

        document.getElementById("retryProducts")
            .addEventListener("click", carregarLista);
    }
}

// =====================================
// EDITAR PRODUTO
// =====================================

function editar(id) {
    const p = produtosAdmin.find(x => String(x.id) === String(id));

    if (!p) return;

    document.getElementById("productId").value = p.id;
    document.getElementById("productName").value = p.name || "";

    document.getElementById("productDescription").value =
        p.description || "";

    document.getElementById("productPrice").value =
        p.price ?? "";

    document.getElementById("productPriceUnit").value =
        p.price_unit || "";

    document.getElementById("productFlavors").value =
        Array.isArray(p.flavors) ? p.flavors.join(", ") : "";

    document.getElementById("productImageUrl").value =
        p.image_url || "";

    document.getElementById("productImage").value = "";

    document.getElementById("productPriceFrom").checked =
        !!p.price_from;

    document.getElementById("productActive").checked =
        !!p.active;

    document.getElementById("formTitle").textContent =
        "Editar produto";

    document.getElementById("cancelEditBtn").hidden = false;

    msg(formMessage, "Editando: " + p.name);

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// =====================================
// ENVIAR IMAGEM PARA O SUPABASE
// =====================================

async function upload(file) {
    if (!file) return null;

    const tiposPermitidos = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!tiposPermitidos.includes(file.type)) {
        throw new Error("Use uma imagem JPG, PNG ou WebP.");
    }

    if (file.size > 5 * 1024 * 1024) {
        throw new Error("A imagem deve ter no máximo 5 MB.");
    }

    const extensoes = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
    };

    const nomeArquivo =
        `${crypto.randomUUID()}.${extensoes[file.type]}`;

    const { error } = await client.storage
        .from("produtos")
        .upload(nomeArquivo, file, {
            contentType: file.type,
            upsert: false
        });

    if (error) throw error;

    const { data } = client.storage
        .from("produtos")
        .getPublicUrl(nomeArquivo);

    if (!data?.publicUrl) {
        throw new Error("Não foi possível obter o endereço da imagem.");
    }

    return data.publicUrl;
}

// =====================================
// CADASTRAR E ATUALIZAR PRODUTOS
// =====================================

productForm.addEventListener("submit", async e => {
    e.preventDefault();

    if (salvando) return;

    salvando = true;

    const botao = productForm.querySelector('[type="submit"]');

    botao.disabled = true;
    botao.textContent = "Salvando...";

    msg(formMessage, "Salvando produto...");

    try {
        const id = document.getElementById("productId").value;

        const nome = document.getElementById("productName")
            .value.trim();

        if (!nome) {
            throw new Error("Informe o nome do produto.");
        }

        const rawPrice = document.getElementById("productPrice").value;

        const price = rawPrice === "" ? null : Number(rawPrice);

        if (price !== null && (!Number.isFinite(price) || price < 0)) {
            throw new Error("Informe um preço válido.");
        }

        const file = document.getElementById("productImage")
            .files[0];

        let image = document.getElementById("productImageUrl")
            .value.trim();

        if (image) {
            let url;

            try {
                url = new URL(image);
            } catch {
                throw new Error("O link da imagem é inválido.");
            }

            if (!["http:", "https:"].includes(url.protocol)) {
                throw new Error("O link da imagem precisa começar com http ou https.");
            }
        }

        if (file) {
            image = await upload(file);
        }

        if (!image && id) {
            image = produtosAdmin.find(
                p => String(p.id) === String(id)
            )?.image_url || "";
        }

        if (!image) {
            throw new Error("Selecione uma foto ou informe o link da imagem.");
        }

        const dados = {
            name: nome,

            description: document.getElementById("productDescription")
                .value.trim(),

            price,

            price_unit: document.getElementById("productPriceUnit")
                .value.trim(),

            price_from: document.getElementById("productPriceFrom")
                .checked,

            flavors: document.getElementById("productFlavors")
                .value.split(",")
                .map(sabor => sabor.trim())
                .filter(Boolean),

            image_url: image,

            active: document.getElementById("productActive")
                .checked
        };

        let resultado;

        if (id) {
            resultado = await client
                .from("produtos")
                .update(dados)
                .eq("id", id);
        } else {
            resultado = await client
                .from("produtos")
                .insert(dados);
        }

        if (resultado.error) throw resultado.error;

        limpar();

        msg(
            formMessage,
            id
                ? "Produto atualizado com sucesso!"
                : "Produto cadastrado com sucesso!",
            "success"
        );

        await carregarLista();

    } catch (error) {
        console.error("Erro ao salvar produto:", error);

        msg(
            formMessage,
            error.message || "Não foi possível salvar o produto.",
            "error"
        );

    } finally {
        salvando = false;
        botao.disabled = false;
        botao.textContent = "Salvar produto";
    }
});

// =====================================
// EXCLUIR PRODUTO
// =====================================

async function excluir(id) {
    const p = produtosAdmin.find(x => String(x.id) === String(id));

    if (!p) return;

    const confirmar = confirm(
        `Deseja realmente excluir "${p.name}"?`
    );

    if (!confirmar) return;

    try {
        const { error } = await client
            .from("produtos")
            .delete()
            .eq("id", id);

        if (error) throw error;

        await carregarLista();

        msg(
            formMessage,
            "Produto excluído com sucesso!",
            "success"
        );

    } catch (error) {
        console.error("Erro ao excluir:", error);

        alert("Não foi possível excluir o produto: " + error.message);
    }
}

// =====================================
// INICIAR PAINEL
// =====================================

verificarAcesso();



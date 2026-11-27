
/* =========================================
   AT DOCES E AFETO
   PAINEL ADMINISTRATIVO
   Login, produtos, imagens e pedidos
========================================= */

const client = window.supabaseClient;

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const formMessage = document.getElementById("formMessage");

const produtoForm = document.getElementById("produtoForm");

let produtosAdmin = [];
let imagemAtual = null;

/* =========================================
   MENSAGENS
========================================= */

function mensagem(elemento, texto, erro = false) {
    if (!elemento) return;

    elemento.textContent = texto;
    elemento.style.color = erro ? "#A33B30" : "#497A43";
}

function moeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

/* =========================================
   VERIFICAR CONEXÃO
========================================= */

if (!client) {
    mensagem(
        loginMessage,
        "Erro de conexão. Confira o arquivo supabase-config.js.",
        true
    );
} else {

/* =========================================
   VERIFICAR ADMINISTRADOR
========================================= */

async function verificarAdministrador(usuario) {
    if (!usuario) {
        mostrarLogin();
        return;
    }

    const permissao = usuario.app_metadata?.role;

    if (permissao !== "admin") {
        await client.auth.signOut();

        mostrarLogin();

        mensagem(
            loginMessage,
            "Sua conta não possui permissão de administrador.",
            true
        );

        return;
    }

    await mostrarPainel();
}

/* =========================================
   MOSTRAR TELAS
========================================= */

function mostrarLogin() {
    loginView.hidden = false;
    dashboardView.hidden = true;
}

async function mostrarPainel() {
    loginView.hidden = true;
    dashboardView.hidden = false;

    await carregarProdutosAdmin();
    await carregarPedidos();
}

/* =========================================
   LOGIN
========================================= */

loginForm.addEventListener("submit", async function(evento) {
    evento.preventDefault();

    const email = document.getElementById("emailLogin").value.trim();
    const senha = document.getElementById("senhaLogin").value;

    const botao = document.getElementById("botaoLogin");

    botao.disabled = true;
    botao.textContent = "Entrando...";

    mensagem(loginMessage, "Verificando acesso...");

    try {
        const { data, error } = await client.auth.signInWithPassword({
            email: email,
            password: senha
        });

        if (error) throw error;

        await verificarAdministrador(data.user);

    } catch (error) {
        console.error("Erro no login:", error);

        mensagem(
            loginMessage,
            error.message || "Não foi possível realizar o login.",
            true
        );

    } finally {
        botao.disabled = false;
        botao.textContent = "Entrar";
    }
});

/* =========================================
   VERIFICAR SESSÃO AO ABRIR
========================================= */

async function iniciarPainel() {
    mostrarLogin();

    try {
        const { data, error } = await client.auth.getSession();

        if (error) throw error;

        if (data.session) {
            await verificarAdministrador(data.session.user);
        }

    } catch (error) {
        console.error(error);

        mensagem(
            loginMessage,
            "Erro ao verificar sessão: " + error.message,
            true
        );
    }
}

/* =========================================
   SAIR
========================================= */

document.getElementById("botaoSair").addEventListener("click", async function() {
    const { error } = await client.auth.signOut();

    if (error) {
        mensagem(formMessage, error.message, true);
        return;
    }

    mostrarLogin();
    loginForm.reset();

    mensagem(loginMessage, "Você saiu do painel.");
});

/* =========================================
   CARREGAR PRODUTOS
========================================= */

async function carregarProdutosAdmin() {
    const lista = document.getElementById("listaAdminProdutos");

    lista.textContent = "Carregando produtos...";

    try {
        const { data, error } = await client
            .from("produtos")
            .select("*")
            .order("sort_order", { ascending: true });

        if (error) throw error;

        produtosAdmin = data || [];

        renderizarProdutosAdmin();

    } catch (error) {
        console.error(error);

        lista.textContent =
            "Erro ao carregar produtos: " + error.message;
    }
}

/* =========================================
   RENDERIZAR PRODUTOS
========================================= */

function renderizarProdutosAdmin() {
    const lista = document.getElementById("listaAdminProdutos");

    lista.innerHTML = "";

    if (!produtosAdmin.length) {
        lista.textContent = "Nenhum produto cadastrado.";
        return;
    }

    produtosAdmin.forEach(produto => {
        const card = document.createElement("article");
        card.className = "admin-produto";

        if (produto.image_url) {
            const imagem = document.createElement("img");

            imagem.src = produto.image_url;
            imagem.alt = produto.name || "Produto";

            card.appendChild(imagem);
        }

        const info = document.createElement("div");
        info.className = "admin-produto-info";

        const nome = document.createElement("strong");
        nome.textContent = produto.name || "";

        const preco = document.createElement("span");

        preco.textContent = produto.price === null
            ? "Preço sob consulta"
            : moeda(produto.price);

        const status = document.createElement("span");

        status.textContent = produto.active
            ? "Disponível"
            : "Indisponível";

        info.append(nome, preco, status);

        const acoes = document.createElement("div");
        acoes.className = "admin-produto-acoes";

        const editar = document.createElement("button");
        editar.type = "button";
        editar.textContent = "Editar";
        editar.addEventListener("click", () => editarProduto(produto.id));

        const ativar = document.createElement("button");
        ativar.type = "button";

        ativar.textContent = produto.active
            ? "Desativar"
            : "Ativar";

        ativar.addEventListener("click", () => alterarDisponibilidade(produto));

        const excluir = document.createElement("button");
        excluir.type = "button";
        excluir.textContent = "Excluir";
        excluir.addEventListener("click", () => excluirProduto(produto));

        acoes.append(editar, ativar, excluir);

        card.append(info, acoes);

        lista.appendChild(card);
    });
}

/* =========================================
   SALVAR PRODUTO
========================================= */

produtoForm.addEventListener("submit", async function(evento) {
    evento.preventDefault();

    const botao = document.getElementById("botaoSalvar");

    botao.disabled = true;
    botao.textContent = "Salvando...";

    try {
        const id = document.getElementById("produtoId").value;

        const nome = document.getElementById("nomeProduto").value.trim();

        const descricao = document.getElementById("descricaoProduto").value.trim();

        const precoTexto = document.getElementById("precoProduto").value;

        const preco = precoTexto === ""
            ? null
            : Number(precoTexto);

        const unidade = document.getElementById("unidadeProduto").value.trim();

        const ordem = Number(
            document.getElementById("ordemProduto").value || 1000
        );

        const sabores = document.getElementById("saboresProduto")
            .value
            .split("\n")
            .map(sabor => sabor.trim())
            .filter(Boolean);

        const ativo = document.getElementById("produtoAtivo").checked;

        const precoApartir = document.getElementById("precoApartir").checked;

        const arquivo = document.getElementById("imagemProduto").files[0];

        if (!nome) {
            throw new Error("Informe o nome do produto.");
        }

        if (preco !== null && (!Number.isFinite(preco) || preco < 0)) {
            throw new Error("Informe um preço válido.");
        }

        let imagem = imagemAtual;

        /* UPLOAD DA IMAGEM */

        if (arquivo) {
            if (arquivo.size > 5 * 1024 * 1024) {
                throw new Error("A imagem deve ter no máximo 5 MB.");
            }

            const tiposPermitidos = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (!tiposPermitidos.includes(arquivo.type)) {
                throw new Error("Use JPG, PNG ou WEBP.");
            }

            const extensao = arquivo.type === "image/jpeg"
                ? "jpg"
                : arquivo.type.split("/")[1];

            const nomeArquivo =
                `${crypto.randomUUID()}.${extensao}`;

            const { error: uploadError } = await client.storage
                .from("produtos")
                .upload(nomeArquivo, arquivo, {
                    cacheControl: "3600",
                    upsert: false,
                    contentType: arquivo.type
                });

            if (uploadError) throw uploadError;

            const { data: urlData } = client.storage
                .from("produtos")
                .getPublicUrl(nomeArquivo);

            imagem = urlData.publicUrl;
        }

        if (!imagem) {
            throw new Error("Selecione uma foto para o produto.");
        }

        const dados = {
            name: nome,
            description: descricao,
            price: preco,
            price_unit: unidade,
            price_from: precoApartir,
            flavors: sabores,
            image_url: imagem,
            active: ativo,
            sort_order: Number.isInteger(ordem) ? ordem : 1000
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

        mensagem(formMessage, "Produto salvo com sucesso!");

        limparFormulario();

        await carregarProdutosAdmin();

    } catch (error) {
        console.error(error);

        mensagem(
            formMessage,
            error.message || "Erro ao salvar produto.",
            true
        );

    } finally {
        botao.disabled = false;
        botao.textContent = "Salvar produto";
    }
});

/* =========================================
   EDITAR PRODUTO
========================================= */

function editarProduto(id) {
    const produto = produtosAdmin.find(item => item.id === id);

    if (!produto) return;

    document.getElementById("produtoId").value = produto.id;
    document.getElementById("nomeProduto").value = produto.name || "";
    document.getElementById("descricaoProduto").value = produto.description || "";
    document.getElementById("precoProduto").value = produto.price ?? "";
    document.getElementById("unidadeProduto").value = produto.price_unit || "";
    document.getElementById("ordemProduto").value = produto.sort_order ?? 1000;

    document.getElementById("precoApartir").checked = !!produto.price_from;
    document.getElementById("produtoAtivo").checked = !!produto.active;

    document.getElementById("saboresProduto").value =
        (produto.flavors || []).join("\n");

    document.getElementById("imagemProduto").value = "";

    imagemAtual = produto.image_url || null;

    const preview = document.getElementById("previewImagem");

    if (imagemAtual) {
        preview.src = imagemAtual;
        preview.hidden = false;
    } else {
        preview.hidden = true;
    }

    document.getElementById("tituloFormulario").textContent =
        "Editar produto";

    document.getElementById("botaoSalvar").textContent =
        "Salvar alterações";

    document.getElementById("botaoCancelar").hidden = false;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

/* =========================================
   LIMPAR FORMULÁRIO
========================================= */

function limparFormulario() {
    produtoForm.reset();

    document.getElementById("produtoId").value = "";

    document.getElementById("tituloFormulario").textContent =
        "Cadastrar produto";

    document.getElementById("botaoSalvar").textContent =
        "Salvar produto";

    document.getElementById("botaoCancelar").hidden = true;

    const preview = document.getElementById("previewImagem");

    preview.src = "";
    preview.hidden = true;

    imagemAtual = null;
}

document.getElementById("botaoCancelar").addEventListener(
    "click",
    limparFormulario
);

/* =========================================
   PRÉVIA DA IMAGEM
========================================= */

document.getElementById("imagemProduto").addEventListener("change", function() {
    const arquivo = this.files[0];

    const preview = document.getElementById("previewImagem");

    if (!arquivo) return;

    if (arquivo.size > 5 * 1024 * 1024) {
        mensagem(formMessage, "A imagem deve ter no máximo 5 MB.", true);

        this.value = "";
        preview.hidden = true;

        return;
    }

    preview.src = URL.createObjectURL(arquivo);
    preview.hidden = false;
});

/* =========================================
   ATIVAR / DESATIVAR PRODUTO
========================================= */

async function alterarDisponibilidade(produto) {
    const { error } = await client
        .from("produtos")
        .update({
            active: !produto.active
        })
        .eq("id", produto.id);

    if (error) {
        mensagem(formMessage, error.message, true);
        return;
    }

    await carregarProdutosAdmin();
}

/* =========================================
   EXCLUIR PRODUTO
========================================= */

async function excluirProduto(produto) {
    const confirmar = confirm(
        `Deseja realmente excluir "${produto.name}"?`
    );

    if (!confirmar) return;

    const { error } = await client
        .from("produtos")
        .delete()
        .eq("id", produto.id);

    if (error) {
        mensagem(formMessage, error.message, true);
        return;
    }

    mensagem(formMessage, "Produto excluído com sucesso!");

    await carregarProdutosAdmin();
}

/* =========================================
   CARREGAR PEDIDOS
========================================= */

async function carregarPedidos() {
    const lista = document.getElementById("listaPedidos");

    lista.textContent = "Carregando pedidos...";

    try {
        const { data, error } = await client
            .from("pedidos")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(50);

        if (error) throw error;

        lista.innerHTML = "";

        if (!data || data.length === 0) {
            lista.textContent = "Nenhum pedido recebido ainda.";
            return;
        }

        data.forEach(pedido => {
            const card = document.createElement("article");
            card.className = "admin-pedido";

            const titulo = document.createElement("strong");

            titulo.textContent =
                pedido.customer_name || "Cliente não informado";

            const dataPedido = pedido.created_at
                ? new Date(pedido.created_at).toLocaleString("pt-BR")
                : "";

            const informacoes = document.createElement("p");

            informacoes.textContent =
                `Data: ${dataPedido} | Pagamento: ${pedido.payment_method || "Não informado"} | Total: ${moeda(pedido.total)}`;

            let itensPedido = pedido.items || [];

            if (typeof itensPedido === "string") {
                try {
                    itensPedido = JSON.parse(itensPedido);
                } catch {
                    itensPedido = [];
                }
            }

            const itens = document.createElement("p");

            itens.textContent = Array.isArray(itensPedido)
                ? itensPedido.map(item =>
                    `${item.quantity || item.quantidade || 1}x ${item.name || item.nome || "Produto"}`
                ).join(" • ")
                : "Itens não disponíveis";

            const status = document.createElement("span");

            status.textContent =
                `Status: ${pedido.status || "novo"}`;

            const select = document.createElement("select");

            ["novo", "em preparo", "concluído", "cancelado"].forEach(valor => {
                const option = document.createElement("option");

                option.value = valor;
                option.textContent = valor;

                option.selected = (pedido.status || "novo") === valor;

                select.appendChild(option);
            });

            select.addEventListener("change", async function() {
                const { error: updateError } = await client
                    .from("pedidos")
                    .update({
                        status: select.value
                    })
                    .eq("id", pedido.id);

                if (updateError) {
                    alert("Não foi possível atualizar o pedido.");

                    select.value = pedido.status || "novo";

                    return;
                }

                pedido.status = select.value;

                status.textContent =
                    `Status: ${pedido.status}`;
            });

            card.append(titulo, informacoes, itens, status, select);

            lista.appendChild(card);
        });

    } catch (error) {
        console.error(error);

        lista.textContent =
            "Erro ao carregar pedidos: " + error.message;
    }
}

/* =========================================
   ATUALIZAR LISTAS
========================================= */

document.getElementById("botaoAtualizar").addEventListener("click", async function() {
    await carregarProdutosAdmin();
    await carregarPedidos();
});

/* =========================================
   MONITORAR SESSÃO
========================================= */

client.auth.onAuthStateChange((evento, sessao) => {
    if (evento === "SIGNED_OUT") {
        mostrarLogin();
    }
});

/* =========================================
   INICIAR PAINEL
========================================= */

iniciarPainel();

} // FIM DA VERIFICAÇÃO DO SUPABASE


/* =========================================
   AT DOCES E AFETO
   PAINEL ADMINISTRATIVO
   Dashboard, produtos e pedidos
========================================= */

const client = window.supabaseClient;

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const formMessage = document.getElementById("formMessage");

const produtoForm = document.getElementById("produtoForm");

let produtosAdmin = [];
let pedidosAdmin = [];
let imagemAtual = null;


/* =========================================
   MENSAGENS
========================================= */

function mensagem(elemento, texto, erro = false) {

    if (!elemento) return;

    elemento.textContent = texto;

    elemento.style.color = erro
        ? "#A33B30"
        : "#497A43";
}


function moeda(valor) {

    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });

}


function normalizarStatus(status) {

    return String(status || "novo")
        .trim()
        .toLowerCase();

}


function escaparTexto(valor) {

    return String(valor ?? "");

}


/* =========================================
   DATA ATUAL
========================================= */

function atualizarData() {

    const elemento = document.getElementById("dataAtual");

    if (!elemento) return;

    elemento.textContent = new Date().toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric"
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

    atualizarData();

    await Promise.all([
        carregarProdutosAdmin(),
        carregarPedidos()
    ]);

}


/* =========================================
   LOGIN
========================================= */

loginForm.addEventListener("submit", async function(evento) {

    evento.preventDefault();

    const email = document.getElementById("emailLogin")
        .value.trim();

    const senha = document.getElementById("senhaLogin")
        .value;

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

        botao.textContent = "Entrar no painel";

    }

});


/* =========================================
   VERIFICAR SESSÃO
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

document.getElementById("botaoSair")
    .addEventListener("click", async function() {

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

        atualizarIndicadores();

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

    const busca = document.getElementById("buscaProdutos")
        .value.trim().toLowerCase();

    const filtro = document.getElementById("filtroProdutos").value;

    lista.innerHTML = "";

    let filtrados = produtosAdmin.filter(produto => {

        const nome = escaparTexto(produto.name).toLowerCase();

        const combinaBusca = nome.includes(busca);

        let combinaFiltro = true;

        if (filtro === "ativos") {

            combinaFiltro = !!produto.active;

        } else if (filtro === "inativos") {

            combinaFiltro = !produto.active;

        }

        return combinaBusca && combinaFiltro;

    });

    document.getElementById("contadorProdutos").textContent =
        `${filtrados.length} produto(s)`;

    if (!filtrados.length) {

        lista.textContent = produtosAdmin.length
            ? "Nenhum produto encontrado com esses filtros."
            : "Nenhum produto cadastrado.";

        return;
    }

    filtrados.forEach(produto => {

        const card = document.createElement("article");

        card.className = "admin-produto";


        /* IMAGEM */

        const imagem = document.createElement("img");

        imagem.src = produto.image_url || "";

        imagem.alt = produto.name || "Produto";

        imagem.loading = "lazy";

        imagem.onerror = function() {

            this.style.display = "none";

        };


        /* INFORMAÇÕES */

        const info = document.createElement("div");

        info.className = "admin-produto-info";

        const nome = document.createElement("strong");

        nome.textContent = produto.name || "";


        const preco = document.createElement("span");

        preco.textContent = produto.price === null
            ? "Preço sob consulta"
            : moeda(produto.price);


        const status = document.createElement("span");

        status.className = produto.active
            ? "status-produto"
            : "status-produto inativo";

        status.textContent = produto.active
            ? "Disponível"
            : "Indisponível";

        info.append(nome, preco, status);


        /* AÇÕES */

        const acoes = document.createElement("div");

        acoes.className = "admin-produto-acoes";


        const editar = document.createElement("button");

        editar.type = "button";

        editar.textContent = "Editar";

        editar.addEventListener("click", () => {

            editarProduto(produto.id);

        });


        const ativar = document.createElement("button");

        ativar.type = "button";

        ativar.textContent = produto.active
            ? "Desativar"
            : "Ativar";

        ativar.addEventListener("click", () => {

            alterarDisponibilidade(produto);

        });


        const excluir = document.createElement("button");

        excluir.type = "button";

        excluir.className = "acao-excluir";

        excluir.textContent = "Excluir";

        excluir.addEventListener("click", () => {

            excluirProduto(produto);

        });


        acoes.append(editar, ativar, excluir);

        card.append(imagem, info, acoes);

        lista.appendChild(card);

    });

}


/* =========================================
   BUSCA E FILTRO DE PRODUTOS
========================================= */

document.getElementById("buscaProdutos")
    .addEventListener("input", renderizarProdutosAdmin);

document.getElementById("filtroProdutos")
    .addEventListener("change", renderizarProdutosAdmin);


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

        const nome = document.getElementById("nomeProduto")
            .value.trim();

        const descricao = document.getElementById("descricaoProduto")
            .value.trim();

        const precoTexto = document.getElementById("precoProduto").value;

        const preco = precoTexto === ""
            ? null
            : Number(precoTexto);

        const unidade = document.getElementById("unidadeProduto")
            .value.trim();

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


        /* VALIDAÇÕES */

        if (!nome) {

            throw new Error("Informe o nome do produto.");

        }

        if (preco !== null && (!Number.isFinite(preco) || preco < 0)) {

            throw new Error("Informe um preço válido.");

        }

        if (!Number.isInteger(ordem)) {

            throw new Error("Informe uma ordem válida.");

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


        /* DADOS DO PRODUTO */

        const dados = {

            name: nome,

            description: descricao,

            price: preco,

            price_unit: unidade,

            price_from: precoApartir,

            flavors: sabores,

            image_url: imagem,

            active: ativo,

            sort_order: ordem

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

    document.getElementById("nomeProduto").value =
        produto.name || "";

    document.getElementById("descricaoProduto").value =
        produto.description || "";

    document.getElementById("precoProduto").value =
        produto.price ?? "";

    document.getElementById("unidadeProduto").value =
        produto.price_unit || "";

    document.getElementById("ordemProduto").value =
        produto.sort_order ?? 1000;

    document.getElementById("precoApartir").checked =
        !!produto.price_from;

    document.getElementById("produtoAtivo").checked =
        !!produto.active;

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

    document.getElementById("cadastro").scrollIntoView({

        behavior: "smooth",

        block: "start"

    });

}


/* =========================================
   LIMPAR FORMULÁRIO
========================================= */

function limparFormulario() {

    produtoForm.reset();

    document.getElementById("produtoId").value = "";

    document.getElementById("ordemProduto").value = 1000;

    document.getElementById("produtoAtivo").checked = true;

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


document.getElementById("botaoCancelar")
    .addEventListener("click", limparFormulario);


/* =========================================
   PRÉVIA DA IMAGEM
========================================= */

document.getElementById("imagemProduto")
    .addEventListener("change", function() {

        const arquivo = this.files[0];

        const preview = document.getElementById("previewImagem");

        if (!arquivo) return;

        if (arquivo.size > 5 * 1024 * 1024) {

            mensagem(
                formMessage,
                "A imagem deve ter no máximo 5 MB.",
                true
            );

            this.value = "";

            preview.hidden = true;

            return;

        }

        const tiposPermitidos = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!tiposPermitidos.includes(arquivo.type)) {

            mensagem(
                formMessage,
                "Use JPG, PNG ou WEBP.",
                true
            );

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

    const novoEstado = !produto.active;

    try {

        const { error } = await client
            .from("produtos")
            .update({

                active: novoEstado

            })
            .eq("id", produto.id);

        if (error) throw error;

        mensagem(
            formMessage,
            novoEstado
                ? "Produto ativado com sucesso!"
                : "Produto desativado com sucesso!"
        );

        await carregarProdutosAdmin();

    } catch (error) {

        mensagem(formMessage, error.message, true);

    }

}


/* =========================================
   EXCLUIR PRODUTO
========================================= */

async function excluirProduto(produto) {

    const confirmar = confirm(
        `Deseja realmente excluir "${produto.name}"?`
    );

    if (!confirmar) return;

    try {

        const { error } = await client
            .from("produtos")
            .delete()
            .eq("id", produto.id);

        if (error) throw error;

        mensagem(formMessage, "Produto excluído com sucesso!");

        await carregarProdutosAdmin();

    } catch (error) {

        mensagem(formMessage, error.message, true);

    }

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

        pedidosAdmin = data || [];

        renderizarPedidos();

        atualizarIndicadores();

        renderizarGrafico();

    } catch (error) {

        console.error(error);

        lista.textContent =
            "Erro ao carregar pedidos: " + error.message;

    }

}


/* =========================================
   RENDERIZAR PEDIDOS
========================================= */

function renderizarPedidos() {

    const lista = document.getElementById("listaPedidos");

    const busca = document.getElementById("buscaPedidos")
        .value.trim().toLowerCase();

    const filtro = document.getElementById("filtroPedidos").value;

    lista.innerHTML = "";

    const filtrados = pedidosAdmin.filter(pedido => {

        const cliente = escaparTexto(
            pedido.customer_name
        ).toLowerCase();

        const status = normalizarStatus(pedido.status);

        const combinaBusca = cliente.includes(busca);

        const combinaFiltro =
            filtro === "todos" || status === filtro;

        return combinaBusca && combinaFiltro;

    });

    document.getElementById("contadorPedidos").textContent =
        `${filtrados.length} pedido(s)`;

    if (!filtrados.length) {

        lista.textContent = pedidosAdmin.length
            ? "Nenhum pedido encontrado com esses filtros."
            : "Nenhum pedido recebido ainda.";

        return;

    }


    filtrados.forEach(pedido => {

        const card = document.createElement("article");

        card.className = "admin-pedido";


        /* TOPO */

        const topo = document.createElement("div");

        topo.className = "pedido-topo";

        const titulo = document.createElement("strong");

        titulo.textContent =
            pedido.customer_name || "Cliente não informado";


        const status = document.createElement("span");

        status.className = "pedido-status";

        status.textContent =
            pedido.status || "novo";


        topo.append(titulo, status);


        /* DATA E PAGAMENTO */

        const dataPedido = pedido.created_at
            ? new Date(pedido.created_at).toLocaleString("pt-BR")
            : "Data não informada";

        const informacoes = document.createElement("p");

        informacoes.textContent =
            `Data: ${dataPedido} | Pagamento: ${pedido.payment_method || "Não informado"} | Total: ${moeda(pedido.total)}`;


        /* ITENS */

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


        /* CONTROLES */

        const controles = document.createElement("div");

        controles.className = "pedido-controles";

        const textoControle = document.createElement("small");

        textoControle.textContent = "Atualizar situação:";


        const select = document.createElement("select");

        const statusPermitidos = [
            "novo",
            "em preparo",
            "concluído",
            "cancelado"
        ];

        const statusAtual = normalizarStatus(pedido.status);

        if (!statusPermitidos.includes(statusAtual)) {

            const opcaoAtual = document.createElement("option");

            opcaoAtual.value = statusAtual;

            opcaoAtual.textContent = pedido.status;

            select.appendChild(opcaoAtual);

        }

        statusPermitidos.forEach(valor => {

            const option = document.createElement("option");

            option.value = valor;

            option.textContent = valor;

            option.selected = statusAtual === valor;

            select.appendChild(option);

        });


        select.addEventListener("change", async function() {

            const valorAnterior = pedido.status || "novo";

            const novoStatus = select.value;

            select.disabled = true;

            try {

                const { error } = await client
                    .from("pedidos")
                    .update({

                        status: novoStatus

                    })
                    .eq("id", pedido.id);

                if (error) throw error;

                pedido.status = novoStatus;

                renderizarPedidos();

                atualizarIndicadores();

                renderizarGrafico();

            } catch (error) {

                console.error(error);

                alert(
                    "Não foi possível atualizar o pedido: " +
                    error.message
                );

                select.value = valorAnterior;

                select.disabled = false;

            }

        });


        controles.append(textoControle, select);

        card.append(
            topo,
            informacoes,
            itens,
            controles
        );

        lista.appendChild(card);

    });

}


/* =========================================
   BUSCA E FILTRO DE PEDIDOS
========================================= */

document.getElementById("buscaPedidos")
    .addEventListener("input", renderizarPedidos);

document.getElementById("filtroPedidos")
    .addEventListener("change", renderizarPedidos);


/* =========================================
   ATUALIZAR INDICADORES
========================================= */

function atualizarIndicadores() {

    const totalProdutos = produtosAdmin.length;

    const ativos = produtosAdmin.filter(
        produto => produto.active
    ).length;


    const totalPedidos = pedidosAdmin.length;

    const novos = pedidosAdmin.filter(
        pedido => normalizarStatus(pedido.status) === "novo"
    ).length;

    const preparo = pedidosAdmin.filter(
        pedido => normalizarStatus(pedido.status) === "em preparo"
    ).length;

    const concluidos = pedidosAdmin.filter(
        pedido => normalizarStatus(pedido.status) === "concluído"
    ).length;

    const cancelados = pedidosAdmin.filter(
        pedido => normalizarStatus(pedido.status) === "cancelado"
    ).length;


    const valorTotal = pedidosAdmin.reduce((total, pedido) => {

        if (normalizarStatus(pedido.status) === "cancelado") {

            return total;

        }

        return total + Number(pedido.total || 0);

    }, 0);


    document.getElementById("totalProdutos").textContent =
        totalProdutos;

    document.getElementById("produtosAtivos").textContent =
        ativos;

    document.getElementById("totalPedidos").textContent =
        totalPedidos;

    document.getElementById("pedidosNovos").textContent =
        novos;

    document.getElementById("valorPedidos").textContent =
        moeda(valorTotal);


    document.getElementById("resumoNovos").textContent =
        novos;

    document.getElementById("resumoPreparo").textContent =
        preparo;

    document.getElementById("resumoConcluidos").textContent =
        concluidos;

    document.getElementById("resumoCancelados").textContent =
        cancelados;

}


/* =========================================
   GRÁFICO DOS ÚLTIMOS 7 DIAS
========================================= */

function renderizarGrafico() {

    const grafico = document.getElementById("graficoPedidos");

    grafico.innerHTML = "";

    const dias = [];

    const hoje = new Date();

    for (let i = 6; i >= 0; i--) {

        const data = new Date(hoje);

        data.setHours(0, 0, 0, 0);

        data.setDate(data.getDate() - i);

        dias.push({

            data,

            quantidade: 0,

            nome: data.toLocaleDateString("pt-BR", {
                weekday: "short"
            }).replace(".", "")

        });

    }


    pedidosAdmin.forEach(pedido => {

        if (!pedido.created_at) return;

        const dataPedido = new Date(pedido.created_at);

        const diaEncontrado = dias.find(dia => {

            return dia.data.toDateString() ===
                dataPedido.toDateString();

        });

        if (diaEncontrado) {

            diaEncontrado.quantidade++;

        }

    });


    const maiorQuantidade = Math.max(
        ...dias.map(dia => dia.quantidade),
        1
    );


    dias.forEach(dia => {

        const coluna = document.createElement("div");

        coluna.className = "grafico-coluna";


        const valor = document.createElement("span");

        valor.className = "grafico-valor";

        valor.textContent = dia.quantidade;


        const area = document.createElement("div");

        area.className = "grafico-barra-area";


        const barra = document.createElement("div");

        barra.className = "grafico-barra";

        const altura = dia.quantidade === 0
            ? 4
            : Math.max(
                8,
                (dia.quantidade / maiorQuantidade) * 125
            );

        barra.style.height = `${altura}px`;

        barra.title = `${dia.quantidade} pedido(s)`;


        const nomeDia = document.createElement("span");

        nomeDia.className = "grafico-dia";

        nomeDia.textContent = dia.nome;


        area.appendChild(barra);

        coluna.append(
            valor,
            area,
            nomeDia
        );

        grafico.appendChild(coluna);

    });

}


/* =========================================
   ATUALIZAR LISTAS
========================================= */

document.getElementById("botaoAtualizar")
    .addEventListener("click", async function() {

        const botao = this;

        botao.disabled = true;

        botao.textContent = "Atualizando...";

        try {

            await Promise.all([
                carregarProdutosAdmin(),
                carregarPedidos()
            ]);

            atualizarData();

        } finally {

            botao.disabled = false;

            botao.textContent = "↻ Atualizar";

        }

    });


/* =========================================
   MENU LATERAL
========================================= */

document.querySelectorAll(".nav-link").forEach(link => {

    link.addEventListener("click", function() {

        document.querySelectorAll(".nav-link")
            .forEach(item => item.classList.remove("active"));

        this.classList.add("active");

    });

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

atualizarData();

iniciarPainel();

} // FIM DA VERIFICAÇÃO DO SUPABASE

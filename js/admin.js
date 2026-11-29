/* =========================================
   AT DOCES E AFETO
   PAINEL ADMINISTRATIVO
   Login, produtos, personalizações,
   pedidos e financeiro
========================================= */

"use strict";

/* =========================================
   CONFIGURAÇÕES
========================================= */

const client = window.supabaseClient;

const elemento = id => document.getElementById(id);

let produtosAdmin = [];
let pedidosAdmin = [];
let movimentacoesFinanceiras = [];
let imagemAtual = null;

let personalizacoesAdmin = [];


/* =========================================
   FUNÇÕES GERAIS
========================================= */

function mensagem(el, texto, erro = false) {
    if (!el) return;

    el.textContent = texto;
    el.style.color = erro ? "#A33B30" : "#497A43";
}

function moeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

function normalizarStatus(status) {
    return String(status || "novo")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function dataLocalISO(data = new Date()) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function atualizarData() {
    const campo = elemento("dataAtual");
    if (!campo) return;

    campo.textContent = new Date().toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
}

function formatarData(data) {
    if (!data) return "Data não informada";

    const partes = String(data).slice(0, 10).split("-");

    if (partes.length !== 3) return data;

    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function criarBotao(texto, classe, acao) {
    const botao = document.createElement("button");

    botao.type = "button";
    botao.textContent = texto;

    if (classe) botao.className = classe;

    botao.addEventListener("click", acao);

    return botao;
}


/* =========================================
   PERSONALIZAÇÕES — CONFIGURAÇÃO
========================================= */

function configurarPersonalizacoes() {
    const tipo = elemento("novaOpcaoTipo");
    const botaoAdicionar = elemento("adicionarPersonalizacao");

    if (tipo) {
        tipo.addEventListener("change", atualizarCampoValores);
        atualizarCampoValores();
    }

    if (botaoAdicionar) {
        botaoAdicionar.addEventListener(
            "click",
            adicionarPersonalizacao
        );
    }

    renderizarPersonalizacoesAdmin();
}


/* =========================================
   PERSONALIZAÇÕES — MOSTRAR/ESCONDER
========================================= */

function atualizarCampoValores() {
    const tipo = elemento("novaOpcaoTipo");
    const campo = elemento("campoValoresOpcao");

    if (!tipo || !campo) return;

    campo.hidden = tipo.value !== "select";
}


/* =========================================
   PERSONALIZAÇÕES — ADICIONAR
========================================= */

function adicionarPersonalizacao() {
    const nome = elemento("novaOpcaoNome");
    const tipo = elemento("novaOpcaoTipo");
    const valores = elemento("novaOpcaoValores");
    const obrigatoria = elemento("novaOpcaoObrigatoria");

    if (!nome || !tipo || !valores || !obrigatoria) return;

    const nomeOpcao = nome.value.trim();
    const tipoOpcao = tipo.value;

    if (!nomeOpcao) {
        alert("Informe o nome da personalização.");
        nome.focus();
        return;
    }

    if (personalizacoesAdmin.some(item =>
        item.nome.toLowerCase() === nomeOpcao.toLowerCase()
    )) {
        alert("Já existe uma personalização com esse nome.");
        nome.focus();
        return;
    }

    let opcoes = [];

    if (tipoOpcao === "select") {
        const linhas = valores.value
            .split("\n")
            .map(linha => linha.trim())
            .filter(Boolean);

        if (!linhas.length) {
            alert("Informe pelo menos uma opção.");
            valores.focus();
            return;
        }

        opcoes = linhas.map(linha => {
            const partes = linha.split("|");

            const label = partes[0].trim();
            const precoAdicional = partes[1] === undefined
                ? 0
                : Number(partes[1].trim().replace(",", "."));

            return {
                label,
                preco: precoAdicional
            };
        });

        const opcaoInvalida = opcoes.some(opcao =>
            !opcao.label ||
            !Number.isFinite(opcao.preco) ||
            opcao.preco < 0
        );

        if (opcaoInvalida) {
            alert(
                "Confira as opções. Use o formato: Nome|Valor. O valor não pode ser negativo."
            );
            valores.focus();
            return;
        }
    }

    personalizacoesAdmin.push({
        id: gerarIdPersonalizacao(),
        nome: nomeOpcao,
        tipo: tipoOpcao,
        obrigatoria: obrigatoria.checked,
        opcoes
    });

    nome.value = "";
    valores.value = "";
    obrigatoria.checked = true;

    renderizarPersonalizacoesAdmin();

    nome.focus();
}


/* =========================================
   PERSONALIZAÇÕES — GERAR ID
========================================= */

function gerarIdPersonalizacao() {
    if (crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return `opcao-${Date.now()}-${Math.random()
        .toString(16)
        .slice(2)}`;
}


/* =========================================
   PERSONALIZAÇÕES — EXIBIR NO ADMIN
========================================= */

function renderizarPersonalizacoesAdmin() {
    const lista = elemento("listaPersonalizacoesAdmin");

    if (!lista) return;

    lista.innerHTML = "";

    if (!personalizacoesAdmin.length) {
        const vazio = document.createElement("p");

        vazio.textContent =
            "Nenhuma personalização adicionada.";

        lista.appendChild(vazio);
        return;
    }

    personalizacoesAdmin.forEach((item, indice) => {
        const card = document.createElement("div");

        card.className = "personalizacao-item-admin";

        const info = document.createElement("div");

        info.className = "personalizacao-item-info";

        const nome = document.createElement("strong");

        nome.textContent = item.nome;

        const detalhes = document.createElement("small");

        const tipoTexto = item.tipo === "select"
            ? "Escolha de opções"
            : "Resposta digitada";

        const obrigatoriedade = item.obrigatoria
            ? "Obrigatória"
            : "Opcional";

        detalhes.textContent =
            `${tipoTexto} • ${obrigatoriedade}`;

        if (item.tipo === "select" && item.opcoes?.length) {
            const detalhesOpcoes = item.opcoes.map(opcao => {
                return `${opcao.label} (+${moeda(opcao.preco)})`;
            }).join(" | ");

            detalhes.textContent += ` • ${detalhesOpcoes}`;
        }

        info.append(nome, detalhes);

        const acoes = document.createElement("div");

        acoes.className = "personalizacao-item-acoes";

        const remover = criarBotao(
            "Remover",
            "remover-personalizacao",
            () => removerPersonalizacao(indice)
        );

        acoes.appendChild(remover);

        card.append(info, acoes);

        lista.appendChild(card);
    });
}


/* =========================================
   PERSONALIZAÇÕES — REMOVER
========================================= */

function removerPersonalizacao(indice) {
    if (!Number.isInteger(indice)) return;

    personalizacoesAdmin.splice(indice, 1);

    renderizarPersonalizacoesAdmin();
}


/* =========================================
   PERSONALIZAÇÕES — CARREGAR DO PRODUTO
========================================= */

function carregarPersonalizacoesProduto(produto) {
    let dados = produto?.personalizacoes || [];

    if (typeof dados === "string") {
        try {
            dados = JSON.parse(dados);
        } catch {
            dados = [];
        }
    }

    if (!Array.isArray(dados)) {
        dados = [];
    }

    personalizacoesAdmin = dados.map(item => ({
        id: item.id || gerarIdPersonalizacao(),
        nome: String(item.nome || ""),
        tipo: item.tipo === "text" ? "text" : "select",
        obrigatoria: !!item.obrigatoria,
        opcoes: Array.isArray(item.opcoes)
            ? item.opcoes.map(opcao => ({
                label: String(opcao.label || ""),
                preco: Number(opcao.preco || 0)
            }))
            : []
    }));

    renderizarPersonalizacoesAdmin();
}


/* =========================================
   VERIFICAR SUPABASE
========================================= */

if (!client) {
    mensagem(
        elemento("loginMessage"),
        "Erro de conexão. Confira o arquivo js/supabase-config.js.",
        true
    );

} else {


/* =========================================
   AUTENTICAÇÃO
========================================= */

function mostrarLogin() {
    elemento("loginView").hidden = false;
    elemento("dashboardView").hidden = true;
}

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
            elemento("loginMessage"),
            "Sua conta não possui permissão de administrador.",
            true
        );

        return;
    }

    await mostrarPainel();
}

async function mostrarPainel() {
    elemento("loginView").hidden = true;
    elemento("dashboardView").hidden = false;

    atualizarData();
    configurarFinanceiro();

    await Promise.all([
        carregarProdutosAdmin(),
        carregarPedidos(),
        carregarFinanceiro()
    ]);
}

elemento("loginForm").addEventListener("submit", async function(evento) {
    evento.preventDefault();

    const email = elemento("emailLogin").value.trim();
    const senha = elemento("senhaLogin").value;
    const botao = elemento("botaoLogin");

    botao.disabled = true;
    botao.textContent = "Entrando...";

    mensagem(elemento("loginMessage"), "Verificando acesso...");

    try {
        const { data, error } = await client.auth.signInWithPassword({
            email,
            password: senha
        });

        if (error) throw error;

        await verificarAdministrador(data.user);

    } catch (error) {
        console.error("Erro no login:", error);

        mensagem(
            elemento("loginMessage"),
            error.message || "Não foi possível realizar o login.",
            true
        );

    } finally {
        botao.disabled = false;
        botao.textContent = "Entrar no painel";
    }
});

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
            elemento("loginMessage"),
            "Erro ao verificar sessão: " + error.message,
            true
        );
    }
}

elemento("botaoSair").addEventListener("click", async function() {
    const { error } = await client.auth.signOut();

    if (error) {
        mensagem(elemento("loginMessage"), error.message, true);
        return;
    }

    mostrarLogin();
    elemento("loginForm").reset();

    mensagem(elemento("loginMessage"), "Você saiu do painel.");
});


/* =========================================
   PRODUTOS — CARREGAR
========================================= */

async function carregarProdutosAdmin() {
    const lista = elemento("listaAdminProdutos");

    if (lista) lista.textContent = "Carregando produtos...";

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
        console.error("Erro ao carregar produtos:", error);

        if (lista) {
            lista.textContent = "Erro ao carregar produtos: " + error.message;
        }
    }
}


/* =========================================
   PRODUTOS — EXIBIR
========================================= */

function renderizarProdutosAdmin() {
    const lista = elemento("listaAdminProdutos");
    if (!lista) return;

    const busca = elemento("buscaProdutos").value
        .trim()
        .toLowerCase();

    const filtro = elemento("filtroProdutos").value;

    lista.innerHTML = "";

    const filtrados = produtosAdmin.filter(produto => {
        const nome = String(produto.name || "").toLowerCase();

        const combinaBusca = nome.includes(busca);

        let combinaFiltro = true;

        if (filtro === "ativos") {
            combinaFiltro = !!produto.active;
        }

        if (filtro === "inativos") {
            combinaFiltro = !produto.active;
        }

        return combinaBusca && combinaFiltro;
    });

    elemento("contadorProdutos").textContent =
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

        const imagem = document.createElement("img");

        imagem.src = produto.image_url || "";
        imagem.alt = produto.name || "Produto";
        imagem.loading = "lazy";

        imagem.onerror = function() {
            this.style.display = "none";
        };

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

        const acoes = document.createElement("div");
        acoes.className = "admin-produto-acoes";

        const editar = criarBotao(
            "Editar",
            "",
            () => editarProduto(produto.id)
        );

        const ativar = criarBotao(
            produto.active ? "Desativar" : "Ativar",
            "",
            () => alterarDisponibilidade(produto)
        );

        const excluir = criarBotao(
            "Excluir",
            "acao-excluir",
            () => excluirProduto(produto)
        );

        acoes.append(editar, ativar, excluir);

        card.append(imagem, info, acoes);

        lista.appendChild(card);
    });
}

elemento("buscaProdutos").addEventListener(
    "input",
    renderizarProdutosAdmin
);

elemento("filtroProdutos").addEventListener(
    "change",
    renderizarProdutosAdmin
);


/* =========================================
   PRODUTOS — VERIFICAR NOME DUPLICADO
========================================= */

function verificarNomeDuplicado(nome, idAtual = "") {
    const nomeNormalizado = String(nome || "")
        .trim()
        .toLowerCase();

    return produtosAdmin.some(produto => {
        const nomeExistente = String(produto.name || "")
            .trim()
            .toLowerCase();

        const mesmoProduto =
            String(produto.id) === String(idAtual);

        return nomeExistente === nomeNormalizado && !mesmoProduto;
    });
}


/* =========================================
   PRODUTOS — SALVAR
========================================= */

elemento("produtoForm").addEventListener("submit", async function(evento) {
    evento.preventDefault();

    const botao = elemento("botaoSalvar");

    botao.disabled = true;
    botao.textContent = "Salvando...";

    try {
        const id = elemento("produtoId").value;
        const nome = elemento("nomeProduto").value.trim();
        const descricao = elemento("descricaoProduto").value.trim();

        const precoTexto = elemento("precoProduto").value;
        const preco = precoTexto === "" ? null : Number(precoTexto);

        const unidade = elemento("unidadeProduto").value.trim();
        const ordem = Number(elemento("ordemProduto").value || 1000);

        const sabores = elemento("saboresProduto").value
            .split("\n")
            .map(sabor => sabor.trim())
            .filter(Boolean);

        const ativo = elemento("produtoAtivo").checked;
        const precoApartir = elemento("precoApartir").checked;
        const arquivo = elemento("imagemProduto").files[0];

        if (!nome) {
            throw new Error("Informe o nome do produto.");
        }

        if (preco !== null && (!Number.isFinite(preco) || preco < 0)) {
            throw new Error("Informe um preço válido.");
        }

        if (!Number.isInteger(ordem)) {
            throw new Error("Informe uma ordem válida.");
        }

        // VERIFICAR SE O NOME JÁ ESTÁ CADASTRADO
        if (verificarNomeDuplicado(nome, id)) {
            throw new Error(
                "Já existe um produto cadastrado com esse nome. Escolha outro nome."
            );
        }

        // VALIDAÇÃO DAS PERSONALIZAÇÕES
        personalizacoesAdmin.forEach(item => {
            if (!item.nome.trim()) {
                throw new Error("Existe uma personalização sem nome.");
            }

            if (item.tipo === "select" && !item.opcoes.length) {
                throw new Error(
                    `Adicione opções para a personalização "${item.nome}".`
                );
            }
        });

        let imagem = imagemAtual;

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

            const identificador = crypto.randomUUID
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

            const nomeArquivo = `${identificador}.${extensao}`;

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
            sort_order: ordem,
            personalizacoes: personalizacoesAdmin
        };

        let resultado;

        if (id) {
            // ATUALIZAR PRODUTO EXISTENTE
            resultado = await client
                .from("produtos")
                .update(dados)
                .eq("id", id);

        } else {
            // CADASTRAR NOVO PRODUTO
            resultado = await client
                .from("produtos")
                .insert(dados);
        }

        if (resultado.error) {
            // PROTEÇÃO EXTRA CONTRA DUPLICIDADE NO SUPABASE
            if (resultado.error.code === "23505") {
                throw new Error(
                    "Esse nome já está sendo utilizado por outro produto. Escolha outro nome."
                );
            }

            throw resultado.error;
        }

        mensagem(
            elemento("formMessage"),
            id
                ? "Produto atualizado com sucesso!"
                : "Produto cadastrado com sucesso!"
        );

        limparFormularioProduto();

        await carregarProdutosAdmin();

    } catch (error) {
        console.error("Erro ao salvar produto:", error);

        mensagem(
            elemento("formMessage"),
            error.message || "Erro ao salvar produto.",
            true
        );

    } finally {
        botao.disabled = false;

        botao.textContent = elemento("produtoId").value
            ? "Salvar alterações"
            : "Salvar produto";
    }
});


/* =========================================
   PRODUTOS — EDITAR
========================================= */

function editarProduto(id) {
    const produto = produtosAdmin.find(item => item.id === id);
    if (!produto) return;

    elemento("produtoId").value = produto.id;
    elemento("nomeProduto").value = produto.name || "";
    elemento("descricaoProduto").value = produto.description || "";
    elemento("precoProduto").value = produto.price ?? "";
    elemento("unidadeProduto").value = produto.price_unit || "";
    elemento("ordemProduto").value = produto.sort_order ?? 1000;

    elemento("precoApartir").checked = !!produto.price_from;
    elemento("produtoAtivo").checked = !!produto.active;

    elemento("saboresProduto").value =
        (produto.flavors || []).join("\n");

    elemento("imagemProduto").value = "";

    imagemAtual = produto.image_url || null;

    const preview = elemento("previewImagem");

    if (imagemAtual) {
        preview.src = imagemAtual;
        preview.hidden = false;
    } else {
        preview.hidden = true;
    }

    carregarPersonalizacoesProduto(produto);

    elemento("tituloFormulario").textContent = "Editar produto";
    elemento("botaoSalvar").textContent = "Salvar alterações";
    elemento("botaoCancelar").hidden = false;

    elemento("cadastro").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


/* =========================================
   PRODUTOS — LIMPAR FORMULÁRIO
========================================= */

function limparFormularioProduto() {
    elemento("produtoForm").reset();

    elemento("produtoId").value = "";
    elemento("ordemProduto").value = 1000;
    elemento("produtoAtivo").checked = true;

    elemento("tituloFormulario").textContent = "Cadastrar produto";
    elemento("botaoSalvar").textContent = "Salvar produto";
    elemento("botaoCancelar").hidden = true;

    elemento("previewImagem").src = "";
    elemento("previewImagem").hidden = true;

    imagemAtual = null;

    personalizacoesAdmin = [];

    renderizarPersonalizacoesAdmin();

    atualizarCampoValores();
}

elemento("botaoCancelar").addEventListener(
    "click",
    limparFormularioProduto
);


/* =========================================
   PRODUTOS — PRÉVIA DA IMAGEM
========================================= */

elemento("imagemProduto").addEventListener("change", function() {
    const arquivo = this.files[0];
    const preview = elemento("previewImagem");

    if (!arquivo) return;

    if (arquivo.size > 5 * 1024 * 1024) {
        mensagem(
            elemento("formMessage"),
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
            elemento("formMessage"),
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
   PRODUTOS — ATIVAR / DESATIVAR
========================================= */

async function alterarDisponibilidade(produto) {
    const novoEstado = !produto.active;

    try {
        const { error } = await client
            .from("produtos")
            .update({ active: novoEstado })
            .eq("id", produto.id);

        if (error) throw error;

        mensagem(
            elemento("formMessage"),
            novoEstado
                ? "Produto ativado com sucesso!"
                : "Produto desativado com sucesso!"
        );

        await carregarProdutosAdmin();

    } catch (error) {
        mensagem(elemento("formMessage"), error.message, true);
    }
}


/* =========================================
   PRODUTOS — EXCLUIR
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

        mensagem(elemento("formMessage"), "Produto excluído com sucesso!");

        await carregarProdutosAdmin();

    } catch (error) {
        mensagem(elemento("formMessage"), error.message, true);
    }
}


/* =========================================
   PEDIDOS — CARREGAR
========================================= */

async function carregarPedidos() {
    const lista = elemento("listaPedidos");

    if (lista) lista.textContent = "Carregando pedidos...";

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
        renderizarGraficoPedidos();

    } catch (error) {
        console.error("Erro ao carregar pedidos:", error);

        if (lista) {
            lista.textContent = "Erro ao carregar pedidos: " + error.message;
        }
    }
}


/* =========================================
   PEDIDOS — EXIBIR
========================================= */

function renderizarPedidos() {
    const lista = elemento("listaPedidos");
    if (!lista) return;

    const busca = elemento("buscaPedidos").value
        .trim()
        .toLowerCase();

    const filtro = elemento("filtroPedidos").value;

    lista.innerHTML = "";

    const filtrados = pedidosAdmin.filter(pedido => {
        const cliente = String(pedido.customer_name || "").toLowerCase();
        const status = normalizarStatus(pedido.status);

        const combinaBusca = cliente.includes(busca);

        const combinaFiltro = filtro === "todos" ||
            status === normalizarStatus(filtro);

        return combinaBusca && combinaFiltro;
    });

    elemento("contadorPedidos").textContent =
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

        const topo = document.createElement("div");
        topo.className = "pedido-topo";

        const titulo = document.createElement("strong");
        titulo.textContent =
            pedido.customer_name || "Cliente não informado";

        const status = document.createElement("span");
        status.className = "pedido-status";
        status.textContent = pedido.status || "novo";

        topo.append(titulo, status);

        const dataPedido = pedido.created_at
            ? new Date(pedido.created_at).toLocaleString("pt-BR")
            : "Data não informada";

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

        const itens = document.createElement("div");

        if (Array.isArray(itensPedido)) {
            itensPedido.forEach(item => {
                const linha = document.createElement("p");

                linha.textContent =
                    `${item.quantity || item.quantidade || 1}x ${item.name || item.nome || "Produto"}`;

                const personalizacoes =
                    item.personalizacoes || item.personalizacoes_escolhidas || [];

                if (Array.isArray(personalizacoes)) {
                    personalizacoes.forEach(personalizacao => {
                        const detalhe = document.createElement("small");

                        detalhe.style.display = "block";
                        detalhe.style.marginTop = "4px";
                        detalhe.textContent =
                            `${personalizacao.nome}: ${personalizacao.valor}`;

                        linha.appendChild(detalhe);
                    });
                }

                itens.appendChild(linha);
            });
        } else {
            itens.textContent = "Itens não disponíveis";
        }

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

        statusPermitidos.forEach(valor => {
            const option = document.createElement("option");

            option.value = valor;
            option.textContent = valor;

            option.selected =
                normalizarStatus(valor) === statusAtual;

            select.appendChild(option);
        });

        select.addEventListener("change", async function() {
            const valorAnterior = pedido.status || "novo";
            const novoStatus = select.value;

            select.disabled = true;

            try {
                const { error } = await client
                    .from("pedidos")
                    .update({ status: novoStatus })
                    .eq("id", pedido.id);

                if (error) throw error;

                pedido.status = novoStatus;

                renderizarPedidos();
                atualizarIndicadores();
                renderizarGraficoPedidos();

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

        card.append(topo, informacoes, itens, controles);

        lista.appendChild(card);
    });
}

elemento("buscaPedidos").addEventListener(
    "input",
    renderizarPedidos
);

elemento("filtroPedidos").addEventListener(
    "change",
    renderizarPedidos
);


/* =========================================
   INDICADORES GERAIS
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
        pedido => normalizarStatus(pedido.status) === "concluido"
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

    elemento("totalProdutos").textContent = totalProdutos;
    elemento("produtosAtivos").textContent = ativos;
    elemento("totalPedidos").textContent = totalPedidos;
    elemento("pedidosNovos").textContent = novos;
    elemento("valorPedidos").textContent = moeda(valorTotal);

    elemento("resumoNovos").textContent = novos;
    elemento("resumoPreparo").textContent = preparo;
    elemento("resumoConcluidos").textContent = concluidos;
    elemento("resumoCancelados").textContent = cancelados;
}


/* =========================================
   GRÁFICO DE PEDIDOS — 7 DIAS
========================================= */

function renderizarGraficoPedidos() {
    const grafico = elemento("graficoPedidos");
    if (!grafico) return;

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

        const diaEncontrado = dias.find(dia =>
            dia.data.toDateString() === dataPedido.toDateString()
        );

        if (diaEncontrado) diaEncontrado.quantidade++;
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
            : Math.max(8, (dia.quantidade / maiorQuantidade) * 125);

        barra.style.height = `${altura}px`;
        barra.title = `${dia.quantidade} pedido(s)`;

        const nomeDia = document.createElement("span");
        nomeDia.className = "grafico-dia";
        nomeDia.textContent = dia.nome;

        area.appendChild(barra);
        coluna.append(valor, area, nomeDia);

        grafico.appendChild(coluna);
    });
}


/* =========================================
   FINANCEIRO — CONFIGURAÇÃO
========================================= */

const financeiroForm = elemento("financeiroForm");

function configurarFinanceiro() {
    const campoData = elemento("financeiroData");

    if (campoData && !campoData.value) {
        campoData.value = dataLocalISO();
    }

    preencherAnosFinanceiros();
}


/* =========================================
   FINANCEIRO — PREENCHER ANOS
========================================= */

function preencherAnosFinanceiros() {
    const campoAno = elemento("financeiroFiltroAno");
    if (!campoAno) return;

    const anoSelecionado = campoAno.value || "todos";

    const anos = new Set();

    anos.add(new Date().getFullYear());

    movimentacoesFinanceiras.forEach(item => {
        const data = String(item.data_movimentacao || "");

        if (data.length >= 4) {
            anos.add(Number(data.slice(0, 4)));
        }
    });

    campoAno.innerHTML = "";

    const opcaoTodos = document.createElement("option");
    opcaoTodos.value = "todos";
    opcaoTodos.textContent = "Todos os anos";

    campoAno.appendChild(opcaoTodos);

    [...anos]
        .sort((a, b) => b - a)
        .forEach(ano => {
            const option = document.createElement("option");

            option.value = String(ano);
            option.textContent = String(ano);

            campoAno.appendChild(option);
        });

    const existeAno = [...campoAno.options].some(
        option => option.value === anoSelecionado
    );

    campoAno.value = existeAno ? anoSelecionado : "todos";
}


/* =========================================
   FINANCEIRO — CARREGAR REGISTROS
========================================= */

async function carregarFinanceiro() {
    const lista = elemento("listaFinanceiro");

    if (lista) {
        lista.textContent = "Carregando movimentações...";
    }

    try {
        const { data, error } = await client
            .from("movimentacoes_financeiras")
            .select("*")
            .order("data_movimentacao", { ascending: false })
            .order("created_at", { ascending: false });

        if (error) throw error;

        movimentacoesFinanceiras = data || [];

        preencherAnosFinanceiros();
        renderizarFinanceiro();

    } catch (error) {
        console.error("Erro ao carregar financeiro:", error);

        if (lista) {
            lista.textContent =
                "Não foi possível carregar o financeiro: " +
                error.message;
        }

        mensagem(
            elemento("financeiroMessage"),
            error.message,
            true
        );
    }
}


/* =========================================
   FINANCEIRO — APLICAR FILTROS
========================================= */

function obterMovimentacoesFiltradas() {
    const mes = elemento("financeiroFiltroMes").value;
    const ano = elemento("financeiroFiltroAno").value;
    const tipo = elemento("financeiroFiltroTipo").value;

    return movimentacoesFinanceiras.filter(item => {
        const data = String(item.data_movimentacao || "");
        const anoRegistro = data.slice(0, 4);
        const mesRegistro = data.slice(5, 7);

        const combinaMes =
            mes === "todos" || mesRegistro === mes;

        const combinaAno =
            ano === "todos" || anoRegistro === ano;

        const combinaTipo =
            tipo === "todos" || item.tipo === tipo;

        return combinaMes && combinaAno && combinaTipo;
    });
}


/* =========================================
   FINANCEIRO — FILTRO PARA RESUMO
========================================= */

function obterMovimentacoesDoResumo() {
    const mes = elemento("financeiroFiltroMes").value;
    const ano = elemento("financeiroFiltroAno").value;

    return movimentacoesFinanceiras.filter(item => {
        const data = String(item.data_movimentacao || "");

        const anoRegistro = data.slice(0, 4);
        const mesRegistro = data.slice(5, 7);

        const combinaMes =
            mes === "todos" || mesRegistro === mes;

        const combinaAno =
            ano === "todos" || anoRegistro === ano;

        return combinaMes && combinaAno;
    });
}


/* =========================================
   FINANCEIRO — RESUMO
========================================= */

function atualizarResumoFinanceiro() {
    const registros = obterMovimentacoesDoResumo();

    const entradas = registros
        .filter(item => item.tipo === "entrada")
        .reduce((total, item) => {
            return total + Number(item.valor || 0);
        }, 0);

    const saidas = registros
        .filter(item => item.tipo === "saida")
        .reduce((total, item) => {
            return total + Number(item.valor || 0);
        }, 0);

    const saldo = entradas - saidas;

    elemento("financeiroEntradas").textContent = moeda(entradas);
    elemento("financeiroSaidas").textContent = moeda(saidas);
    elemento("financeiroSaldo").textContent = moeda(saldo);
}


/* =========================================
   FINANCEIRO — HISTÓRICO
========================================= */

function renderizarListaFinanceira() {
    const lista = elemento("listaFinanceiro");
    if (!lista) return;

    const registros = obterMovimentacoesFiltradas();

    lista.innerHTML = "";

    elemento("contadorFinanceiro").textContent =
        `${registros.length} registro(s)`;

    if (!registros.length) {
        lista.textContent =
            "Nenhuma movimentação encontrada com esses filtros.";

        return;
    }

    registros.forEach(item => {
        const card = document.createElement("article");
        card.className = "movimentacao-item";

        const informacoes = document.createElement("div");
        informacoes.className = "movimentacao-info";

        const descricao = document.createElement("strong");
        descricao.textContent = item.descricao || "Sem descrição";

        const data = document.createElement("small");
        data.textContent = formatarData(item.data_movimentacao);

        const tipo = document.createElement("span");
        tipo.className = `movimentacao-tipo ${item.tipo}`;

        tipo.textContent = item.tipo === "entrada"
            ? "Entrada"
            : "Saída";

        informacoes.append(descricao, data, tipo);

        const valor = document.createElement("strong");

        valor.className = `movimentacao-valor ${item.tipo}`;

        valor.textContent =
            `${item.tipo === "entrada" ? "+" : "-"} ${moeda(item.valor)}`;

        const acoes = document.createElement("div");
        acoes.className = "movimentacao-acoes";

        const editar = criarBotao(
            "Editar",
            "",
            () => editarMovimentacao(item)
        );

        const excluir = criarBotao(
            "Excluir",
            "acao-excluir",
            () => excluirMovimentacao(item)
        );

        acoes.append(editar, excluir);

        card.append(informacoes, valor, acoes);

        lista.appendChild(card);
    });
}


/* =========================================
   FINANCEIRO — GRÁFICO DOS ÚLTIMOS 6 MESES
========================================= */

function renderizarGraficoFinanceiro() {
    const grafico = elemento("graficoFinanceiro");
    if (!grafico) return;

    grafico.innerHTML = "";

    const meses = [];
    const hoje = new Date();

    for (let i = 5; i >= 0; i--) {
        const data = new Date(
            hoje.getFullYear(),
            hoje.getMonth() - i,
            1
        );

        const chave =
            `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;

        meses.push({
            chave,
            nome: data.toLocaleDateString("pt-BR", {
                month: "short"
            }).replace(".", ""),
            entradas: 0,
            saidas: 0
        });
    }

    movimentacoesFinanceiras.forEach(item => {
        const mes = meses.find(registro => {
            return registro.chave ===
                String(item.data_movimentacao || "").slice(0, 7);
        });

        if (!mes) return;

        if (item.tipo === "entrada") {
            mes.entradas += Number(item.valor || 0);
        }

        if (item.tipo === "saida") {
            mes.saidas += Number(item.valor || 0);
        }
    });

    const maiorValor = Math.max(
        ...meses.flatMap(mes => [mes.entradas, mes.saidas]),
        1
    );

    meses.forEach(mes => {
        const coluna = document.createElement("div");
        coluna.className = "financeiro-grafico-coluna";

        const barras = document.createElement("div");
        barras.className = "financeiro-grafico-barras";

        const entrada = document.createElement("div");
        entrada.className = "financeiro-barra entrada";

        entrada.style.height =
            `${Math.max(3, mes.entradas / maiorValor * 120)}px`;

        entrada.title = `Entradas: ${moeda(mes.entradas)}`;

        const saida = document.createElement("div");
        saida.className = "financeiro-barra saida";

        saida.style.height =
            `${Math.max(3, mes.saidas / maiorValor * 120)}px`;

        saida.title = `Saídas: ${moeda(mes.saidas)}`;

        const nome = document.createElement("span");

        nome.textContent = mes.nome;

        barras.append(entrada, saida);
        coluna.append(barras, nome);

        grafico.appendChild(coluna);
    });
}


/* =========================================
   FINANCEIRO — ATUALIZAR TELA
========================================= */

function renderizarFinanceiro() {
    atualizarResumoFinanceiro();
    renderizarListaFinanceira();
    renderizarGraficoFinanceiro();
}


/* =========================================
   FINANCEIRO — SALVAR
========================================= */

financeiroForm.addEventListener("submit", async function(evento) {
    evento.preventDefault();

    const botao = elemento("botaoFinanceiro");

    botao.disabled = true;
    botao.textContent = "Salvando...";

    try {
        const tipo = elemento("financeiroTipo").value;
        const valor = Number(elemento("financeiroValor").value);
        const data = elemento("financeiroData").value;
        const descricao = elemento("financeiroDescricao").value.trim();

        const id = elemento("financeiroId").value;

        if (!["entrada", "saida"].includes(tipo)) {
            throw new Error("Selecione um tipo de movimentação válido.");
        }

        if (!descricao) {
            throw new Error("Informe a descrição da movimentação.");
        }

        if (!Number.isFinite(valor) || valor <= 0) {
            throw new Error("Informe um valor maior que zero.");
        }

        if (!data) {
            throw new Error("Informe a data da movimentação.");
        }

        const dados = {
            tipo,
            valor,
            descricao,
            data_movimentacao: data
        };

        let resultado;

        if (id) {
            resultado = await client
                .from("movimentacoes_financeiras")
                .update(dados)
                .eq("id", id);
        } else {
            resultado = await client
                .from("movimentacoes_financeiras")
                .insert(dados);
        }

        if (resultado.error) throw resultado.error;

        mensagem(
            elemento("financeiroMessage"),
            id
                ? "Movimentação atualizada com sucesso!"
                : "Movimentação registrada com sucesso!"
        );

        limparFormularioFinanceiro();

        await carregarFinanceiro();

    } catch (error) {
        console.error("Erro ao salvar movimentação:", error);

        mensagem(
            elemento("financeiroMessage"),
            error.message || "Erro ao salvar movimentação.",
            true
        );

    } finally {
        botao.disabled = false;

        botao.textContent = elemento("financeiroId").value
            ? "Salvar alterações"
            : "Registrar movimentação";
    }
});


/* =========================================
   FINANCEIRO — EDITAR
========================================= */

function editarMovimentacao(item) {
    elemento("financeiroId").value = item.id;
    elemento("financeiroTipo").value = item.tipo;
    elemento("financeiroDescricao").value = item.descricao || "";
    elemento("financeiroValor").value = item.valor;
    elemento("financeiroData").value = item.data_movimentacao;

    elemento("tituloFinanceiroFormulario").textContent =
        "Editar movimentação";

    elemento("botaoFinanceiro").textContent =
        "Salvar alterações";

    elemento("botaoCancelarFinanceiro").hidden = false;

    elemento("financeiroForm").scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


/* =========================================
   FINANCEIRO — LIMPAR FORMULÁRIO
========================================= */

function limparFormularioFinanceiro() {
    financeiroForm.reset();

    elemento("financeiroId").value = "";
    elemento("financeiroData").value = dataLocalISO();

    elemento("tituloFinanceiroFormulario").textContent =
        "Registrar movimentação";

    elemento("botaoFinanceiro").textContent =
        "Registrar movimentação";

    elemento("botaoCancelarFinanceiro").hidden = true;
}

elemento("botaoCancelarFinanceiro").addEventListener(
    "click",
    limparFormularioFinanceiro
);


/* =========================================
   FINANCEIRO — EXCLUIR
========================================= */

async function excluirMovimentacao(item) {
    const confirmar = confirm(
        `Deseja realmente excluir a movimentação "${item.descricao}"?`
    );

    if (!confirmar) return;

    try {
        const { error } = await client
            .from("movimentacoes_financeiras")
            .delete()
            .eq("id", item.id);

        if (error) throw error;

        mensagem(
            elemento("financeiroMessage"),
            "Movimentação excluída com sucesso!"
        );

        await carregarFinanceiro();

    } catch (error) {
        console.error(error);

        mensagem(
            elemento("financeiroMessage"),
            error.message || "Não foi possível excluir a movimentação.",
            true
        );
    }
}


/* =========================================
   FINANCEIRO — EVENTOS DOS FILTROS
========================================= */

elemento("financeiroFiltroMes").addEventListener(
    "change",
    renderizarFinanceiro
);

elemento("financeiroFiltroAno").addEventListener(
    "change",
    renderizarFinanceiro
);

elemento("financeiroFiltroTipo").addEventListener(
    "change",
    renderizarListaFinanceira
);


/* =========================================
   ATUALIZAR DADOS DO PAINEL
========================================= */

elemento("botaoAtualizar").addEventListener("click", async function() {
    const botao = this;

    botao.disabled = true;
    botao.textContent = "Atualizando...";

    try {
        await Promise.all([
            carregarProdutosAdmin(),
            carregarPedidos(),
            carregarFinanceiro()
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
        document.querySelectorAll(".nav-link").forEach(item => {
            item.classList.remove("active");
        });

        this.classList.add("active");
    });
});


/* =========================================
   MONITORAR SESSÃO
========================================= */

client.auth.onAuthStateChange(evento => {
    if (evento === "SIGNED_OUT") {
        mostrarLogin();
    }
});


/* =========================================
   INICIAR PAINEL
========================================= */

configurarPersonalizacoes();
configurarFinanceiro();
atualizarData();
iniciarPainel();

} // FIM DA VERIFICAÇÃO DO SUPABASE
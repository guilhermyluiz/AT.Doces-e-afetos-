
/* =========================================
   AT DOCES E AFETO
   PRODUTOS, PERSONALIZAÇÃO, CARRINHO
   SUPABASE, MEUS PEDIDOS E WHATSAPP
========================================= */

"use strict";

// =========================================
// CONFIGURAÇÕES
// =========================================

const numeroWhatsApp = "5581995026268";
const client = window.supabaseClient;

// =========================================
// DADOS
// =========================================

let produtos = [];
let carrinho = [];
let produtoAtual = null;
let temporizadorAviso = null;
let mostrarTodosProdutos = false;
let respostasPersonalizacao = [];

// =========================================
// ELEMENTOS DOS PRODUTOS
// =========================================

const listaProdutos = document.getElementById("produtosGrid");
const verMaisContainer = document.getElementById("verMaisContainer");
const btnVerMais = document.getElementById("btnVerMais");

// =========================================
// MODAL DE PERSONALIZAÇÃO
// =========================================

const modalPedido = document.getElementById("modalPedido");
const formPedido = document.getElementById("formPedido");
const saborProduto = document.getElementById("saborProduto");
const quantidadeProduto = document.getElementById("quantidadeProduto");
const observacoes = document.getElementById("observacoes");
const nomeProduto = document.getElementById("nomeProduto");

// =========================================
// MODAL DO CARRINHO
// =========================================

const modalCarrinho = document.getElementById("modalCarrinho");
const listaCarrinho = document.getElementById("listaCarrinho");
const totalCarrinho = document.getElementById("totalCarrinho");
const contadorCarrinho = document.getElementById("contadorCarrinho");

// =========================================
// MODAL MEUS PEDIDOS
// =========================================

const modalMeusPedidos = document.getElementById("modalMeusPedidos");
const formConsultarPedido = document.getElementById("formConsultarPedido");
const codigoRastreamento = document.getElementById("codigoRastreamento");
const resultadoPedido = document.getElementById("resultadoPedido");

// =========================================
// FINALIZAÇÃO
// =========================================

const formFinalizar = document.getElementById("formFinalizar");
const nomeFinalizacao = document.getElementById("nomeFinalizacao");
const pagamentoFinalizacao = document.getElementById("pagamentoFinalizacao");

// =========================================
// FUNÇÕES AUXILIARES
// =========================================

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

function formatarPreco(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function obterValorNumerico(valor) {
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : 0;
}

// =========================================
// AVISOS DO SITE
// =========================================

function mostrarAviso(mensagem, duracao = 3000) {
    let aviso = document.getElementById("avisoSite");

    if (!aviso) {
        aviso = document.createElement("div");
        aviso.id = "avisoSite";
        aviso.className = "aviso-site";
        aviso.setAttribute("role", "status");
        document.body.appendChild(aviso);
    }

    aviso.textContent = mensagem;
    aviso.classList.add("ativo");

    clearTimeout(temporizadorAviso);

    temporizadorAviso = setTimeout(() => {
        aviso.classList.remove("ativo");
    }, duracao);
}

// =========================================
// GERAR CÓDIGO DE RASTREAMENTO
// =========================================

function gerarCodigoRastreamento() {
    const caracteres = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const valores = new Uint8Array(6);

    if (!window.crypto || !window.crypto.getRandomValues) {
        throw new Error("Não foi possível gerar o código de rastreamento.");
    }

    window.crypto.getRandomValues(valores);

    let codigo = "AT-";

    valores.forEach(valor => {
        codigo += caracteres[valor % caracteres.length];
    });

    return codigo;
}

// =========================================
// CONTROLE DOS MODAIS
// =========================================

function obterModais() {
    return [
        modalPedido,
        modalCarrinho,
        modalMeusPedidos
    ].filter(Boolean);
}

function abrirModal(modal) {
    if (!modal) return;

    obterModais().forEach(outroModal => {
        if (outroModal !== modal) {
            outroModal.classList.remove("ativo");
            outroModal.style.display = "none";
            outroModal.setAttribute("aria-hidden", "true");
        }
    });

    modal.style.display = "flex";
    modal.classList.add("ativo");
    modal.setAttribute("aria-hidden", "false");

    document.body.classList.add("modal-aberto");
}

function fecharModal(modal) {
    if (!modal) return;

    modal.classList.remove("ativo");
    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");

    const existeModalAberto = obterModais().some(item =>
        item.classList.contains("ativo")
    );

    if (!existeModalAberto) {
        document.body.classList.remove("modal-aberto");
    }
}

function fecharPersonalizacao() {
    fecharModal(modalPedido);
    produtoAtual = null;
    respostasPersonalizacao = [];
}

function fecharCarrinho() {
    fecharModal(modalCarrinho);
}

function abrirCarrinho() {
    atualizarCarrinho();
    abrirModal(modalCarrinho);
}

function abrirMeusPedidos() {
    if (!modalMeusPedidos) return;

    abrirModal(modalMeusPedidos);

    setTimeout(() => {
        codigoRastreamento?.focus();
    }, 100);
}

function fecharMeusPedidos() {
    fecharModal(modalMeusPedidos);
}

function fecharTodosModais() {
    obterModais().forEach(fecharModal);
    produtoAtual = null;
    respostasPersonalizacao = [];
}

// =========================================
// MEUS PEDIDOS - FORMATAR STATUS
// =========================================

function formatarStatusPedido(status) {
    const statusNormalizado = String(status || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, " ");

    const statusFormatados = {
        "novo": {
            titulo: "Pedido recebido",
            descricao: "Recebemos seu pedido e estamos aguardando a confirmação."
        },

        "preparando": {
            titulo: "Pedido em preparação",
            descricao: "Estamos preparando seus doces com muito carinho."
        },

        "em preparo": {
            titulo: "Pedido em preparação",
            descricao: "Estamos preparando seus doces com muito carinho."
        },

        "finalizando": {
            titulo: "Pedido em finalização",
            descricao: "Seu pedido está passando pelos últimos cuidados."
        },

        "em finalizacao": {
            titulo: "Pedido em finalização",
            descricao: "Seu pedido está passando pelos últimos cuidados."
        },

        "concluido": {
            titulo: "Pedido concluído",
            descricao: "Seu pedido foi concluído. Obrigado por escolher a AT Doces e Afeto!"
        },

        "cancelado": {
            titulo: "Pedido cancelado",
            descricao: "Este pedido foi cancelado. Entre em contato pelo WhatsApp para mais informações."
        }
    };

    return statusFormatados[statusNormalizado] || {
        titulo: "Status atualizado",
        descricao: "Seu pedido teve uma atualização. Entre em contato pelo WhatsApp para mais informações."
    };
}

// =========================================
// MEUS PEDIDOS - MOSTRAR RESULTADO
// =========================================

function mostrarResultadoPedido(titulo, descricao, erro = false) {
    if (!resultadoPedido) return;

    resultadoPedido.hidden = false;
    resultadoPedido.classList.toggle("erro", erro);

    resultadoPedido.innerHTML = `
        <strong>${escaparHTML(titulo)}</strong>
        <p>${escaparHTML(descricao)}</p>
    `;
}

// =========================================
// MEUS PEDIDOS - CONSULTAR STATUS
// =========================================

async function consultarPedido(evento) {
    evento.preventDefault();

    const codigo = codigoRastreamento?.value
        .trim()
        .toUpperCase();

    if (!codigo) {
        mostrarResultadoPedido(
            "Código não informado",
            "Digite o código recebido ao finalizar seu pedido.",
            true
        );
        return;
    }

    if (!/^AT-[A-Z2-9]{6,32}$/.test(codigo)) {
        mostrarResultadoPedido(
            "Código inválido",
            "Confira o código e tente novamente.",
            true
        );
        return;
    }

    if (!client) {
        mostrarResultadoPedido(
            "Sistema indisponível",
            "Não foi possível conectar ao sistema. Tente novamente mais tarde.",
            true
        );
        return;
    }

    const botao = formConsultarPedido?.querySelector('[type="submit"]');

    if (botao?.disabled) return;

    if (botao) {
        botao.disabled = true;
        botao.textContent = "Consultando...";
    }

    if (resultadoPedido) {
        resultadoPedido.hidden = true;
        resultadoPedido.classList.remove("erro");
    }

    try {
        const { data, error } = await client.rpc(
            "consultar_pedido",
            { codigo: codigo }
        );

        if (error) throw error;

        const pedido = Array.isArray(data) ? data[0] : data;

        if (!pedido) {
            mostrarResultadoPedido(
                "Pedido não encontrado",
                "Verifique o código informado. Se precisar, entre em contato pelo WhatsApp.",
                true
            );
            return;
        }

        const status = formatarStatusPedido(pedido.status);

        mostrarResultadoPedido(
            status.titulo,
            status.descricao
        );

    } catch (erro) {
        console.error("Erro ao consultar pedido:", erro);

        mostrarResultadoPedido(
            "Não foi possível consultar",
            "Ocorreu um problema ao buscar seu pedido. Tente novamente mais tarde.",
            true
        );

    } finally {
        if (botao) {
            botao.disabled = false;
            botao.textContent = "Consultar pedido";
        }
    }
}

// =========================================
// SUPABASE - CARREGAR PRODUTOS
// =========================================

async function carregarProdutos() {
    if (!listaProdutos) return;

    if (!client) {
        listaProdutos.innerHTML =
            '<p class="produtos-status">Não foi possível conectar à loja. Verifique a configuração do Supabase.</p>';

        console.error("Supabase não foi configurado corretamente.");
        return;
    }

    listaProdutos.innerHTML =
        '<p class="produtos-status">Carregando nossos doces...</p>';

    try {
        const { data, error } = await client
            .from("produtos")
            .select("*")
            .eq("active", true)
            .order("sort_order", { ascending: true });

        if (error) throw error;

        produtos = data || [];

        if (produtos.length === 0) {
            listaProdutos.innerHTML =
                '<p class="produtos-status">Nenhum produto disponível no momento.</p>';

            if (verMaisContainer) {
                verMaisContainer.hidden = true;
            }

            return;
        }

        renderizarProdutos();

    } catch (erro) {
        console.error("Erro ao carregar produtos:", erro);

        listaProdutos.innerHTML =
            '<p class="produtos-status">Não foi possível carregar os produtos. Tente novamente mais tarde.</p>';
    }
}

// =========================================
// RENDERIZAR PRODUTOS
// =========================================

function obterPrecoProduto(produto) {
    return Number(produto.price ?? produto.price_from ?? 0);
}

function renderizarProdutos() {
    if (!listaProdutos) return;

    const quantidadeInicial = 6;

    const produtosExibidos = mostrarTodosProdutos
        ? produtos
        : produtos.slice(0, quantidadeInicial);

    listaProdutos.innerHTML = produtosExibidos.map((produto, indice) => {
        const nome = escaparHTML(produto.name);
        const descricao = escaparHTML(produto.description || "");
        const imagem = escaparHTML(produto.image_url || "");
        const preco = obterPrecoProduto(produto);

        const precoTexto = produto.price_from
            ? "A partir de " + formatarPreco(preco)
            : formatarPreco(preco);

        const unidade = produto.price_unit
            ? " / " + escaparHTML(produto.price_unit)
            : "";

        const classeOculto = !mostrarTodosProdutos && indice >= quantidadeInicial
            ? "produto-oculto"
            : "";

        return `
            <article class="produto-card ${classeOculto}">
                <div class="produto-imagem">
                    <img
                        src="${imagem}"
                        alt="${nome}"
                        loading="lazy"
                        onerror="this.style.display='none'"
                    >
                </div>

                <div class="produto-info">
                    <h3>${nome}</h3>

                    <p class="produto-descricao">
                        ${descricao}
                    </p>

                    <div class="produto-rodape">
                        <span class="produto-preco">
                            ${precoTexto}${unidade}
                        </span>

                        <button
                            type="button"
                            class="btn-comprar"
                            data-produto-id="${escaparHTML(produto.id)}"
                        >
                            Personalizar
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join("");

    atualizarBotaoVerMais();
}

// =========================================
// BOTÃO MOSTRAR MAIS
// =========================================

function atualizarBotaoVerMais() {
    if (!verMaisContainer || !btnVerMais) return;

    if (produtos.length <= 6) {
        verMaisContainer.hidden = true;
        return;
    }

    verMaisContainer.hidden = false;

    btnVerMais.textContent = mostrarTodosProdutos
        ? "Mostrar menos produtos"
        : "Mostrar mais produtos";

    btnVerMais.setAttribute(
        "aria-expanded",
        String(mostrarTodosProdutos)
    );
}

function alternarProdutos() {
    mostrarTodosProdutos = !mostrarTodosProdutos;
    renderizarProdutos();
}

// =========================================
// PERSONALIZAÇÕES - OBTER CONFIGURAÇÕES
// Compatível com os dados salvos pelo ADMIN
// =========================================

function obterPersonalizacoes(produto) {
    let personalizacoes = produto?.personalizacoes;

    if (!personalizacoes) return [];

    if (typeof personalizacoes === "string") {
        try {
            personalizacoes = JSON.parse(personalizacoes);
        } catch (erro) {
            console.error("Personalizações inválidas:", erro);
            return [];
        }
    }

    if (!Array.isArray(personalizacoes)) {
        return [];
    }

    return personalizacoes
        .filter(opcao =>
            opcao &&
            typeof opcao === "object" &&
            String(opcao.nome || "").trim()
        )
        .map(opcao => {
            const tipo = opcao.tipo === "text" ? "text" : "select";

            const opcoes = Array.isArray(opcao.opcoes)
                ? opcao.opcoes
                    .map(item => {
                        if (!item) return null;

                        // Aceita o formato antigo e o formato do ADMIN.
                        const nome = String(
                            item.nome ?? item.label ?? ""
                        ).trim();

                        if (!nome) return null;

                        const adicional = Math.max(
                            0,
                            obterValorNumerico(
                                item.preco ??
                                item.valor ??
                                item.adicional ??
                                0
                            )
                        );

                        return {
                            nome,
                            valor: adicional
                        };
                    })
                    .filter(Boolean)
                : [];

            return {
                nome: String(opcao.nome).trim(),
                tipo,
                obrigatoria: opcao.obrigatoria !== false,
                opcoes
            };
        });
}

// =========================================
// PERSONALIZAÇÕES - CONTAINER
// =========================================

function obterContainerPersonalizacoes() {
    let container = document.getElementById("camposPersonalizacaoProduto");

    if (container) return container;

    if (!formPedido) return null;

    container = document.createElement("div");
    container.id = "camposPersonalizacaoProduto";
    container.className = "campos-personalizacao-produto";
    container.hidden = true;

    const campoObservacoes = observacoes?.closest(".campo-pedido");

    if (campoObservacoes?.parentNode) {
        campoObservacoes.parentNode.insertBefore(
            container,
            campoObservacoes
        );
    } else {
        const botaoEnviar = formPedido.querySelector('[type="submit"]');

        if (botaoEnviar) {
            formPedido.insertBefore(container, botaoEnviar);
        } else {
            formPedido.appendChild(container);
        }
    }

    return container;
}

// =========================================
// PERSONALIZAÇÕES - RENDERIZAR CAMPOS
// =========================================

function renderizarCamposPersonalizacao(produto) {
    const container = obterContainerPersonalizacoes();

    if (!container) return;

    const personalizacoes = obterPersonalizacoes(produto);

    container.innerHTML = "";

    if (!personalizacoes.length) {
        container.hidden = true;
        return;
    }

    container.hidden = false;

    container.innerHTML = personalizacoes.map((opcao, indice) => {
        const nome = escaparHTML(opcao.nome);
        const obrigatoria = opcao.obrigatoria;
        const tipo = opcao.tipo;

        const identificador = `personalizacao-${indice}`;

        const marcaObrigatoria = obrigatoria
            ? '<span class="personalizacao-obrigatoria">*</span>'
            : "";

        if (tipo === "text") {
            return `
                <div class="campo-pedido campo-personalizacao">
                    <label for="${identificador}">
                        ${nome} ${marcaObrigatoria}
                    </label>

                    <input
                        type="text"
                        id="${identificador}"
                        data-personalizacao-indice="${indice}"
                        placeholder="Digite sua preferência"
                        maxlength="200"
                        ${obrigatoria ? "required" : ""}
                    >
                </div>
            `;
        }

        const opcoes = opcao.opcoes;

        // Quando não existem opções cadastradas.
        if (opcoes.length === 0) {
            return `
                <div class="campo-pedido campo-personalizacao">
                    <label for="${identificador}">
                        ${nome} ${marcaObrigatoria}
                    </label>

                    <select
                        id="${identificador}"
                        data-personalizacao-indice="${indice}"
                        ${obrigatoria ? "required" : ""}
                    >
                        <option value="">
                            Nenhuma opção cadastrada no momento
                        </option>
                    </select>
                </div>
            `;
        }

        return `
            <div class="campo-pedido campo-personalizacao">
                <label for="${identificador}">
                    ${nome} ${marcaObrigatoria}
                </label>

                <select
                    id="${identificador}"
                    data-personalizacao-indice="${indice}"
                    ${obrigatoria ? "required" : ""}
                >
                    <option value="">Selecione uma opção</option>

                    ${opcoes.map(item => {
                        const nomeOpcao = escaparHTML(item.nome);
                        const valorExtra = item.valor;

                        return `
                            <option
                                value="${nomeOpcao}"
                                data-valor="${valorExtra}"
                            >
                                ${nomeOpcao}
                                ${valorExtra > 0
                                    ? ` (+ ${formatarPreco(valorExtra)})`
                                    : ""}
                            </option>
                        `;
                    }).join("")}
                </select>
            </div>
        `;
    }).join("");
}

// =========================================
// PERSONALIZAÇÕES - COLETAR RESPOSTAS
// =========================================

function coletarPersonalizacoes(produto) {
    const configuracoes = obterPersonalizacoes(produto);
    const respostas = [];

    const container = document.getElementById("camposPersonalizacaoProduto");

    for (let indice = 0; indice < configuracoes.length; indice++) {
        const opcao = configuracoes[indice];

        const campo = container?.querySelector(
            `[data-personalizacao-indice="${indice}"]`
        );

        const valor = campo?.value.trim() || "";

        if (opcao.obrigatoria && !valor) {
            mostrarAviso(`Preencha a opção: ${opcao.nome}.`);
            campo?.focus();
            return null;
        }

        if (!valor) continue;

        let valorAdicional = 0;

        if (opcao.tipo === "select") {
            const itemSelecionado = campo.selectedOptions[0];

            valorAdicional = Math.max(
                0,
                obterValorNumerico(itemSelecionado?.dataset.valor)
            );
        }

        respostas.push({
            nome: opcao.nome,
            valor,
            valor_adicional: valorAdicional
        });
    }

    return respostas;
}

// =========================================
// PERSONALIZAÇÃO DO PRODUTO - SABORES
// =========================================

function obterSabores(produto) {
    let sabores = produto?.flavors;

    if (!sabores) return [];

    // Caso o Supabase retorne um array.
    if (Array.isArray(sabores)) {
        return sabores
            .map(sabor => String(sabor).trim())
            .filter(Boolean);
    }

    if (typeof sabores === "string") {
        sabores = sabores.trim();

        if (!sabores) return [];

        // Tenta interpretar como JSON.
        try {
            const dados = JSON.parse(sabores);

            if (Array.isArray(dados)) {
                return dados
                    .map(sabor => String(sabor).trim())
                    .filter(Boolean);
            }
        } catch (erro) {
            // Continua para os outros formatos.
        }

        // Compatibilidade com arrays do PostgreSQL.
        if (sabores.startsWith("{") && sabores.endsWith("}")) {
            sabores = sabores.slice(1, -1);
        }

        return sabores
            .split(",")
            .map(sabor => sabor.trim().replace(/^["']|["']$/g, ""))
            .filter(Boolean);
    }

    return [];
}

// =========================================
// ABRIR PERSONALIZAÇÃO DO PRODUTO
// =========================================

function abrirPersonalizacao(idProduto) {
    produtoAtual = produtos.find(produto =>
        String(produto.id) === String(idProduto)
    );

    if (!produtoAtual) {
        mostrarAviso("Produto não encontrado.");
        return;
    }

    respostasPersonalizacao = [];

    if (nomeProduto) {
        nomeProduto.textContent = produtoAtual.name;
    }

    if (quantidadeProduto) {
        quantidadeProduto.value = 1;
        quantidadeProduto.min = 1;
    }

    if (observacoes) {
        observacoes.value = "";
    }

    if (saborProduto) {
        const sabores = obterSabores(produtoAtual);
        const campoSabor = saborProduto.closest(".campo-pedido");

        saborProduto.innerHTML = "";

        if (sabores.length > 0) {
            if (campoSabor) campoSabor.style.display = "";

            saborProduto.required = true;

            saborProduto.innerHTML =
                '<option value="">Selecione uma opção</option>' +
                sabores.map(sabor => `
                    <option value="${escaparHTML(sabor)}">
                        ${escaparHTML(sabor)}
                    </option>
                `).join("");

        } else {
            saborProduto.required = false;

            if (campoSabor) {
                campoSabor.style.display = "none";
            }
        }
    }

    renderizarCamposPersonalizacao(produtoAtual);

    abrirModal(modalPedido);
}

// =========================================
// ADICIONAR AO CARRINHO
// =========================================

function adicionarAoCarrinho(evento) {
    evento.preventDefault();

    if (!produtoAtual) {
        mostrarAviso("Selecione um produto.");
        return;
    }

    const quantidade = Number(quantidadeProduto?.value || 1);

    if (!Number.isInteger(quantidade) || quantidade < 1) {
        mostrarAviso("Informe uma quantidade válida.");
        return;
    }

    const sabor = saborProduto?.value || "";
    const sabores = obterSabores(produtoAtual);

    if (sabores.length > 0 && !sabor) {
        mostrarAviso("Selecione o sabor do produto.");
        saborProduto?.focus();
        return;
    }

    const personalizacoes = coletarPersonalizacoes(produtoAtual);

    if (personalizacoes === null) {
        return;
    }

    const precoBase = obterPrecoProduto(produtoAtual);

    const adicionais = personalizacoes.reduce((total, item) => {
        return total + obterValorNumerico(item.valor_adicional);
    }, 0);

    // O adicional é aplicado por unidade do produto.
    const preco = precoBase + adicionais;

    const item = {
        id: produtoAtual.id,
        nome: produtoAtual.name,
        preco_base: precoBase,
        adicionais,
        preco,
        quantidade,
        sabor,
        personalizacoes,
        observacoes: observacoes?.value.trim() || ""
    };

    carrinho.push(item);

    atualizarCarrinho();
    fecharPersonalizacao();

    mostrarAviso("Produto adicionado ao carrinho!");
}

// =========================================
// CARRINHO - CALCULAR TOTAL
// =========================================

function calcularTotal() {
    return carrinho.reduce((total, item) => {
        return total + item.preco * item.quantidade;
    }, 0);
}

// =========================================
// CARRINHO - ATUALIZAR
// =========================================

function atualizarCarrinho() {
    if (listaCarrinho) {
        if (carrinho.length === 0) {
            listaCarrinho.innerHTML =
                '<p class="carrinho-vazio">Seu carrinho está vazio.</p>';

        } else {
            listaCarrinho.innerHTML = carrinho.map((item, indice) => `
                <div class="item-carrinho">
                    <div class="item-carrinho-info">
                        <h3>${escaparHTML(item.nome)}</h3>

                        ${item.sabor ? `
                            <p>Sabor: ${escaparHTML(item.sabor)}</p>
                        ` : ""}

                        ${(item.personalizacoes || []).map(opcao => `
                            <p>
                                ${escaparHTML(opcao.nome)}:
                                ${escaparHTML(opcao.valor)}
                                ${opcao.valor_adicional > 0
                                    ? ` (+ ${formatarPreco(opcao.valor_adicional)})`
                                    : ""}
                            </p>
                        `).join("")}

                        ${item.observacoes ? `
                            <p>Observação: ${escaparHTML(item.observacoes)}</p>
                        ` : ""}

                        ${item.adicionais > 0 ? `
                            <p>
                                Adicionais por unidade:
                                ${formatarPreco(item.adicionais)}
                            </p>
                        ` : ""}

                        <p>
                            ${formatarPreco(item.preco)} cada
                        </p>
                    </div>

                    <div class="item-carrinho-acoes">
                        <button
                            type="button"
                            data-acao="diminuir"
                            data-indice="${indice}"
                            aria-label="Diminuir quantidade"
                        >−</button>

                        <span>${item.quantidade}</span>

                        <button
                            type="button"
                            data-acao="aumentar"
                            data-indice="${indice}"
                            aria-label="Aumentar quantidade"
                        >+</button>

                        <button
                            type="button"
                            data-acao="remover"
                            data-indice="${indice}"
                            aria-label="Remover produto"
                        >Remover</button>
                    </div>

                    <strong>
                        ${formatarPreco(item.preco * item.quantidade)}
                    </strong>
                </div>
            `).join("");
        }
    }

    const quantidadeTotal = carrinho.reduce(
        (total, item) => total + item.quantidade,
        0
    );

    if (contadorCarrinho) {
        contadorCarrinho.textContent = quantidadeTotal;
    }

    if (totalCarrinho) {
        totalCarrinho.textContent = formatarPreco(calcularTotal());
    }
}

// =========================================
// AÇÕES DOS ITENS DO CARRINHO
// =========================================

function alterarItemCarrinho(acao, indice) {
    const item = carrinho[indice];

    if (!item) return;

    if (acao === "aumentar") {
        item.quantidade++;

    } else if (acao === "diminuir") {
        item.quantidade--;

        if (item.quantidade <= 0) {
            carrinho.splice(indice, 1);
        }

    } else if (acao === "remover") {
        carrinho.splice(indice, 1);
    }

    atualizarCarrinho();
}

// =========================================
// FINALIZAR PEDIDO
// =========================================

async function finalizarPedido(evento) {
    evento.preventDefault();

    if (carrinho.length === 0) {
        mostrarAviso("Adicione produtos ao carrinho.");
        return;
    }

    const nome = nomeFinalizacao?.value.trim();
    const pagamento = pagamentoFinalizacao?.value;

    if (!nome) {
        mostrarAviso("Informe seu nome.");
        nomeFinalizacao?.focus();
        return;
    }

    if (!pagamento) {
        mostrarAviso("Selecione a forma de pagamento.");
        pagamentoFinalizacao?.focus();
        return;
    }

    if (!client) {
        mostrarAviso("Não foi possível conectar ao sistema de pedidos.");
        return;
    }

    const botaoFinalizar = formFinalizar?.querySelector('[type="submit"]');

    if (botaoFinalizar?.disabled) return;

    if (botaoFinalizar) {
        botaoFinalizar.disabled = true;
        botaoFinalizar.textContent = "Enviando...";
    }

    let abaWhatsApp = null;

    try {
        abaWhatsApp = window.open("about:blank", "_blank");

        const total = calcularTotal();

        const itensPedido = carrinho.map(item => ({
            produto_id: item.id,
            nome: item.nome,
            preco_base: item.preco_base,
            adicionais: item.adicionais,
            preco: item.preco,
            quantidade: item.quantidade,
            sabor: item.sabor,
            personalizacoes: item.personalizacoes || [],
            observacoes: item.observacoes
        }));

        let codigoRastreamento = null;
        let erroInsercao = null;

        for (let tentativa = 0; tentativa < 3; tentativa++) {
            codigoRastreamento = gerarCodigoRastreamento();

            const pedido = {
                customer_name: nome,
                payment_method: pagamento,
                items: itensPedido,
                total: total,
                status: "novo",
                tracking_code: codigoRastreamento
            };

            const { error } = await client
                .from("pedidos")
                .insert([pedido]);

            if (!error) {
                erroInsercao = null;
                break;
            }

            erroInsercao = error;

            if (error.code === "23505") {
                continue;
            }

            throw error;
        }

        if (erroInsercao) {
            throw erroInsercao;
        }

        const mensagemPedido = montarMensagemPedido(
            nome,
            pagamento,
            itensPedido,
            total,
            codigoRastreamento
        );

        const linkWhatsApp =
            `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensagemPedido)}`;

        carrinho = [];
        atualizarCarrinho();

        fecharCarrinho();
        formFinalizar?.reset();

        mostrarAviso(
            `Pedido registrado! Seu código é ${codigoRastreamento}`,
            10000
        );

        if (abaWhatsApp && !abaWhatsApp.closed) {
            abaWhatsApp.location.href = linkWhatsApp;
        } else {
            window.location.href = linkWhatsApp;
        }

    } catch (erro) {
        console.error("Erro ao finalizar pedido:", erro);

        mostrarAviso(
            "Não foi possível registrar o pedido. Tente novamente."
        );

        if (abaWhatsApp && !abaWhatsApp.closed) {
            abaWhatsApp.close();
        }

    } finally {
        if (botaoFinalizar) {
            botaoFinalizar.disabled = false;
            botaoFinalizar.textContent = "Finalizar pedido";
        }
    }
}

// =========================================
// MENSAGEM DO WHATSAPP
// =========================================

function montarMensagemPedido(nome, pagamento, itens, total, codigo) {
    let mensagem =
        `Olá! Gostaria de confirmar meu pedido na AT Doces e Afeto.\n\n`;

    mensagem += `*Nome:* ${nome}\n`;
    mensagem += `*Código do pedido:* ${codigo}\n`;
    mensagem += `*Forma de pagamento:* ${pagamento}\n\n`;

    mensagem += `*MEU PEDIDO:*\n`;

    itens.forEach(item => {
        mensagem += `\n• ${item.nome}\n`;
        mensagem += `Quantidade: ${item.quantidade}\n`;

        mensagem += `Preço base: ${formatarPreco(item.preco_base)}\n`;

        if (item.adicionais > 0) {
            mensagem += `Adicionais por unidade: ${formatarPreco(item.adicionais)}\n`;
        }

        mensagem += `Preço unitário: ${formatarPreco(item.preco)}\n`;

        if (item.sabor) {
            mensagem += `Sabor: ${item.sabor}\n`;
        }

        (item.personalizacoes || []).forEach(opcao => {
            mensagem += `${opcao.nome}: ${opcao.valor}`;

            if (opcao.valor_adicional > 0) {
                mensagem += ` (+ ${formatarPreco(opcao.valor_adicional)})`;
            }

            mensagem += "\n";
        });

        if (item.observacoes) {
            mensagem += `Observações: ${item.observacoes}\n`;
        }

        mensagem += `Subtotal: ${formatarPreco(item.preco * item.quantidade)}\n`;
    });

    mensagem += `\n*TOTAL: ${formatarPreco(total)}*`;
    mensagem += `\n\n*Código para acompanhar seu pedido:* ${codigo}`;
    mensagem += `\n\nAguardo a confirmação. Obrigado!`;

    return mensagem;
}

// =========================================
// WHATSAPP GERAL
// =========================================

function abrirWhatsApp(
    mensagem = "Olá! Gostaria de mais informações sobre os doces."
) {
    const link =
        `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensagem)}`;

    window.open(link, "_blank", "noopener,noreferrer");
}

function pedirGeral() {
    abrirWhatsApp();
}

// =========================================
// EVENTOS DOS PRODUTOS
// =========================================

listaProdutos?.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-produto-id]");

    if (!botao) return;

    const idProduto = botao.dataset.produtoId;

    if (idProduto) {
        abrirPersonalizacao(idProduto);
    }
});

// =========================================
// EVENTOS DO CARRINHO
// =========================================

listaCarrinho?.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-acao]");

    if (!botao) return;

    const acao = botao.dataset.acao;
    const indice = Number(botao.dataset.indice);

    alterarItemCarrinho(acao, indice);
});

// =========================================
// EVENTOS DOS FORMULÁRIOS
// =========================================

formPedido?.addEventListener("submit", adicionarAoCarrinho);

formFinalizar?.addEventListener("submit", finalizarPedido);

formConsultarPedido?.addEventListener("submit", consultarPedido);

// =========================================
// BOTÃO MOSTRAR MAIS
// =========================================

btnVerMais?.addEventListener("click", alternarProdutos);

// =========================================
// FECHAR MODAIS
// =========================================

obterModais().forEach(modal => {
    modal.addEventListener("click", evento => {
        if (evento.target === modal) {
            fecharModal(modal);
        }
    });
});

document.addEventListener("keydown", evento => {
    if (evento.key === "Escape") {
        fecharTodosModais();
    }
});

// =========================================
// COMPATIBILIDADE COM HTML
// =========================================

window.abrirCarrinho = abrirCarrinho;
window.fecharCarrinho = fecharCarrinho;
window.fecharPersonalizacao = fecharPersonalizacao;
window.pedirGeral = pedirGeral;
window.abrirWhatsApp = abrirWhatsApp;
window.abrirMeusPedidos = abrirMeusPedidos;
window.fecharMeusPedidos = fecharMeusPedidos;

// =========================================
// INICIALIZAÇÃO
// =========================================

addEventListener("DOMContentLoaded", () => {
    atualizarCarrinho();
    carregarProdutos();
});

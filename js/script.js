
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
// FORMATO: AT-A8K92M
// EXATAMENTE 6 CARACTERES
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
// ACEITA CÓDIGOS NOVOS E ANTIGOS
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

    // Novos códigos: 6 caracteres depois de AT-
    // Códigos antigos: continuam aceitos.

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
        console.log("Consultando pedido:", codigo);

        const { data, error } = await client.rpc(
            "consultar_pedido",
            { codigo: codigo }
        );

        console.log("Resposta do Supabase:", data);
        console.log("Erro do Supabase:", error);

        if (error) throw error;

        const pedido = Array.isArray(data) ? data[0] : data;

        console.log("Pedido encontrado:", pedido);

        if (!pedido) {
            mostrarResultadoPedido(
                "Pedido não encontrado",
                "Verifique o código informado. Se precisar, entre em contato pelo WhatsApp.",
                true
            );
            return;
        }

        console.log("Status recebido do Supabase:", pedido.status);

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

        const precoTexto = produto.price_from != null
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
                            data-produto-indice="${indice}"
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
// PERSONALIZAÇÃO DO PRODUTO
// =========================================

function obterSabores(produto) {
    if (Array.isArray(produto.flavors)) {
        return produto.flavors;
    }

    if (typeof produto.flavors === "string") {
        return produto.flavors
            .split(",")
            .map(sabor => sabor.trim())
            .filter(Boolean);
    }

    return [];
}

function abrirPersonalizacao(idProduto) {
    produtoAtual = produtos.find(produto =>
        String(produto.id) === String(idProduto)
    );

    if (!produtoAtual) {
        mostrarAviso("Produto não encontrado.");
        return;
    }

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

    const preco = obterPrecoProduto(produtoAtual);

    const item = {
        id: produtoAtual.id,
        nome: produtoAtual.name,
        preco,
        quantidade,
        sabor,
        observacoes: observacoes?.value.trim() || ""
    };

    carrinho.push(item);

    atualizarCarrinho();
    fecharPersonalizacao();

    mostrarAviso("Produto adicionado ao carrinho!");
}

// =========================================
// ATUALIZAR CARRINHO
// =========================================

function calcularTotal() {
    return carrinho.reduce((total, item) => {
        return total + item.preco * item.quantidade;
    }, 0);
}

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

                        ${item.observacoes ? `
                            <p>Observação: ${escaparHTML(item.observacoes)}</p>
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
            preco: item.preco,
            quantidade: item.quantidade,
            sabor: item.sabor,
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

            // Se o código já existir, gera outro.

            if (error.code === "23505") {
                continue;
            }

            throw error;
        }

        if (erroInsercao) {
            throw erroInsercao;
        }

        const mensagem = montarMensagemPedido(
            nome,
            pagamento,
            itensPedido,
            total,
            codigoRastreamento
        );

        const linkWhatsApp =
            `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensagem)}`;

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
        mensagem += `Preço: ${formatarPreco(item.preco)}\n`;

        if (item.sabor) {
            mensagem += `Sabor: ${item.sabor}\n`;
        }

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
    const botao = evento.target.closest("[data-produto-indice]");

    if (!botao) return;

    const indice = Number(botao.dataset.produtoIndice);
    const produto = produtos[indice];

    if (produto) {
        abrirPersonalizacao(produto.id);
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

document.addEventListener("DOMContentLoaded", () => {
    atualizarCarrinho();
    carregarProdutos();
});


/* =========================================
   AT DOCES E AFETO
   LOJA, PRODUTOS, CARRINHO E WHATSAPP
   Produtos carregados do Supabase
========================================= */

const numeroWhatsApp = "5581995026268";
const client = window.supabaseClient;

let produtos = [];
let carrinho = [];
let produtoAtual = null;
let temporizadorAviso = null;

const listaProdutos = document.getElementById("listaProdutos");
const modalPedido = document.getElementById("modalPedido");
const modalCarrinho = document.getElementById("modalCarrinho");

const formPedido = document.getElementById("formPedido");
const formFinalizar = document.getElementById("formFinalizar");

const saborProduto = document.getElementById("saborProduto");
const quantidadeProduto = document.getElementById("quantidadeProduto");
const observacoes = document.getElementById("observacoes");

/* =========================================
   FORMATAÇÃO
========================================= */

function formatarDinheiro(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

function validarWhatsApp() {
    const numero = numeroWhatsApp.replace(/\D/g, "");

    if (!numero || numero.length < 12 || numero.length > 13) {
        alert("Verifique o número do WhatsApp no arquivo script.js.");
        return null;
    }

    return numero;
}

/* =========================================
   AVISOS
========================================= */

function mostrarAviso(mensagem, titulo = "Tudo certo!") {
    let aviso = document.getElementById("avisoCarrinho");

    if (!aviso) {
        aviso = document.createElement("div");
        aviso.id = "avisoCarrinho";
        aviso.className = "aviso-carrinho";
        document.body.appendChild(aviso);
    }

    aviso.innerHTML = `
        <span class="icone-aviso">✓</span>
        <div class="texto-aviso">
            <strong>${escaparHTML(titulo)}</strong>
            <small>${escaparHTML(mensagem)}</small>
        </div>
    `;

    aviso.classList.remove("visivel");
    clearTimeout(temporizadorAviso);

    requestAnimationFrame(() => {
        aviso.classList.add("visivel");
    });

    temporizadorAviso = setTimeout(() => {
        aviso.classList.remove("visivel");
    }, 3000);
}

/* =========================================
   CARREGAR PRODUTOS DO SUPABASE
========================================= */

async function carregarProdutos() {
    if (!client) {
        listaProdutos.innerHTML = `
            <p class="mensagem-erro">
                Não foi possível conectar ao banco de dados.
                Verifique o arquivo supabase-config.js.
            </p>
        `;
        return;
    }

    listaProdutos.innerHTML = `
        <p class="mensagem-carregamento">
            Carregando nossas delícias...
        </p>
    `;

    const { data, error } = await client
        .from("produtos")
        .select("*")
        .eq("active", true)
        .order("sort_order", { ascending: true });

    if (error) {
        console.error("Erro ao carregar produtos:", error);

        listaProdutos.innerHTML = `
            <p class="mensagem-erro">
                Não foi possível carregar os produtos.
                Tente novamente mais tarde.
            </p>
        `;
        return;
    }

    produtos = data || [];
    renderizarProdutos();
}

/* =========================================
   MOSTRAR PRODUTOS NA TELA
========================================= */

function renderizarProdutos() {
    if (!listaProdutos) return;

    if (produtos.length === 0) {
        listaProdutos.innerHTML = `
            <p class="mensagem-carregamento">
                Nenhum produto disponível no momento.
            </p>
        `;

        document.getElementById("btnVerMais").hidden = true;
        return;
    }

    listaProdutos.innerHTML = produtos.map((produto, indice) => {
        const preco = produto.price === null || produto.price === undefined
            ? "Consulte o preço pelo WhatsApp"
            : `${produto.price_from ? "A partir de " : ""}${formatarDinheiro(produto.price)}${produto.price_unit ? " / " + escaparHTML(produto.price_unit) : ""}`;

        const imagem = produto.image_url || "";

        return `
            <article class="produto-card" ${indice >= 6 ? "hidden" : ""}>
                <img
                    src="${escaparHTML(imagem)}"
                    alt="${escaparHTML(produto.name)}"
                    loading="lazy"
                    onerror="this.src='https://placehold.co/600x400/F7EBDD/75451F?text=AT+Doces+e+Afeto'"
                >

                <div class="produto-info">
                    <h3>${escaparHTML(produto.name)}</h3>

                    <p>${escaparHTML(produto.description || "")}</p>

                    <strong>${preco}</strong>

                    <button
                        type="button"
                        onclick="abrirPersonalizacao('${escaparHTML(produto.id)}')">
                        ${produto.price === null || produto.price === undefined
                            ? "Consultar pelo WhatsApp"
                            : "Personalizar pedido"}
                    </button>
                </div>
            </article>
        `;
    }).join("");

    const botao = document.getElementById("btnVerMais");
    const existemMais = produtos.length > 6;

    botao.hidden = !existemMais;
    botao.textContent = "Ver mais produtos";
    botao.setAttribute("aria-expanded", "false");
}

/* =========================================
   VER MAIS PRODUTOS
========================================= */

function alternarProdutos() {
    const cards = listaProdutos.querySelectorAll(".produto-card");
    const botao = document.getElementById("btnVerMais");

    const vaiMostrar = botao.getAttribute("aria-expanded") !== "true";

    cards.forEach((card, indice) => {
        card.hidden = indice >= 6 && !vaiMostrar;
    });

    botao.setAttribute("aria-expanded", String(vaiMostrar));
    botao.textContent = vaiMostrar
        ? "Ver menos produtos"
        : "Ver mais produtos";
}

/* =========================================
   ABRIR PERSONALIZAÇÃO
========================================= */

function abrirPersonalizacao(idProduto) {
    produtoAtual = produtos.find(produto => produto.id === idProduto);

    if (!produtoAtual) {
        mostrarAviso("Não foi possível localizar esse produto.", "Atenção");
        return;
    }

    if (produtoAtual.price === null || produtoAtual.price === undefined) {
        const numero = validarWhatsApp();
        if (!numero) return;

        const mensagem = `Olá! Gostaria de consultar o preço de ${produtoAtual.name}.`;
        const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;

        window.open(url, "_blank", "noopener,noreferrer");
        return;
    }

    document.getElementById("nomeProduto").textContent = produtoAtual.name;

    saborProduto.innerHTML = `
        <option value="">Selecione um sabor</option>
    `;

    const sabores = Array.isArray(produtoAtual.flavors)
        ? produtoAtual.flavors
        : [];

    sabores.forEach(sabor => {
        const opcao = document.createElement("option");
        opcao.value = sabor;
        opcao.textContent = sabor;
        saborProduto.appendChild(opcao);
    });

    if (sabores.length === 0) {
        const opcao = document.createElement("option");
        opcao.value = "Tradicional";
        opcao.textContent = "Tradicional";
        saborProduto.appendChild(opcao);
    }

    quantidadeProduto.value = 1;
    observacoes.value = "";

    modalPedido.classList.add("ativo");
    modalPedido.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}

/* =========================================
   FECHAR PERSONALIZAÇÃO
========================================= */

function fecharPersonalizacao() {
    modalPedido.classList.remove("ativo");
    modalPedido.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    produtoAtual = null;
}

/* =========================================
   ADICIONAR AO CARRINHO
========================================= */

formPedido.addEventListener("submit", event => {
    event.preventDefault();

    if (!produtoAtual) return;

    const sabor = saborProduto.value;
    const quantidade = Number(quantidadeProduto.value);
    const observacao = observacoes.value.trim();

    if (!sabor || !Number.isInteger(quantidade) || quantidade < 1) {
        alert("Selecione um sabor e informe uma quantidade válida.");
        return;
    }

    const preco = Number(produtoAtual.price);

    if (!Number.isFinite(preco) || preco < 0) {
        alert("O preço deste produto precisa ser configurado.");
        return;
    }

    carrinho.push({
        product_id: produtoAtual.id,
        produto: produtoAtual.name,
        sabor,
        quantidade,
        observacoes: observacao,
        preco
    });

    atualizarCarrinho();
    fecharPersonalizacao();
    mostrarAviso("Seu doce foi colocado no carrinho.", "Produto adicionado!");
});

/* =========================================
   ATUALIZAR CARRINHO
========================================= */

function calcularTotal() {
    return carrinho.reduce((total, item) => {
        return total + item.preco * item.quantidade;
    }, 0);
}

function atualizarCarrinho() {
    const lista = document.getElementById("listaCarrinho");
    const contador = document.getElementById("contadorCarrinho");
    const totalElemento = document.getElementById("totalCarrinho");

    const quantidadeTotal = carrinho.reduce((total, item) => {
        return total + item.quantidade;
    }, 0);

    contador.textContent = quantidadeTotal;
    totalElemento.textContent = formatarDinheiro(calcularTotal());

    if (carrinho.length === 0) {
        lista.innerHTML = `
            <div class="carrinho-vazio">
                Seu carrinho está vazio.
                Escolha seus doces favoritos! ❤️
            </div>
        `;
        return;
    }

    lista.innerHTML = carrinho.map((item, indice) => `
        <div class="item-carrinho">
            <div class="item-carrinho-info">
                <h3>${escaparHTML(item.produto)}</h3>

                <p>Sabor: ${escaparHTML(item.sabor)}</p>
                <p>Quantidade: ${item.quantidade}</p>
                <p>Valor unitário: ${formatarDinheiro(item.preco)}</p>

                ${item.observacoes
                    ? `<p>Observações: ${escaparHTML(item.observacoes)}</p>`
                    : ""}

                <strong>
                    ${formatarDinheiro(item.preco * item.quantidade)}
                </strong>

                <div class="item-carrinho-acoes">
                    <button type="button" onclick="alterarQuantidade(${indice}, -1)">−</button>

                    <span>${item.quantidade}</span>

                    <button type="button" onclick="alterarQuantidade(${indice}, 1)">+</button>

                    <button
                        type="button"
                        class="remover-item"
                        onclick="removerItem(${indice})">
                        Remover
                    </button>
                </div>
            </div>
        </div>
    `).join("");
}

/* =========================================
   ALTERAR QUANTIDADE
========================================= */

function alterarQuantidade(indice, alteracao) {
    if (!carrinho[indice]) return;

    carrinho[indice].quantidade += alteracao;

    if (carrinho[indice].quantidade <= 0) {
        carrinho.splice(indice, 1);
    }

    atualizarCarrinho();
}

/* =========================================
   REMOVER ITEM
========================================= */

function removerItem(indice) {
    if (!carrinho[indice]) return;

    carrinho.splice(indice, 1);
    atualizarCarrinho();
}

/* =========================================
   ABRIR E FECHAR CARRINHO
========================================= */

function abrirCarrinho() {
    atualizarCarrinho();

    modalCarrinho.classList.add("ativo");
    modalCarrinho.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}

function fecharCarrinho() {
    modalCarrinho.classList.remove("ativo");
    modalCarrinho.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
}

/* =========================================
   FINALIZAR PEDIDO
========================================= */

formFinalizar.addEventListener("submit", async event => {
    event.preventDefault();

    if (carrinho.length === 0) {
        alert("Adicione pelo menos um produto ao carrinho.");
        return;
    }

    const nome = document.getElementById("nomeFinalizacao").value.trim();
    const pagamento = document.getElementById("pagamentoFinalizacao").value;
    const numero = validarWhatsApp();

    if (!nome || !pagamento || !numero) return;

    if (!client) {
        alert("Não foi possível conectar ao sistema de pedidos.");
        return;
    }

    const total = calcularTotal();

    const pedido = {
        customer_name: nome,
        payment_method: pagamento,
        items: carrinho.map(item => ({
            product_id: item.product_id,
            name: item.produto,
            flavor: item.sabor,
            quantity: item.quantidade,
            unit_price: item.preco,
            subtotal: item.preco * item.quantidade,
            observations: item.observacoes
        })),
        total,
        status: "novo"
    };

    let mensagem = "🍰 *NOVO PEDIDO - AT DOCES E AFETO* ❤️\n\n";
    mensagem += `👤 *Cliente:* ${nome}\n\n`;
    mensagem += "🛍️ *PRODUTOS DO PEDIDO:*\n\n";

    carrinho.forEach((item, indice) => {
        mensagem += `*${indice + 1}. ${item.produto}*\n`;
        mensagem += `😋 Sabor: ${item.sabor}\n`;
        mensagem += `📦 Quantidade: ${item.quantidade}\n`;
        mensagem += `💰 Valor unitário: ${formatarDinheiro(item.preco)}\n`;
        mensagem += `Subtotal: ${formatarDinheiro(item.preco * item.quantidade)}\n`;

        if (item.observacoes) {
            mensagem += `📝 Observações: ${item.observacoes}\n`;
        }

        mensagem += "\n";
    });

    mensagem += `💵 *TOTAL: ${formatarDinheiro(total)}*\n`;
    mensagem += `💳 *Forma de pagamento:* ${pagamento}\n\n`;
    mensagem += "Aguardo a confirmação do pedido! ❤️";

    const urlWhatsApp =
        `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;

    const botao = formFinalizar.querySelector('button[type="submit"]');
    botao.disabled = true;
    botao.textContent = "Salvando pedido...";

    try {
        const { error } = await client
            .from("pedidos")
            .insert([pedido]);

        if (error) {
            console.error("Erro ao salvar pedido:", error);
            alert("Não foi possível registrar seu pedido. Tente novamente.");
            return;
        }

        carrinho = [];
        atualizarCarrinho();
        fecharCarrinho();
        formFinalizar.reset();

        window.open(urlWhatsApp, "_blank", "noopener,noreferrer");

        mostrarAviso("Seu pedido foi registrado.", "Pedido salvo!");

    } catch (erro) {
        console.error("Erro ao finalizar:", erro);
        alert("Ocorreu um erro ao finalizar seu pedido.");
    } finally {
        botao.disabled = false;
        botao.textContent = "Finalizar pedido pelo WhatsApp";
    }
});

/* =========================================
   WHATSAPP GERAL
========================================= */

function pedirGeral() {
    const numero = validarWhatsApp();
    if (!numero) return;

    const mensagem =
        "Olá! Gostaria de fazer uma encomenda na AT Doces e Afeto.";

    const url =
        `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;

    window.open(url, "_blank", "noopener,noreferrer");
}

/* =========================================
   FECHAR MODAIS
========================================= */

modalPedido.addEventListener("click", event => {
    if (event.target === modalPedido) {
        fecharPersonalizacao();
    }
});

modalCarrinho.addEventListener("click", event => {
    if (event.target === modalCarrinho) {
        fecharCarrinho();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        fecharPersonalizacao();
        fecharCarrinho();
    }
});

/* =========================================
   DISPONIBILIZAR FUNÇÕES PARA OS BOTÕES
========================================= */

window.abrirPersonalizacao = abrirPersonalizacao;
window.fecharPersonalizacao = fecharPersonalizacao;
window.abrirCarrinho = abrirCarrinho;
window.fecharCarrinho = fecharCarrinho;
window.alterarQuantidade = alterarQuantidade;
window.removerItem = removerItem;
window.pedirGeral = pedirGeral;
window.alternarProdutos = alternarProdutos;

/* =========================================
   INICIALIZAÇÃO
========================================= */

atualizarCarrinho();
carregarProdutos();

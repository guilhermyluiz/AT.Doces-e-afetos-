
/* =================================
   AT DOCES E AFETO — LOJA
   Integração com Supabase
================================= */

const numeroWhatsApp = "5581995026268";
const client = window.supabaseClient;

let produtos = [];
let carrinho = [];
let produtoAtual = null;
let temporizadorAviso = null;

const PRODUTOS_VISIVEIS_INICIO = 6;

/* =================================
   UTILITÁRIOS
================================= */

function elemento(id) {
    return document.getElementById(id);
}

function formatarDinheiro(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, function (c) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[c];
    });
}

function urlSegura(url) {
    try {
        const endereco = new URL(String(url || ""));
        return ["http:", "https:"].includes(endereco.protocol)
            ? endereco.href
            : "";
    } catch {
        return "";
    }
}

function textoPreco(produto) {
    if (produto.price === null || produto.price === undefined) {
        return "Consulte o preço";
    }

    return (produto.price_from ? "A partir de " : "") +
        formatarDinheiro(produto.price) +
        (produto.price_unit ? " " + produto.price_unit : "");
}

function validarWhatsApp() {
    const numero = numeroWhatsApp.replace(/\D/g, "");

    if (!numero || numero.length < 12 || numero.length > 13) {
        alert("Verifique o número do WhatsApp no arquivo script.js.");
        return null;
    }

    return numero;
}

function mostrarErro(mensagem) {
    console.error(mensagem);
}

/* =================================
   CATÁLOGO
================================= */

async function carregarProdutos() {
    const grid = elemento("produtosGrid");
    const containerMais = elemento("verMaisContainer");

    if (!grid) return;

    if (!client) {
        grid.innerHTML = mensagemErroCardapio();
        return;
    }

    grid.innerHTML = `
        <p class="produtos-status">
            Carregando nossos doces...
        </p>
    `;

    try {
        const { data, error } = await client
            .from("produtos")
            .select(`
                id,
                name,
                description,
                price,
                price_unit,
                price_from,
                flavors,
                image_url
            `)
            .eq("active", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true });

        if (error) throw error;

        produtos = data || [];
        renderizarProdutos();

    } catch (error) {
        mostrarErro("Erro ao carregar produtos: " + error.message);

        grid.innerHTML = mensagemErroCardapio();

        if (containerMais) {
            containerMais.hidden = true;
        }
    }
}

function mensagemErroCardapio() {
    return `
        <p class="produtos-status">
            Não foi possível carregar o cardápio agora.
            Fale com a gente pelo WhatsApp! ❤️
        </p>
    `;
}

function renderizarProdutos() {
    const grid = elemento("produtosGrid");
    const containerMais = elemento("verMaisContainer");

    if (!grid) return;

    if (!produtos.length) {
        grid.innerHTML = `
            <p class="produtos-status">
                Novidades chegando em breve. 💗
            </p>
        `;

        if (containerMais) containerMais.hidden = true;
        return;
    }

    grid.innerHTML = produtos.map(function (produto, indice) {
        const extra = indice >= PRODUTOS_VISIVEIS_INICIO;
        const imagem = urlSegura(produto.image_url);

        return `
            <article class="produto-card${extra ? " produto-extra" : ""}"
                ${extra ? "hidden" : ""}>

                ${
                    imagem
                    ? `
                        <img
                            src="${escaparHTML(imagem)}"
                            alt="${escaparHTML(produto.name)}"
                            loading="lazy"
                        >
                    `
                    : `
                        <div class="produto-imagem-vazia">
                            <span>🍰</span>
                        </div>
                    `
                }

                <div class="produto-info">

                    <h3>${escaparHTML(produto.name)}</h3>

                    <p>${escaparHTML(produto.description)}</p>

                    <strong>${escaparHTML(textoPreco(produto))}</strong>

                    <button
                        type="button"
                        data-produto="${escaparHTML(produto.id)}">

                        Personalizar pedido

                    </button>

                </div>
            </article>
        `;
    }).join("");

    if (containerMais) {
        containerMais.hidden =
            produtos.length <= PRODUTOS_VISIVEIS_INICIO;
    }

    const botao = elemento("btnVerMais");

    if (botao) {
        botao.setAttribute("aria-expanded", "false");
        botao.textContent = "Ver mais produtos";
    }
}

/* =================================
   EVENTOS DOS PRODUTOS
================================= */

elemento("produtosGrid")?.addEventListener("click", function (event) {
    const botao = event.target.closest("button[data-produto]");

    if (!botao) return;

    abrirPersonalizacao(botao.dataset.produto);
});

/* =================================
   NOTIFICAÇÃO
================================= */

function mostrarAvisoCarrinho() {
    let aviso = elemento("avisoCarrinho");

    if (!aviso) {
        aviso = document.createElement("div");

        aviso.id = "avisoCarrinho";
        aviso.className = "aviso-carrinho";

        aviso.innerHTML = `
            <span class="icone-aviso">✓</span>

            <div class="texto-aviso">
                <strong>Produto adicionado!</strong>
                <small>Seu doce foi colocado no carrinho.</small>
            </div>
        `;

        document.body.appendChild(aviso);
    }

    aviso.classList.remove("visivel");

    clearTimeout(temporizadorAviso);

    requestAnimationFrame(function () {
        aviso.classList.add("visivel");
    });

    temporizadorAviso = setTimeout(function () {
        aviso.classList.remove("visivel");
    }, 2500);
}

/* =================================
   PERSONALIZAÇÃO
================================= */

function abrirPersonalizacao(idProduto) {
    const produto = produtos.find(function (item) {
        return String(item.id) === String(idProduto);
    });

    if (!produto) return;

    const modal = elemento("modalPedido");
    const select = elemento("saborProduto");

    if (!modal || !select) return;

    produtoAtual = produto;

    elemento("nomeProduto").textContent = produto.name;

    select.innerHTML = `
        <option value="">Selecione um sabor</option>
    `;

    const sabores = Array.isArray(produto.flavors) &&
        produto.flavors.length
        ? produto.flavors
        : ["Tradicional"];

    sabores.forEach(function (sabor) {
        const opcao = document.createElement("option");

        opcao.value = sabor;
        opcao.textContent = sabor;

        select.appendChild(opcao);
    });

    elemento("quantidadeProduto").value = 1;
    elemento("observacoes").value = "";

    modal.classList.add("ativo");
    modal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";
}

function fecharPersonalizacao() {
    const modal = elemento("modalPedido");

    if (!modal) return;

    modal.classList.remove("ativo");
    modal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";

    produtoAtual = null;
}

/* =================================
   ADICIONAR AO CARRINHO
================================= */

elemento("formPedido")?.addEventListener("submit", function (event) {
    event.preventDefault();

    if (!produtoAtual) return;

    const sabor = elemento("saborProduto").value;
    const quantidade = Number(elemento("quantidadeProduto").value);
    const observacoes = elemento("observacoes").value.trim();

    if (!sabor || !Number.isInteger(quantidade) || quantidade < 1) {
        alert("Selecione um sabor e informe uma quantidade válida.");
        return;
    }

    if (
        produtoAtual.price === null ||
        produtoAtual.price === undefined ||
        !Number.isFinite(Number(produtoAtual.price))
    ) {
        alert(
            "O preço deste produto varia. Entre em contato pelo WhatsApp para combinar."
        );
        return;
    }

    carrinho.push({
        produto: produtoAtual.name,
        sabor: sabor,
        quantidade: quantidade,
        observacoes: observacoes,
        preco: Number(produtoAtual.price)
    });

    atualizarCarrinho();
    fecharPersonalizacao();
    mostrarAvisoCarrinho();
});

/* =================================
   CARRINHO
================================= */

function atualizarCarrinho() {
    const lista = elemento("listaCarrinho");
    const contador = elemento("contadorCarrinho");
    const totalElemento = elemento("totalCarrinho");

    if (!lista || !contador || !totalElemento) return;

    const quantidadeTotal = carrinho.reduce(function (total, item) {
        return total + item.quantidade;
    }, 0);

    const valorTotal = carrinho.reduce(function (total, item) {
        return total + item.preco * item.quantidade;
    }, 0);

    contador.textContent = quantidadeTotal;
    totalElemento.textContent = formatarDinheiro(valorTotal);

    if (!carrinho.length) {
        lista.innerHTML = `
            <div class="carrinho-vazio">
                Seu carrinho está vazio.
                Escolha seus doces favoritos! ❤️
            </div>
        `;

        return;
    }

    lista.innerHTML = carrinho.map(function (item, indice) {
        return `
            <div class="item-carrinho">

                <div class="item-carrinho-info">

                    <h3>${escaparHTML(item.produto)}</h3>

                    <p>Sabor: ${escaparHTML(item.sabor)}</p>

                    <p>Quantidade: ${item.quantidade}</p>

                    <p>Valor unitário: ${formatarDinheiro(item.preco)}</p>

                    ${
                        item.observacoes
                        ? `<p>Observações: ${escaparHTML(item.observacoes)}</p>`
                        : ""
                    }

                    <strong>
                        ${formatarDinheiro(item.preco * item.quantidade)}
                    </strong>

                    <div class="item-carrinho-acoes">

                        <button type="button"
                            data-acao="diminuir"
                            data-indice="${indice}"
                            aria-label="Diminuir quantidade">−</button>

                        <span>${item.quantidade}</span>

                        <button type="button"
                            data-acao="aumentar"
                            data-indice="${indice}"
                            aria-label="Aumentar quantidade">+</button>

                        <button type="button"
                            class="remover-item"
                            data-acao="remover"
                            data-indice="${indice}">

                            Remover

                        </button>

                    </div>

                </div>

            </div>
        `;
    }).join("");
}

elemento("listaCarrinho")?.addEventListener("click", function (event) {
    const botao = event.target.closest("button[data-acao]");

    if (!botao) return;

    const indice = Number(botao.dataset.indice);
    const acao = botao.dataset.acao;

    if (!Number.isInteger(indice) || !carrinho[indice]) return;

    if (acao === "aumentar") {
        alterarQuantidade(indice, 1);
    }

    if (acao === "diminuir") {
        alterarQuantidade(indice, -1);
    }

    if (acao === "remover") {
        removerItem(indice);
    }
});

function alterarQuantidade(indice, alteracao) {
    if (!carrinho[indice]) return;

    carrinho[indice].quantidade += alteracao;

    if (carrinho[indice].quantidade <= 0) {
        carrinho.splice(indice, 1);
    }

    atualizarCarrinho();
}

function removerItem(indice) {
    if (!carrinho[indice]) return;

    carrinho.splice(indice, 1);

    atualizarCarrinho();
}

function abrirCarrinho() {
    atualizarCarrinho();

    const modal = elemento("modalCarrinho");

    if (!modal) return;

    modal.classList.add("ativo");
    modal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";
}

function fecharCarrinho() {
    const modal = elemento("modalCarrinho");

    if (!modal) return;

    modal.classList.remove("ativo");
    modal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";
}

/* =================================
   SALVAR PEDIDO NO SUPABASE
================================= */

async function salvarPedido(nome, pagamento, itens, total) {
    if (!client) {
        throw new Error("Supabase não conectado.");
    }

    const { error } = await client
        .from("pedidos")
        .insert({
            customer_name: nome,
            payment_method: pagamento,
            items: itens,
            total: total
        });

    if (error) throw error;
}

/* =================================
   FINALIZAR PEDIDO
================================= */

elemento("formFinalizar")?.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!carrinho.length) {
        alert("Adicione pelo menos um produto ao carrinho.");
        return;
    }

    const nome = elemento("nomeFinalizacao").value.trim();
    const pagamento = elemento("pagamentoFinalizacao").value;
    const numero = validarWhatsApp();

    if (!nome || !pagamento || !numero) return;

    const botao = this.querySelector('button[type="submit"]');

    if (botao.disabled) return;

    const total = carrinho.reduce(function (soma, item) {
        return soma + item.preco * item.quantidade;
    }, 0);

    const itensPedido = carrinho.map(function (item) {
        return { ...item };
    });

    let mensagem = `*NOVO PEDIDO - AT DOCES E AFETO* 🩷\n\n`;
    mensagem += `*Cliente:* ${nome}\n\n`;
    mensagem += `*PRODUTOS DO PEDIDO:*\n\n`;

    itensPedido.forEach(function (item, indice) {
        mensagem += `*${indice + 1}. ${item.produto}*\n`;
        mensagem += `Sabor: ${item.sabor}\n`;
        mensagem += `Quantidade: ${item.quantidade}\n`;
        mensagem += `Valor unitário: ${formatarDinheiro(item.preco)}\n`;
        mensagem += `Subtotal: ${formatarDinheiro(item.preco * item.quantidade)}\n`;

        if (item.observacoes) {
            mensagem += `Observações: ${item.observacoes}\n`;
        }

        mensagem += "\n";
    });

    mensagem += `💵 *TOTAL: ${formatarDinheiro(total)}*\n`;
    mensagem += `💳 *Forma de pagamento:* ${pagamento}\n\n`;
    mensagem += `Aguardo a confirmação do pedido!`;

    const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;

    /*
       Abre o WhatsApp imediatamente para evitar
       bloqueio de pop-up pelo navegador.
    */

    const janelaWhatsApp = window.open(url, "_blank");

    if (janelaWhatsApp) {
        janelaWhatsApp.opener = null;
    }

    botao.disabled = true;
    botao.textContent = "Registrando pedido...";

    try {
        await salvarPedido(nome, pagamento, itensPedido, total);

        carrinho = [];

        atualizarCarrinho();
        fecharCarrinho();

        elemento("formFinalizar").reset();

    } catch (error) {
        console.error("Erro ao salvar pedido:", error);

        alert(
            "O WhatsApp foi aberto, mas não conseguimos registrar o pedido no banco. Avise-nos ao enviar a mensagem."
        );

    } finally {
        botao.disabled = false;
        botao.textContent = "Finalizar pedido pelo WhatsApp";
    }
});

/* =================================
   MODAIS
================================= */

elemento("modalPedido")?.addEventListener("click", function (event) {
    if (event.target === this) {
        fecharPersonalizacao();
    }
});

elemento("modalCarrinho")?.addEventListener("click", function (event) {
    if (event.target === this) {
        fecharCarrinho();
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        fecharPersonalizacao();
        fecharCarrinho();
    }
});

/* =================================
   WHATSAPP GERAL
================================= */

function pedirGeral() {
    const numero = validarWhatsApp();

    if (!numero) return;

    const mensagem =
        "Olá! Gostaria de fazer uma encomenda na AT Doces e Afeto.";

    window.open(
        `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`,
        "_blank"
    );
}

/* =================================
   VER MAIS PRODUTOS
================================= */

function alternarProdutos() {
    const extras = document.querySelectorAll(".produto-extra");
    const botao = elemento("btnVerMais");

    if (!botao) return;

    const vaiMostrar =
        botao.getAttribute("aria-expanded") !== "true";

    extras.forEach(function (produto) {
        produto.hidden = !vaiMostrar;
    });

    botao.setAttribute("aria-expanded", String(vaiMostrar));

    botao.textContent = vaiMostrar
        ? "Ver menos produtos"
        : "Ver mais produtos";
}

/* =================================
   INICIALIZAÇÃO
================================= */

atualizarCarrinho();
carregarProdutos();

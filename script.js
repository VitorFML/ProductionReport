Chart.defaults.color = '#64748B'; 
Chart.defaults.font.family = 'Segoe UI, Roboto, sans-serif';

let chartHora;
let cacheDadosGerais = null;
let periodoAtual = { inicio: "", fim: "", multiplosDias: false };

const DIAS_MAXIMOS_PERIODO = 14; // 2 semanas: cada dia é uma consulta ao JEMS

// Monta a data YYYY-MM-DD no fuso local (toISOString usaria UTC e pode trocar o dia)
function dataLocalStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function somarDias(dataStr, dias) {
    const d = new Date(`${dataStr}T12:00:00`);
    d.setDate(d.getDate() + dias);
    return dataLocalStr(d);
}

// Último dia permitido para o "Até": 14 dias de produção contando o "De"
function limiteFimPeriodo(inicioStr) {
    return somarDias(inicioStr, DIAS_MAXIMOS_PERIODO - 1);
}

// Mantém o "Até" sempre dentro do intervalo permitido em relação ao "De"
function ajustarLimitesPeriodo() {
    const inputInicio = document.getElementById('data-inicio');
    const inputFim = document.getElementById('data-fim');
    if (!inputInicio.value) return;

    const limite = limiteFimPeriodo(inputInicio.value);
    inputFim.min = inputInicio.value;
    inputFim.max = limite;

    if (!inputFim.value || inputFim.value < inputInicio.value) inputFim.value = inputInicio.value;
    if (inputFim.value > limite) inputFim.value = limite;

    // Mostra até que dia o "Até" pode ir; no calendário os dias fora do limite ficam desabilitados
    const [, mes, dia] = limite.split("-");
    document.getElementById("periodo-limite").textContent = `máx. 2 semanas · até ${dia}/${mes}`;
    inputFim.title = `Até (no máximo ${dia}/${mes}, 2 semanas a partir do início)`;

    atualizarAvisoCliente();
}

function clienteSelecionado() {
    const btnClienteAtivo = document.querySelector('.btn-toggle.active');
    return btnClienteAtivo ? btnClienteAtivo.getAttribute('data-value') : "";
}

// O JEMS só devolve períodos maiores que 24h quando há cliente: avisa antes de gastar uma requisição
function precisaSelecionarCliente() {
    const inicio = document.getElementById('data-inicio').value;
    const fim = document.getElementById('data-fim').value;
    return inicio !== fim && clienteSelecionado() === "";
}

function atualizarAvisoCliente() {
    const precisa = precisaSelecionarCliente();
    document.getElementById('aviso-cliente').hidden = !precisa;
    document.getElementById('cliente-group').classList.toggle('alerta', precisa);
    document.getElementById('btn-gerar').disabled = precisa || consultaEmAndamento;
}

let consultaEmAndamento = false;

document.addEventListener("DOMContentLoaded", () => {
    const hojeStr = dataLocalStr(new Date());
    document.getElementById('data-inicio').value = hojeStr;
    document.getElementById('data-fim').value = hojeStr;
    ajustarLimitesPeriodo();

    document.getElementById('data-inicio').addEventListener('change', ajustarLimitesPeriodo);
    document.getElementById('data-fim').addEventListener('change', ajustarLimitesPeriodo);

    const toggleButtons = document.querySelectorAll('.btn-toggle');
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const clickedBtn = e.currentTarget; 
            toggleButtons.forEach(b => b.classList.remove('active'));
            clickedBtn.classList.add('active');
            atualizarAvisoCliente();
        });
    });
});

function ordenarHorasTurno(chaves) {
    return chaves.sort((a, b) => {
        let horaA = parseInt(a.substring(0, 2));
        let horaB = parseInt(b.substring(0, 2));
        let pesoA = horaA < 6 ? horaA + 24 : horaA;
        let pesoB = horaB < 6 ? horaB + 24 : horaB;
        return pesoA - pesoB;
    });
}

function formatarNomeFamilia(nomeOriginal) {
    if (!nomeOriginal) return "N/D";
    
    // Lista de palavras genéricas que você quer abstrair
    const palavrasIgnoradas = ["SCOOTER", "BIKE", "MOTO", "EMOTORS", "YADEA"]; 
    
    let partes = nomeOriginal.trim().split(' ');
    
    // Filtra mantendo apenas as palavras que NÃO estão na lista de ignoradas
    let partesFiltradas = partes.filter(palavra => !palavrasIgnoradas.includes(palavra.toUpperCase()));
    
    // Se sobrar alguma palavra após o filtro, retorna elas
    if (partesFiltradas.length > 0) {
        return partesFiltradas.join(' ');
    }
    
    // Se a filtração apagar tudo (ex: o nome era APENAS "YADEA"), retorna o original para não ficar vazio
    return nomeOriginal; 
}

// Converte o nome da cor (EMOTORS COLOR) em uma amostra visual
function corParaHex(nomeCor) {
    const mapaCores = {
        "PRETO": "#111827", "PRETA": "#111827", "BLACK": "#111827",
        "BRANCO": "#F8FAFC", "BRANCA": "#F8FAFC", "WHITE": "#F8FAFC",
        "CINZA": "#9CA3AF", "GRAFITE": "#4B5563", "GREY": "#9CA3AF", "GRAY": "#9CA3AF",
        "PRATA": "#CBD5E1", "SILVER": "#CBD5E1",
        "VERMELHO": "#DC2626", "VERMELHA": "#DC2626", "RED": "#DC2626", "VINHO": "#7F1D1D",
        "AZUL": "#2563EB", "BLUE": "#2563EB", "AZUL CLARO": "#60A5FA", "AZUL MARINHO": "#1E3A8A",
        "VERDE": "#16A34A", "GREEN": "#16A34A",
        "AMARELO": "#FACC15", "AMARELA": "#FACC15", "YELLOW": "#FACC15",
        "LARANJA": "#F97316", "ORANGE": "#F97316",
        "ROSA": "#EC4899", "PINK": "#EC4899",
        "ROXO": "#7C3AED", "LILAS": "#C084FC", "LILÁS": "#C084FC",
        "MARROM": "#7C4A2D", "BROWN": "#7C4A2D",
        "BEGE": "#D6C4A8", "CREME": "#F5EBD7", "DOURADO": "#CA8A04"
    };
    const nome = (nomeCor || "").toUpperCase().trim();
    if (mapaCores[nome]) return mapaCores[nome];
    // Nomes compostos (ex: "PRETO FOSCO") usam a primeira palavra conhecida
    const palavra = nome.split(' ').find(p => mapaCores[p]);
    return palavra ? mapaCores[palavra] : null;
}

function chipCorHTML(nomeCor, qtd) {
    const hex = corParaHex(nomeCor);
    const amostra = hex
        ? `<span class="color-swatch" style="background:${hex};"></span>`
        : `<span class="color-swatch color-swatch-unknown"></span>`;
    return `<span class="color-chip" title="${nomeCor}: ${qtd}">${amostra}${nomeCor}<b>${qtd}</b></span>`;
}

function listaChipsCores(porCor) {
    if (!porCor) return '';
    return Object.keys(porCor)
        .sort((a, b) => porCor[b] - porCor[a])
        .map(cor => chipCorHTML(cor, porCor[cor]))
        .join('');
}

async function buscarDadosCustomizados() {
    const dataInicio = document.getElementById('data-inicio').value;
    const dataFim = document.getElementById('data-fim').value;
    const statusBadge = document.getElementById('status-conexao');
    if (!dataInicio || !dataFim) return;

    if (dataFim < dataInicio) {
        statusBadge.innerHTML = '<span class="status-indicator"></span> DATA FINAL ANTES DA INICIAL';
        statusBadge.style.color = '#F59E0B';
        return;
    }
    if (dataFim > limiteFimPeriodo(dataInicio)) {
        statusBadge.innerHTML = '<span class="status-indicator"></span> PERÍODO MÁXIMO: 2 SEMANAS';
        statusBadge.style.color = '#F59E0B';
        return;
    }

    if (precisaSelecionarCliente()) {
        atualizarAvisoCliente();
        statusBadge.innerHTML = '<span class="status-indicator"></span> SELECIONE UM CLIENTE';
        statusBadge.style.color = '#F59E0B';
        return;
    }
    // Evita disparar a mesma consulta várias vezes com cliques repetidos
    if (consultaEmAndamento) return;

    const routeStep = document.getElementById('routestep-select').value;
    const turno = document.getElementById('turno-select').value;
    const cliente = clienteSelecionado();

    // Dia de produção vai das 06:00 do primeiro dia até 05:59:59 do dia seguinte ao último
    const startFormatado = encodeURIComponent(`${dataInicio}T06:00:00`);
    const endFormatado = encodeURIComponent(`${somarDias(dataFim, 1)}T05:59:59`);

    periodoAtual = { inicio: dataInicio, fim: dataFim, multiplosDias: dataInicio !== dataFim };

    statusBadge.innerHTML = '<span class="status-indicator"></span> PROCESSANDO...';
    statusBadge.style.color = '#06B6D4';

    consultaEmAndamento = true;
    atualizarAvisoCliente();

    try {
        const url = `http://brmanempipo01:1880/api/producao?start=${startFormatado}&end=${endFormatado}&routestep=${encodeURIComponent(routeStep)}&cliente=${encodeURIComponent(cliente)}&turno=${turno}`;
        
        const response = await fetch(url);
        const dados = await response.json();
console.log("URL BUSCADA:", url);
console.log("DADOS RECEBIDOS DO NODE-RED:", dados);
        

        if (!dados.geral || dados.geral.total === 0 || Object.keys(dados).length === 0) {
            if (dados.tipo === "erro") {
                statusBadge.innerHTML = `<span class="status-indicator"></span> ERRO: ${dados.erro}`;
                statusBadge.style.color = '#EF4444';
            } else {
                statusBadge.innerHTML = '<span class="status-indicator"></span> RELATÓRIO VAZIO';
                statusBadge.style.color = '#94A3B8';
            }
            document.getElementById('lbl-total').innerText = "0";
            
            document.getElementById('lista-bancadas').innerHTML = '<p style="color: #64748B;">Nenhum registro para este filtro.</p>';
            
            const containerClientes = document.getElementById('clients-overview-container');
            if (containerClientes) containerClientes.innerHTML = '';
            const containerCores = document.getElementById('colors-overview-container');
            if (containerCores) containerCores.innerHTML = '';
            cacheDadosGerais = null;
            montarFiltroModeloHora(null);
            renderizarDiagnostico(dados.diagnostico);

            document.getElementById('timeline-labels').innerHTML = '';
            
            if (chartHora) {
                chartHora.data.labels = [];
                chartHora.data.datasets[0].data = [];
                chartHora.update();
            }
            return; 
        }

        cacheDadosGerais = dados; 
        document.getElementById('lbl-total').innerText = dados.geral.total;

        // --- LÓGICA DO PAINEL DE CLIENTES E MODELOS (Visão Geral) ---
        // Estrutura: { CLIENTE: { total, modelos: { MODELO: { total, cores: { COR: qtd } } } } }
        let resumoClientes = {};

        const somarModelo = (cliente, familia, qtd, cores) => {
            let familiaFormatada = formatarNomeFamilia(familia);
            if (!resumoClientes[cliente]) {
                resumoClientes[cliente] = { total: 0, modelos: {} };
            }
            if (!resumoClientes[cliente].modelos[familiaFormatada]) {
                resumoClientes[cliente].modelos[familiaFormatada] = { total: 0, cores: {} };
            }
            let modelo = resumoClientes[cliente].modelos[familiaFormatada];
            resumoClientes[cliente].total += qtd;
            modelo.total += qtd;
            Object.keys(cores || {}).forEach(cor => {
                modelo.cores[cor] = (modelo.cores[cor] || 0) + cores[cor];
            });
        };

        if (dados.geral.porCliente) {
            Object.keys(dados.geral.porCliente).forEach(cli => {
                let modelos = dados.geral.porCliente[cli].modelos;
                Object.keys(modelos).forEach(fam => somarModelo(cli, fam, modelos[fam].total, modelos[fam].cores));
            });
        } else {
            // Compatibilidade com o fluxo antigo (sem cores)
            Object.keys(dados.porResource).forEach(resName => {
                let res = dados.porResource[resName];
                let clienteItem = res.cliente ? res.cliente.toUpperCase() : "OUTROS";
                somarModelo(clienteItem, res.familyName, res.total, null);
            });
        }

        const containerCores = document.getElementById('colors-overview-container');
        if (containerCores) {
            containerCores.innerHTML = dados.geral.porCor
                ? `<span class="colors-overview-label">Cores</span>${listaChipsCores(dados.geral.porCor)}`
                : '';
        }

        const containerClientes = document.getElementById('clients-overview-container');
        if (containerClientes) {
            containerClientes.innerHTML = '';

            const logosClientes = {
                "GAZIN": "img/ecoflash.png",
                "MOTOCHEFE": "img/motochefe.jpg",
                "LEVAMOTORS": "img/leva.webp",
                "YADEA": "img/yadea.jpg"
            };

            Object.keys(resumoClientes).sort().forEach(cli => {
                let dadosCli = resumoClientes[cli];
                let logoSrc = logosClientes[cli] || "";
                
                let listaModelosHTML = Object.keys(dadosCli.modelos).sort().map(mod => {
                    let modelo = dadosCli.modelos[mod];
                    let coresHTML = listaChipsCores(modelo.cores);
                    return `
                        <div class="model-block clicavel" data-cliente="${cli}" data-modelo="${mod}"
                             onclick="abrirModelo(this.dataset.cliente, this.dataset.modelo)"
                             title="Ver seriais de ${mod} por cor">
                            <div class="model-list-item">
                                <span class="model-name">${mod}</span>
                                <div class="model-dots"></div>
                                <span class="model-qtd">${modelo.total} <small>un</small></span>
                            </div>
                            ${coresHTML ? `<div class="model-colors">${coresHTML}</div>` : ''}
                        </div>
                    `;
                }).join('');
                
                let headerLogoHTML = logoSrc 
                    ? `<img src="${logoSrc}" alt="${cli}" class="client-overview-logo">` 
                    : `<h4 class="client-overview-name">${cli}</h4>`;
                
                containerClientes.innerHTML += `
                    <div class="client-overview-card">
                        <div class="client-card-header">
                            ${headerLogoHTML}
                            <div class="client-total-badge">${dadosCli.total}</div>
                        </div>
                        <div class="client-models-list">
                            ${listaModelosHTML}
                        </div>
                    </div>
                `;
            });
        }

        montarFiltroModeloHora(dados.geral.porModeloHora);
        renderizarHoraPorModelo();
        renderizarBancadas(dados.porResource);

        statusBadge.innerHTML = '<span class="status-indicator"></span> DADOS ATUALIZADOS';
        statusBadge.style.color = '#10B981';

        renderizarDiagnostico(dados.diagnostico);
        if (dados.diagnostico && dados.diagnostico.janelasComFalha > 0) {
            statusBadge.innerHTML = `<span class="status-indicator"></span> DADOS INCOMPLETOS (${dados.diagnostico.janelasComFalha} JANELA(S) FALHARAM)`;
            statusBadge.style.color = '#EF4444';
        }

    } catch (error) {
        console.error("Erro:", error);
        statusBadge.innerHTML = '<span class="status-indicator"></span> ERRO DE CONEXÃO';
        statusBadge.style.color = '#EF4444';
    } finally {
        consultaEmAndamento = false;
        atualizarAvisoCliente();
    }
}

// Mostra de onde veio cada número: janelas consultadas no JEMS e motivos de descarte
function renderizarDiagnostico(diag) {
    const painel = document.getElementById('painel-diagnostico');
    if (!diag) { painel.hidden = true; return; }
    painel.hidden = false;

    console.log("DIAGNÓSTICO DA CONSULTA:", diag);
    console.table(diag.janelas);

    const falhas = diag.janelasComFalha;
    document.getElementById('diagnostico-resumo').innerHTML = falhas > 0
        ? `⚠ Diagnóstico da consulta — <b class="diag-erro">${falhas} janela(s) falharam, o total está incompleto</b>`
        : `Diagnóstico da consulta — ${diag.janelas.length} janela(s) consultada(s), ${diag.itensRecebidos} itens recebidos do JEMS`;

    const linha = (rotulo, valor, explicacao) =>
        `<tr><td>${rotulo}</td><td class="text-right"><b>${valor}</b></td><td class="diag-expl">${explicacao}</td></tr>`;
    const status = Object.keys(diag.statusEncontrados || {}).map(s => `${s}: ${diag.statusEncontrados[s]}`).join(' · ') || '-';

    const janelasHTML = diag.janelas.map(j => `
        <tr class="${j.falhou ? 'diag-linha-erro' : ''}">
            <td>${j.start.replace('T', ' ')}</td>
            <td>${j.end.replace('T', ' ')}</td>
            <td>${j.origem === 'cache' ? 'cache' : 'JEMS'}</td>
            <td class="text-right">${j.status ?? '-'}</td>
            <td class="text-right">${j.itens ?? 'FALHOU'}</td>
        </tr>`).join('');

    document.getElementById('diagnostico-conteudo').innerHTML = `
        <div class="diag-grid">
            <table class="data-table diag-tabela">
                <thead><tr><th>Contagem</th><th class="text-right">Qtd</th><th></th></tr></thead>
                <tbody>
                    ${linha('Itens recebidos do JEMS', diag.itensRecebidos, 'Somando todas as janelas')}
                    ${linha('Seriais únicos recebidos', diag.seriaisUnicosRecebidos, 'Mesmo serial em mais de uma janela conta 1 vez')}
                    ${linha('De outro cliente', diag.outroCliente, 'Descartados pelo filtro de cliente')}
                    ${linha('Sem passagem no route step', diag.semPassagemNoStep, 'Item veio, mas não tem o route step escolhido')}
                    ${linha('Passou no step sem PASS', diag.stepSemPass, 'Só FAIL/outros status nesse step')}
                    ${linha('PASS repetido do mesmo serial', diag.passagensRepetidas, 'Retrabalho: contamos cada moto 1 vez')}
                    ${linha('Turno EXTRA (01:37–05:59)', diag.turnoExtra, 'Descartado no filtro "Geral"')}
                    ${linha('Fora do turno selecionado', diag.foraDoTurnoFiltrado, 'Descartado pelo filtro de turno')}
                    ${linha('Status no route step', status, 'Todas as passagens encontradas')}
                    ${linha('<b>Contabilizadas no relatório</b>', diag.contabilizadas, '')}
                </tbody>
            </table>
            <table class="data-table diag-tabela">
                <thead><tr><th>Início</th><th>Fim</th><th>Origem</th><th class="text-right">HTTP</th><th class="text-right">Itens</th></tr></thead>
                <tbody>${janelasHTML}</tbody>
            </table>
        </div>`;
}

// Preenche o seletor de modelo do Hora a Hora, mantendo a escolha anterior se o modelo ainda existir
function montarFiltroModeloHora(porModeloHora) {
    const select = document.getElementById('modelo-hora-select');
    if (!select) return;

    const selecionadoAntes = select.value;
    const modelos = [...new Set(Object.keys(porModeloHora || {}).map(formatarNomeFamilia))].sort();

    select.innerHTML = '<option value="">Todos os modelos</option>' +
        modelos.map(m => `<option value="${m}">${m}</option>`).join('');
    select.value = modelos.includes(selecionadoAntes) ? selecionadoAntes : "";
    select.disabled = modelos.length === 0;
}

function renderizarHoraPorModelo() {
    if (!cacheDadosGerais) return;

    const geral = cacheDadosGerais.geral;
    const modeloSelecionado = document.getElementById('modelo-hora-select')?.value || "";

    // Período com mais de um dia vira "Dia a Dia"; um dia só continua "Hora a Hora"
    const porDia = periodoAtual.multiplosDias && geral.porDia;
    const serieGeral = porDia ? geral.porDia : geral.porHora;
    const seriePorModelo = porDia ? geral.porModeloDia : geral.porModeloHora;

    document.getElementById('titulo-timeline').innerText = porDia ? "Comportamento Dia a Dia" : "Comportamento Hora a Hora";

    // Mantém sempre todas as horas/dias no eixo, mesmo que o modelo não tenha produzido neles
    let chaves;
    if (porDia) {
        chaves = [];
        for (let d = periodoAtual.inicio; d <= periodoAtual.fim; d = somarDias(d, 1)) chaves.push(d);
    } else {
        chaves = ordenarHorasTurno(Object.keys(serieGeral));
    }

    let serie = serieGeral;
    if (modeloSelecionado && seriePorModelo) {
        serie = {};
        Object.keys(seriePorModelo)
            .filter(fam => formatarNomeFamilia(fam) === modeloSelecionado)
            .forEach(fam => {
                Object.keys(seriePorModelo[fam]).forEach(k => {
                    serie[k] = (serie[k] || 0) + seriePorModelo[fam][k];
                });
            });
    }

    const rotulos = porDia
        ? chaves.map(d => `${d.substring(8, 10)}/${d.substring(5, 7)}`)
        : chaves.map(h => `${h.substring(0, 2)}h`);

    renderizarGraficoHora(rotulos, chaves.map(k => serie[k] || 0));
}

const LARGURA_MIN_PONTO_PX = 64; // espaço mínimo por hora/dia antes de ligar a rolagem lateral

function renderizarGraficoHora(labels, data) {
    const ctx = document.getElementById('graficoHora').getContext('2d');

    // Gráfico e rótulos crescem juntos; se passar da largura do card, aparece a rolagem lateral
    const wrapper = document.getElementById('timeline-wrapper');
    wrapper.style.minWidth = `${labels.length * LARGURA_MIN_PONTO_PX}px`;

    if (chartHora) {
        chartHora.data.labels = labels;
        chartHora.data.datasets[0].data = data;
        chartHora.resize();
        chartHora.update();
    } else {
        const gradient = ctx.createLinearGradient(0, 0, 0, 140);
        gradient.addColorStop(0, 'rgba(6, 182, 212, 0.5)');
        gradient.addColorStop(1, 'rgba(6, 182, 212, 0.0)');

        chartHora = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    borderColor: '#06B6D4',
                    backgroundColor: gradient,
                    borderWidth: 4,
                    pointBackgroundColor: '#FFFFFF',
                    pointBorderColor: '#06B6D4',
                    pointRadius: 6,
                    pointHoverRadius: 8,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: { 
                responsive: true, 
                maintainAspectRatio: false,
                layout: { padding: { left: 0, right: 0, top: 15, bottom: 5 } },
                plugins: { legend: { display: false }, tooltip: { enabled: true } },
                scales: {
                    // offset: cada ponto fica no centro da sua "coluna", alinhado com o rótulo de baixo
                    x: { display: false, offset: true },
                    y: { display: false, min: 0 } 
                }
            }
        });
    }
    renderizarTimeline(labels, data);
}

function renderizarTimeline(labels, data) {
    const container = document.getElementById('timeline-labels');
    container.innerHTML = '';
    // Uma coluna por ponto, com a mesma largura das colunas do gráfico
    container.style.gridTemplateColumns = `repeat(${labels.length}, 1fr)`;

    labels.forEach((label, index) => {
        let qtd = data[index];

        const item = document.createElement('div');
        item.className = 'timeline-item';
        item.innerHTML = `
            <span class="t-qty">${qtd}</span>
            <span class="t-hour">${label}</span>
        `;
        container.appendChild(item);
    });

    // O Chart.js deixa uma margem interna: aplica a mesma margem nos rótulos para ficarem sob os pontos
    if (chartHora && chartHora.chartArea) {
        container.style.paddingLeft = `${chartHora.chartArea.left}px`;
        container.style.paddingRight = `${chartHora.width - chartHora.chartArea.right}px`;
    }

    // Em períodos longos começa mostrando os dias mais recentes
    const scroll = document.getElementById('timeline-scroll');
    scroll.scrollLeft = scroll.scrollWidth;
}

function renderizarBancadas(porResource) {
    const container = document.getElementById('lista-bancadas');
    container.innerHTML = '';

    const gruposDeRotas = {};
    // A previsão só faz sentido se o período termina hoje (turno ainda em andamento)
    const dataSelecionada = periodoAtual.fim;
    const dataHojeStr = dataLocalStr(new Date());

    Object.keys(porResource).forEach(nomeBancada => {
        const dadosBancada = porResource[nomeBancada];
        const routeName = dadosBancada.routeName || "PRODUÇÃO GERAL";
        
        let familiaCurta = formatarNomeFamilia(dadosBancada.familyName);

        // --- 1. CÁLCULO DA MÉDIA (FILTRO MEDIANA) ---
        let mediaTexto = "-";
        let mediaSegundos = 0;
        
        if (dadosBancada.seriais && dadosBancada.seriais.length > 1) {
            let timestamps = dadosBancada.seriais.map(s => new Date(s.exata).getTime()).sort((a, b) => a - b);
            let intervalos = [];
            
            for (let i = 1; i < timestamps.length; i++) {
                intervalos.push((timestamps[i] - timestamps[i - 1]) / 1000);
            }
            
            let intervalosOrdenados = [...intervalos].sort((a, b) => a - b);
            let meio = Math.floor(intervalosOrdenados.length / 2);
            let mediana = intervalosOrdenados.length % 2 !== 0 
                ? intervalosOrdenados[meio] 
                : (intervalosOrdenados[meio - 1] + intervalosOrdenados[meio]) / 2;
            
            let limiteDinamico = mediana * 2.5; 
            let intervalosValidos = intervalos.filter(tempo => tempo <= limiteDinamico);
            
            if (intervalosValidos.length > 0) {
                let somaReal = intervalosValidos.reduce((acc, val) => acc + val, 0);
                mediaSegundos = Math.floor(somaReal / intervalosValidos.length);
                
                if (mediaSegundos > 60) {
                    let min = Math.floor(mediaSegundos / 60);
                    let seg = mediaSegundos % 60;
                    mediaTexto = `${min}m ${seg}s`;
                } else {
                    mediaTexto = `${mediaSegundos}s`;
                }
            } else {
                mediaTexto = "N/A";
            }
        } else {
            mediaTexto = "N/A"; 
        }

        // --- 2. CÁLCULO DA PREVISÃO DE FECHAMENTO DO TURNO ---
        let previsaoTexto = "-";

        if (dataSelecionada !== dataHojeStr) {
            previsaoTexto = "FIM"; // Se for um dia do passado, o turno já acabou
        } else if (mediaSegundos > 0) {
            let agora = new Date();
            let minutosAtuais = (agora.getHours() * 60) + agora.getMinutes();
            let fimTurno = new Date(agora);
            let turnoAtivo = true;

            if (minutosAtuais >= 360 && minutosAtuais < 948) {
                // Comercial A: Termina 15:48
                fimTurno.setHours(15, 48, 0, 0);
            } else if (minutosAtuais >= 948 || minutosAtuais <= 96) {
                // Comercial B: Termina 01:36 do dia seguinte
                if (minutosAtuais >= 948) {
                    fimTurno.setDate(fimTurno.getDate() + 1);
                }
                fimTurno.setHours(1, 36, 0, 0);
            } else {
                turnoAtivo = false; // Madrugada fora de turno
            }

            if (turnoAtivo) {
                let segundosRestantes = (fimTurno.getTime() - agora.getTime()) / 1000;
                if (segundosRestantes > 0) {
                    let projecaoRestante = Math.floor(segundosRestantes / mediaSegundos);
                    previsaoTexto = dadosBancada.total + projecaoRestante;
                }
            }
        }

        if (!gruposDeRotas[routeName]) {
            gruposDeRotas[routeName] = [];
        }
        
        gruposDeRotas[routeName].push({
            nome: nomeBancada,
            total: dadosBancada.total,
            familia: familiaCurta,
            tempoMedio: mediaTexto,
            previsao: previsaoTexto,
            porCor: dadosBancada.porCor
        });
    });

    Object.keys(gruposDeRotas).sort().forEach(rota => {
        const headerRota = document.createElement('h4');
        headerRota.className = 'route-section-title';
        headerRota.innerText = rota;
        container.appendChild(headerRota);

        const grid = document.createElement('div');
        grid.className = 'bancadas-grid';

        gruposDeRotas[rota].sort((a, b) => a.nome.localeCompare(b.nome));

        gruposDeRotas[rota].forEach(b => {
            const card = document.createElement('div');
            card.className = 'ui-card';
            card.onclick = () => abrirDetalhes(b.nome);
            
            // HTML DO CARD ATUALIZADO (Previsão no lugar de Unidades)
            card.innerHTML = `
                <div class="top-section">
                    <div class="border"></div>
                    <div class="icons">
                        <div class="resource-name-top">${b.nome}</div>
                    </div>
                    <div class="card-bancada-qtd">${b.total}</div>
                </div>
                <div class="bottom-section">
                    <div class="row row1">
                        <div class="item">
                            <span class="big-text" style="color: #FBBF24;">${b.previsao}</span>
                            <span class="regular-text">Previsão</span>
                        </div>
                        <div class="item">
                            <span class="big-text">${b.familia}</span>
                            <span class="regular-text">Modelo</span>
                        </div>
                        <div class="item">
                            <span class="big-text tempo-medio">${b.tempoMedio}</span>
                            <span class="regular-text">Média</span>
                        </div>
                    </div>
                    ${b.porCor ? `<div class="card-colors">${listaChipsCores(b.porCor)}</div>` : ''}
                </div>
            `;
            grid.appendChild(card);
        });
        container.appendChild(grid);
    });
}

function abrirDetalhes(nomeBancada) {
    if(!cacheDadosGerais) return;

    const dadosBancada = cacheDadosGerais.porResource[nomeBancada];
    bancadaAberta = nomeBancada;

    document.getElementById('detalhe-titulo-bancada').innerText = nomeBancada;
    document.getElementById('detalhe-total-bancada').innerText = `Total: ${dadosBancada.total}`;
    document.getElementById('detalhe-cores-bancada').innerHTML = listaChipsCores(dadosBancada.porCor);

    const tbodySeriais = document.getElementById('tabela-seriais-bancada');
    tbodySeriais.innerHTML = '';
    
    const seriaisOrdenados = [...dadosBancada.seriais].sort((a, b) => {
        return new Date(a.exata) - new Date(b.exata);
    });
    
    seriaisOrdenados.forEach(item => {
        let horaRegistro = periodoAtual.multiplosDias
            ? new Date(item.exata).toLocaleString('pt-BR')
            : new Date(item.exata).toLocaleTimeString('pt-BR');
        
        let badgeTurno = item.turno === 'A' 
            ? '<span class="badge-turno turno-a">TURNO A</span>' 
            : (item.turno === 'B' ? '<span class="badge-turno turno-b">TURNO B</span>' : '<span class="badge-turno">EXTRA</span>');
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <span class="serial-badge">${item.numero}</span> 
                ${badgeTurno}
            </td>
            <td>${formatarNomeFamilia(item.familia)}</td>
            <td>${item.cor ? chipCorHTML(item.cor, '').replace('<b></b>', '') : '-'}</td>
            <td class="text-right" style="color: #64748B;">${horaRegistro}</td>
        `;
        tbodySeriais.appendChild(tr);
    });

    document.getElementById('view-dashboard').style.display = 'none';
    document.getElementById('view-detalhes').style.display = 'flex';
}

// --- EXPORTAÇÃO EXCEL (gerada no navegador a partir dos dados já carregados) ---
// Os UPDs de cada serial são buscados SÓ no clique em "Exportar Excel", em lotes, e o Node-RED
// guarda em cache: cada serial é consultado no JEMS uma única vez.
const URL_UPDS = "http://brmanempipo01:1880/api/upds";
const SERIAIS_POR_LOTE = 50;
const AVISAR_ACIMA_DE = 300; // pede confirmação antes de exportações grandes

let bancadaAberta = null;
let modeloAberto = null;
let exportacaoEmAndamento = false;

const COLUNAS_FIXAS = ["Número de Série", "Cliente", "Modelo", "Família", "Assembly", "Cor", "Bancada", "Turno", "Data/Hora"];

function linhaExcel(s, bancada, updsPorSerial) {
    const linha = {
        "Número de Série": s.numero,
        "Cliente": s.cliente || "",
        "Modelo": formatarNomeFamilia(s.familia),
        "Família": s.familia || "",
        "Assembly": s.assembly || "",
        "Cor": s.cor || "N/D",
        "Bancada": bancada,
        "Turno": s.turno === "A" ? "Comercial A" : (s.turno === "B" ? "Comercial B" : (s.turno || "")),
        "Data/Hora": new Date(s.exata).toLocaleString('pt-BR')
    };
    // Uma coluna por UPD (ex: "GAZIN BATERIA", "GAZIN MOTOR")
    const upds = updsPorSerial ? updsPorSerial[s.numero] : undefined;
    if (upds === null) {
        linha["UPDs"] = "Não foi possível consultar";
    } else if (upds) {
        upds.forEach(u => { linha[u.nome] = u.valor; });
    }
    return linha;
}

function criarAba(linhas) {
    // Todas as colunas que aparecem em qualquer linha (cada modelo pode ter UPDs diferentes)
    const colunas = [...COLUNAS_FIXAS];
    linhas.forEach(l => Object.keys(l).forEach(c => { if (!colunas.includes(c)) colunas.push(c); }));

    const aba = XLSX.utils.json_to_sheet(linhas, { header: colunas });
    // Largura das colunas pelo maior conteúdo
    aba['!cols'] = colunas.map(c => ({ wch: Math.max(c.length, ...linhas.map(l => String(l[c] ?? "").length)) + 2 }));
    aba['!autofilter'] = { ref: aba['!ref'] };
    return aba;
}

// Busca os UPDs dos seriais em lotes, um lote por vez, mostrando o progresso no botão
async function buscarUpds(seriais, botao) {
    const lista = seriais.map(s => ({ serial: s.numero, cliente: s.cliente || "" }));
    const resultado = {};
    let falhas = 0;

    for (let i = 0; i < lista.length; i += SERIAIS_POR_LOTE) {
        botao.innerText = `Buscando UPDs ${Math.min(i + SERIAIS_POR_LOTE, lista.length)}/${lista.length}...`;
        const lote = lista.slice(i, i + SERIAIS_POR_LOTE);
        try {
            // text/plain evita o "preflight" CORS (uma requisição a menos por lote)
            const resposta = await fetch(URL_UPDS, {
                method: "POST",
                headers: { "Content-Type": "text/plain" },
                body: JSON.stringify({ seriais: lote })
            });
            const dados = await resposta.json();
            if (dados.erro) throw new Error(dados.erro);
            Object.assign(resultado, dados.upds);
            falhas += dados.falhas || 0;
        } catch (e) {
            console.error("Erro ao buscar UPDs:", e);
            lote.forEach(s => { resultado[s.serial] = null; });
            falhas += lote.length;
        }
    }
    return { upds: resultado, falhas };
}

// Fluxo comum das exportações: confirma, busca UPDs, monta o arquivo e avisa se faltou algo
async function exportarComUpds(botao, seriais, montarLivro) {
    if (typeof XLSX === "undefined") { alert("Biblioteca de Excel não carregou. Verifique a conexão e recarregue a página."); return; }
    if (exportacaoEmAndamento || seriais.length === 0) return;

    if (seriais.length > AVISAR_ACIMA_DE &&
        !confirm(`Serão buscados os UPDs de ${seriais.length} seriais. Na primeira vez isso pode levar alguns minutos. Continuar?`)) {
        return;
    }

    const textoOriginal = botao.innerText;
    exportacaoEmAndamento = true;
    botao.disabled = true;
    try {
        const { upds, falhas } = await buscarUpds(seriais, botao);
        botao.innerText = "Gerando arquivo...";
        montarLivro(upds);
        if (falhas > 0) {
            alert(`Arquivo gerado, mas ${falhas} serial(is) ficaram sem UPD por falha na consulta ao JEMS (coluna "UPDs"). Exporte de novo para tentar só esses.`);
        }
    } finally {
        botao.innerText = textoOriginal;
        botao.disabled = false;
        exportacaoEmAndamento = false;
    }
}

// Nomes de aba no Excel: máx. 31 caracteres e sem : \ / ? * [ ]
function nomeAba(nome) {
    return String(nome).replace(/[:\\\/\?\*\[\]]/g, '-').substring(0, 31) || "Aba";
}

function nomeArquivo(partes) {
    const periodo = periodoAtual.multiplosDias ? `${periodoAtual.inicio}_a_${periodoAtual.fim}` : periodoAtual.inicio;
    return [...partes, periodo].join('_').replace(/[^\w\-]+/g, '_') + '.xlsx';
}

function ordenarPorHorario(lista) {
    return [...lista].sort((a, b) => new Date(a.exata) - new Date(b.exata));
}

function exportarBancadaExcel(botao) {
    if (!cacheDadosGerais || !bancadaAberta) return;
    const bancada = bancadaAberta;
    const seriais = ordenarPorHorario(cacheDadosGerais.porResource[bancada].seriais || []);

    exportarComUpds(botao, seriais, upds => {
        const linhas = seriais.map(s => linhaExcel(s, bancada, upds));
        const livro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(livro, criarAba(linhas), nomeAba(bancada));
        XLSX.writeFile(livro, nomeArquivo(["Seriais", bancada]));
    });
}

// Exporta o modelo inteiro: aba "Todos" com todos os seriais + uma aba por cor
function exportarModeloExcel(botao) {
    if (!modeloAberto) return;
    const { cliente, modelo, porCor } = modeloAberto;
    const cores = Object.keys(porCor).sort((a, b) => porCor[b].length - porCor[a].length);
    const todosSeriais = ordenarPorHorario(cores.flatMap(cor => porCor[cor]));

    exportarComUpds(botao, todosSeriais, upds => {
        const livro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(livro, criarAba(todosSeriais.map(s => linhaExcel(s, s.bancada, upds))), "Todos");
        cores.forEach(cor => {
            const linhas = ordenarPorHorario(porCor[cor]).map(s => linhaExcel(s, s.bancada, upds));
            XLSX.utils.book_append_sheet(livro, criarAba(linhas), nomeAba(cor === "Todos" ? "Cor Todos" : cor));
        });
        XLSX.writeFile(livro, nomeArquivo(["Seriais", cliente, modelo]));
    });
}

// Lista os seriais de um modelo separados por cor, usando só os dados já carregados (nenhuma requisição nova)
function abrirModelo(cliente, modelo) {
    if (!cacheDadosGerais) return;

    let porCor = {};
    Object.keys(cacheDadosGerais.porResource).forEach(bancada => {
        (cacheDadosGerais.porResource[bancada].seriais || []).forEach(s => {
            let clienteSerial = (s.cliente || "OUTROS").toUpperCase();
            if (clienteSerial !== cliente || formatarNomeFamilia(s.familia) !== modelo) return;

            let cor = s.cor || "N/D";
            if (!porCor[cor]) porCor[cor] = [];
            porCor[cor].push({ ...s, bancada });
        });
    });

    modeloAberto = { cliente, modelo, porCor };

    const total = Object.values(porCor).reduce((acc, lista) => acc + lista.length, 0);
    const formatarData = d => `${d.substring(8, 10)}/${d.substring(5, 7)}/${d.substring(0, 4)}`;

    document.getElementById('modelo-titulo').innerText = `${cliente} · ${modelo}`;
    document.getElementById('modelo-total').innerText = `Total: ${total}`;
    document.getElementById('modelo-periodo').innerText = periodoAtual.multiplosDias
        ? `${formatarData(periodoAtual.inicio)} até ${formatarData(periodoAtual.fim)}`
        : formatarData(periodoAtual.inicio);

    const grid = document.getElementById('modelo-cores-grid');
    grid.innerHTML = Object.keys(porCor)
        .sort((a, b) => porCor[b].length - porCor[a].length)
        .map(cor => {
            const linhas = porCor[cor]
                .sort((a, b) => new Date(a.exata) - new Date(b.exata))
                .map(s => {
                    const quando = periodoAtual.multiplosDias
                        ? new Date(s.exata).toLocaleString('pt-BR')
                        : new Date(s.exata).toLocaleTimeString('pt-BR');
                    return `
                        <tr>
                            <td><span class="serial-badge">${s.numero}</span></td>
                            <td class="col-bancada">${s.bancada}</td>
                            <td class="text-right col-quando">${quando}</td>
                        </tr>`;
                }).join('');

            const hex = corParaHex(cor);
            const amostra = hex
                ? `<span class="color-swatch" style="background:${hex};"></span>`
                : `<span class="color-swatch color-swatch-unknown"></span>`;

            return `
                <div class="card cor-card">
                    <div class="cor-card-header">
                        <h3>${amostra}${cor}</h3>
                        <span class="status-badge-blue">${porCor[cor].length}</span>
                    </div>
                    <div class="cor-card-lista">
                        <table class="data-table serial-table">
                            <tbody>${linhas}</tbody>
                        </table>
                    </div>
                </div>`;
        }).join('') || '<p style="color: #64748B;">Nenhum serial encontrado para este modelo.</p>';

    document.getElementById('view-dashboard').style.display = 'none';
    document.getElementById('view-modelo').style.display = 'flex';
}

function voltarParaDashboard() {
    document.getElementById('view-modelo').style.display = 'none';
    document.getElementById('view-detalhes').style.display = 'none';
    document.getElementById('view-dashboard').style.display = 'flex';
}
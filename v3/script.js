Chart.defaults.color = '#64748B'; 
Chart.defaults.font.family = 'Segoe UI, Roboto, sans-serif';

let chartHora;
let cacheDadosGerais = null;

document.addEventListener("DOMContentLoaded", () => {
    const hoje = new Date();
    // Monta a data no fuso local extraindo dia, mês e ano separadamente
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    
    document.getElementById('data-producao').value = `${ano}-${mes}-${dia}`;

    const toggleButtons = document.querySelectorAll('.btn-toggle');
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const clickedBtn = e.currentTarget; 
            toggleButtons.forEach(b => b.classList.remove('active'));
            clickedBtn.classList.add('active');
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
    const inputData = document.getElementById('data-producao').value;
    if (!inputData) return;

    const routeStep = document.getElementById('routestep-select').value;
    const turno = document.getElementById('turno-select').value; 
    
    const btnClienteAtivo = document.querySelector('.btn-toggle.active');
    const cliente = btnClienteAtivo ? btnClienteAtivo.getAttribute('data-value') : "";

    const startFormatado = encodeURIComponent(`${inputData}T06:00:00`);
    const dataBase = new Date(`${inputData}T00:00:00`);
    dataBase.setDate(dataBase.getDate() + 1); 
    const endFormatado = encodeURIComponent(`${dataBase.toISOString().split('T')[0]}T05:59:59`);

    const statusBadge = document.getElementById('status-conexao');
    statusBadge.innerHTML = '<span class="status-indicator"></span> PROCESSANDO...';
    statusBadge.style.color = '#06B6D4';

    try {
        const url = `http://brmanempipo01:1880/api/producao?start=${startFormatado}&end=${endFormatado}&routestep=${encodeURIComponent(routeStep)}&cliente=${encodeURIComponent(cliente)}&turno=${turno}`;
        
        const response = await fetch(url);
        const dados = await response.json();
console.log("URL BUSCADA:", url);
console.log("DADOS RECEBIDOS DO NODE-RED:", dados);
        

        if (!dados.geral || dados.geral.total === 0 || Object.keys(dados).length === 0) {
            statusBadge.innerHTML = '<span class="status-indicator"></span> RELATÓRIO VAZIO';
            statusBadge.style.color = '#94A3B8';
            document.getElementById('lbl-total').innerText = "0";
            
            document.getElementById('lista-bancadas').innerHTML = '<p style="color: #64748B;">Nenhum registro para este filtro.</p>';
            
            const containerClientes = document.getElementById('clients-overview-container');
            if (containerClientes) containerClientes.innerHTML = '';
            const containerCores = document.getElementById('colors-overview-container');
            if (containerCores) containerCores.innerHTML = '';
            cacheDadosGerais = null;
            montarFiltroModeloHora(null);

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
                        <div class="model-block">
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

    } catch (error) {
        console.error("Erro:", error);
        statusBadge.innerHTML = '<span class="status-indicator"></span> ERRO DE CONEXÃO';
        statusBadge.style.color = '#EF4444'; 
    }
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

    // Mantém sempre todas as horas do turno no eixo, mesmo que o modelo não tenha produzido nelas
    const horas = ordenarHorasTurno(Object.keys(geral.porHora));
    let serie = geral.porHora;

    if (modeloSelecionado && geral.porModeloHora) {
        serie = {};
        Object.keys(geral.porModeloHora)
            .filter(fam => formatarNomeFamilia(fam) === modeloSelecionado)
            .forEach(fam => {
                Object.keys(geral.porModeloHora[fam]).forEach(h => {
                    serie[h] = (serie[h] || 0) + geral.porModeloHora[fam][h];
                });
            });
    }

    renderizarGraficoHora(horas, horas.map(h => serie[h] || 0));
}

function renderizarGraficoHora(labels, data) {
    const ctx = document.getElementById('graficoHora').getContext('2d');
    
    if (chartHora) {
        chartHora.data.labels = labels;
        chartHora.data.datasets[0].data = data;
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
                layout: { padding: { left: 20, right: 20, top: 15, bottom: 5 } },
                plugins: { legend: { display: false }, tooltip: { enabled: true } },
                scales: { 
                    x: { display: false }, 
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

    labels.forEach((label, index) => {
        let horaCurta = label.substring(0, 2); 
        let qtd = data[index];

        const item = document.createElement('div');
        item.className = 'timeline-item';
        item.innerHTML = `
            <span class="t-qty">${qtd}</span>
            <span class="t-hour">${horaCurta}h</span>
        `;
        container.appendChild(item);
    });
}

function renderizarBancadas(porResource) {
    const container = document.getElementById('lista-bancadas');
    container.innerHTML = '';

    const gruposDeRotas = {};
    const dataSelecionada = document.getElementById('data-producao').value;
    
    // Pega a data de hoje formatada no fuso local para comparar
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    const dataHojeStr = `${ano}-${mes}-${dia}`;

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

    document.getElementById('detalhe-titulo-bancada').innerText = nomeBancada;
    document.getElementById('detalhe-total-bancada').innerText = `Total: ${dadosBancada.total}`;
    document.getElementById('detalhe-cores-bancada').innerHTML = listaChipsCores(dadosBancada.porCor);

    const tbodySeriais = document.getElementById('tabela-seriais-bancada');
    tbodySeriais.innerHTML = '';
    
    const seriaisOrdenados = [...dadosBancada.seriais].sort((a, b) => {
        return new Date(a.exata) - new Date(b.exata);
    });
    
    seriaisOrdenados.forEach(item => {
        let horaRegistro = new Date(item.exata).toLocaleTimeString('pt-BR');
        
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

function voltarParaDashboard() {
    document.getElementById('view-detalhes').style.display = 'none';
    document.getElementById('view-dashboard').style.display = 'flex';
}
Chart.defaults.color = '#64748B'; 
Chart.defaults.font.family = 'Segoe UI, Roboto, sans-serif';

let chartHora;
let cacheDadosGerais = null;

document.addEventListener("DOMContentLoaded", () => {
    const hoje = new Date();
    document.getElementById('data-producao').value = hoje.toISOString().split('T')[0];

    const toggleButtons = document.querySelectorAll('.btn-toggle');
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const clickedBtn = e.currentTarget; 

            // Remove a classe 'active' de todos
            toggleButtons.forEach(b => b.classList.remove('active'));
            // Adiciona no botão clicado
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

async function buscarDadosCustomizados() {
    const inputData = document.getElementById('data-producao').value;
    if (!inputData) return;

    // 1. Captura todos os filtros da tela
    const routeStep = document.getElementById('routestep-select').value;
    const turno = document.getElementById('turno-select').value; // <-- CAPTURA O TURNO
    
    // Verifica qual botão de cliente está ativo
    const btnClienteAtivo = document.querySelector('.btn-toggle.active');
    const cliente = btnClienteAtivo ? btnClienteAtivo.getAttribute('data-value') : "";

    // 2. Define a janela padrão e segura de 24h para pedir ao JEMS
    // O recorte exato dos minutos do Comercial A ou B será feito pelo Node-RED!
    const startFormatado = encodeURIComponent(`${inputData}T06:00:00`);
    const dataBase = new Date(`${inputData}T00:00:00`);
    dataBase.setDate(dataBase.getDate() + 1); 
    const endFormatado = encodeURIComponent(`${dataBase.toISOString().split('T')[0]}T05:59:59`);

    const statusBadge = document.getElementById('status-conexao');
    statusBadge.innerText = '🟡 CONSULTANDO...';
    statusBadge.style.color = '#06B6D4';

    try {
        // 3. Monta a URL injetando o novo parâmetro &turno= no final
        const url = `/api/producao?start=${startFormatado}&end=${endFormatado}&routestep=${encodeURIComponent(routeStep)}&cliente=${encodeURIComponent(cliente)}&turno=${turno}`;
        
        const response = await fetch(url);
        const dados = await response.json();

        // 4. BLINDAGEM CONTRA DADOS FANTASMAS
        if (!dados.geral || dados.geral.total === 0 || Object.keys(dados).length === 0) {
            statusBadge.innerText = '⚪ RELATÓRIO VAZIO';
            statusBadge.style.color = '#FFF';
            document.getElementById('lbl-total').innerText = "0";
            
            // Limpa os elementos visuais antigos da tela
            document.getElementById('lista-bancadas').innerHTML = '<p style="color: #8f9bba;">Nenhum registro para este filtro.</p>';
            document.getElementById('tabela-hora-geral').innerHTML = '<tr><td colspan="2" class="text-center">Sem dados</td></tr>';
            
            if (chartHora) {
                chartHora.data.labels = [];
                chartHora.data.datasets[0].data = [];
                chartHora.update();
            }
            return; // Encerra a execução caso esteja vazio
        }

        // 5. Se houver dados válidos, preenche a interface normalmente
        cacheDadosGerais = dados; 
        
        document.getElementById('lbl-total').innerText = dados.geral.total;

        // Ordena e desenha o gráfico e tabela geral
        const horasGlobais = ordenarHorasTurno(Object.keys(dados.geral.porHora));
        const qtdGlobais = horasGlobais.map(h => dados.geral.porHora[h]);
        renderizarGraficoHora(horasGlobais, qtdGlobais);
        preencherTabelaHora('tabela-hora-geral', dados.geral.porHora);

        // Renderiza os cards das bancadas
        renderizarBancadas(dados.porResource);

        statusBadge.innerText = '🟢 DADOS ATUALIZADOS';
        statusBadge.style.color = '#10B981'; 

    } catch (error) {
        console.error("Erro:", error);
        statusBadge.innerText = '🔴 ERRO DE CONEXÃO';
        statusBadge.style.color = '#EF4444'; 
    }
}

function preencherTabelaHora(idTabela, objHoras) {
    const tbody = document.getElementById(idTabela);
    tbody.innerHTML = '';
    
    const chavesOrdenadas = ordenarHorasTurno(Object.keys(objHoras));
    
    chavesOrdenadas.forEach(hora => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${hora}</td>
            <td class="text-right">${objHoras[hora]} un.</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderizarGraficoHora(labels, data) {
    const ctx = document.getElementById('graficoHora').getContext('2d');
    
    if (chartHora) {
        chartHora.data.labels = labels;
        chartHora.data.datasets[0].data = data;
        chartHora.update();
        return;
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, 'rgba(6, 182, 212, 0.4)');
    gradient.addColorStop(1, 'rgba(6, 182, 212, 0.0)');

    chartHora = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Aprovações',
                data: data,
                borderColor: '#06B6D4',
                backgroundColor: gradient,
                borderWidth: 4,
                pointBackgroundColor: '#FFFFFF',
                pointBorderColor: '#06B6D4',
                pointRadius: 6,
                fill: true,
                tension: 0.4
            }]
        },
        options: { 
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { x: { grid: { display: false } }, y: { border: { display: false } } }
        }
    });
}

function renderizarBancadas(porResource) {
    const container = document.getElementById('lista-bancadas');
    container.innerHTML = '';

    const bancadas = Object.keys(porResource).map(nome => {
        return { nome: nome, total: porResource[nome].total };
    });

    bancadas.sort((a, b) => a.nome.localeCompare(b.nome));

    bancadas.forEach(b => {
        const card = document.createElement('div');
        card.className = 'bancada-card';
        card.onclick = () => abrirDetalhes(b.nome);
        
        card.innerHTML = `
            <div class="bancada-icon">⚡</div>
            <div class="bancada-qtd">${b.total}</div>
            <div class="bancada-nome">${b.nome}</div>
        `;
        container.appendChild(card);
    });
}

function abrirDetalhes(nomeBancada) {
    if(!cacheDadosGerais) return;

    const dadosBancada = cacheDadosGerais.porResource[nomeBancada];

    document.getElementById('detalhe-titulo-bancada').innerText = nomeBancada;
    document.getElementById('detalhe-total-bancada').innerText = `Total: ${dadosBancada.total}`;

    preencherTabelaHora('tabela-hora-bancada', dadosBancada.porHora);

    const tbodySeriais = document.getElementById('tabela-seriais-bancada');
    tbodySeriais.innerHTML = '';
    
    // Mantém a ordenação cronológica pura, sem as etiquetas de turno
    const seriaisOrdenados = [...dadosBancada.seriais].sort((a, b) => {
        return new Date(a.exata) - new Date(b.exata);
    });
    
    seriaisOrdenados.forEach(item => {
        let horaRegistro = new Date(item.exata).toLocaleTimeString('pt-BR');
        
        let badgeTurno = item.turno === 'A' 
            ? '<span class="badge-turno turno-a">🌞 A</span>' 
            : (item.turno === 'B' ? '<span class="badge-turno turno-b">🌙 B</span>' : '<span class="badge-turno">EXTRA</span>');
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <span class="serial-badge">${item.numero}</span> 
                ${badgeTurno}
            </td>
            <td class="text-right" style="color: #64748B;">${horaRegistro}</td>
        `;
        tbodySeriais.appendChild(tr);
    });

    document.getElementById('view-dashboard').style.display = 'none';
    document.getElementById('view-detalhes').style.display = 'grid';
}

function voltarParaDashboard() {
    document.getElementById('view-detalhes').style.display = 'none';
    document.getElementById('view-dashboard').style.display = 'grid';
}
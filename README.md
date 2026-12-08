<div align="center">

<img src="logo-hiperroll.png" alt="HiperRoll" width="150">

# Trade Marketing HiperRoll

**Painel web para gestão de visitas a lojas, controle de rupturas, planejamento de rotas e acompanhamento de pedidos.**

![Status](https://img.shields.io/badge/status-em%20produ%C3%A7%C3%A3o-2e7d32)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-f7df1e?logo=javascript&logoColor=000)
![PHP](https://img.shields.io/badge/PHP-7.4%2B-777bb4?logo=php&logoColor=fff)
![Sem build](https://img.shields.io/badge/build-n%C3%A3o%20requer-0047ab)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-e31e24)

<br>

<img src="docs/screenshots/01-dashboard.png" alt="Dashboard do Trade Marketing HiperRoll" width="100%">

</div>

---

## Sumário

- [Visão geral](#visão-geral)
- [Telas do sistema](#telas-do-sistema)
- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Como executar localmente](#como-executar-localmente)
- [Publicação em produção](#publicação-em-produção)
- [API do backend](#api-do-backend)
- [Segurança](#segurança)
- [Solução de problemas](#solução-de-problemas)
- [Autor e licença](#autor-e-licença)

---

## Visão geral

O **Trade Marketing HiperRoll** centraliza a rotina da equipe de trade marketing da HiperRoll Embalagens em um único painel:

- registra as **visitas** feitas às lojas das redes varejistas atendidas, com fotos, pontos extras e observações;
- acompanha cada **ruptura** (produto em falta na gôndola) desde a identificação até a resolução;
- sinaliza lojas **em atraso** de acordo com a frequência de visita combinada;
- sugere **rotas semanais** para os promotores, priorizando o que é mais urgente;
- dá a cada **promotor** uma tela de celular com a rota do dia, onde ele tira as fotos de cada loja, que saem com data, hora e localização e já contam como visita da loja;
- controla **pedidos comerciais** por cliente, loja e datas de agendamento e entrega;
- exporta tudo em **CSV e PDF**, respeitando os filtros aplicados na tela;
- funciona no computador e no celular, com layout próprio para telas pequenas.

A aplicação é um front-end em JavaScript puro, sem etapa de build, com um backend PHP enxuto que grava os dados em arquivos JSON — o que permite hospedar em qualquer plano de hospedagem compartilhada, sem banco de dados.

| Em números | |
|---|---|
| Lojas cadastradas | 173, em 7 redes |
| Produtos monitorados nas visitas | 26 |
| Catálogo comercial (aba Pedidos) | 202 itens |
| Lojas com coordenadas para rotas | 100% |

---

## Telas do sistema

> As imagens abaixo foram geradas com **visitas, rupturas, pedidos e usuários fictícios**, apenas para demonstração. Nenhum dado operacional real aparece nelas.

### Acesso

<img src="docs/screenshots/00-login.jpg" alt="Tela de login" width="100%">

Cada pessoa entra com o próprio usuário. O administrador cadastra os demais na janela **Usuários**, com nome, cargo e senha inicial; o nome e o cargo de quem está logado aparecem na barra lateral e no cabeçalho dos PDFs exportados.

<img src="docs/screenshots/12-usuarios.png" alt="Janela de usuários" width="100%">

### Dashboard

Indicadores do período, status de cada loja (em dia, pendente ou em atraso) e a lista de produtos em ruptura, com destaque para o que continua sem solução após a segunda visita. No topo, o aviso de **pedidos com informações faltando** mostra qual pedido está incompleto e o que falta preencher.

<img src="docs/screenshots/01-dashboard.png" alt="Dashboard" width="100%">

### Lojas

Cartões com rede, frequência de visita, pontos extras e status. Filtros por rede, status e período, com exportação em CSV e PDF.

<img src="docs/screenshots/02-lojas.png" alt="Gestão de lojas" width="100%">

### Produtos

Ranking de rupturas por produto, com o total de ocorrências e a quantidade de lojas afetadas.

<img src="docs/screenshots/03-produtos.png" alt="Análise de produtos e rupturas" width="100%">

### Histórico de Visitas

Todas as visitas registradas, com filtros combináveis por texto, período, rede, produto, ponto extra, observação, visita extra e ruptura. É possível editar, excluir (inclusive em lote) e exportar o resultado filtrado.

<img src="docs/screenshots/04-historico-visitas.png" alt="Histórico de visitas" width="100%">

O **filtro por produto** mostra somente as visitas em que o item selecionado ainda está pendente — se a ruptura já foi resolvida, a visita não aparece.

<img src="docs/screenshots/05-filtro-por-produto.png" alt="Filtro por produto no histórico de visitas" width="100%">

<table>
<tr>
<td width="50%" valign="top">

**Detalhes da visita**

Progresso de resolução, situação de cada item e as demais visitas feitas à mesma loja.

<img src="docs/screenshots/06-detalhes-da-visita.png" alt="Detalhes da visita">

</td>
<td width="50%" valign="top">

**Registrar visita**

Checklist dos produtos da loja, lembrete das rupturas da última visita, pontos extras, fotos e observações.

<img src="docs/screenshots/07-registrar-visita.png" alt="Registrar visita">

</td>
</tr>
</table>

### Rotas

Plano semanal por promotor, com horário estimado de cada parada, tempo total do dia e atalho para abrir o trajeto no Google Maps.

<img src="docs/screenshots/08-rotas.png" alt="Planejamento de rotas" width="100%">

### Rupturas

Histórico completo de visitas e de rupturas já resolvidas, com o status de cada visita (pendente, parcial ou resolvida).

<img src="docs/screenshots/09-rupturas.png" alt="Histórico de rupturas" width="100%">

### Pedidos

<table>
<tr>
<td width="50%" valign="top">

**Lista de pedidos**

Filtros por rede, cliente, número do pedido, status e período. O selo **Incompleto** e o destaque **Falta** apontam o que ainda não foi preenchido.

<img src="docs/screenshots/10-pedidos.png" alt="Lista de pedidos">

</td>
<td width="50%" valign="top">

**Cadastro e edição**

Busca de cliente por código, loja restrita às redes do cliente, até três datas de agendamento e de entrega, e itens do catálogo comercial.

<img src="docs/screenshots/11-editar-pedido.png" alt="Edição de pedido">

</td>
</tr>
</table>

### Minha Rota (promotor)

<table>
<tr>
<td width="40%" valign="top">

Tela do promotor, pensada para o celular. Mostra as lojas do dia na ordem da rota, com o horário previsto, o atalho para o mapa e o botão **Tirar fotos**, que abre a câmera. As lojas já fotografadas ficam marcadas, com a quantidade e as miniaturas das fotos do dia.

A primeira foto do dia numa loja já conta como visita, e a loja fica em dia no Dashboard. O promotor não confere rupturas e não vê o restante do sistema: só a própria rota e as fotos.

</td>
<td width="60%" valign="top">

<img src="docs/screenshots/14-minha-rota.png" alt="Tela Minha Rota no celular" width="320">

</td>
</tr>
</table>

### Fotos

Todas as fotos das visitas, com a loja, a data e hora em que chegaram ao servidor, quem tirou e a distância entre o ponto onde a foto foi tirada e o endereço da loja. Filtros por período, usuário, loja e local, download em `.zip` e, para administradores, a limpeza das fotos antigas.

<img src="docs/screenshots/15-fotos.png" alt="Aba de fotos" width="100%">

### Visitas do promotor no histórico

As visitas criadas pelas fotos do promotor aparecem no Histórico de Visitas com o selo **Fotos do promotor**, sem número de rupturas, porque elas não foram conferidas. Quando a equipe registra a visita da mesma loja na mesma data, ela completa essa visita, com rupturas, pontos extras e observações, e as fotos do promotor continuam nela.

<img src="docs/screenshots/16-visitas-do-promotor.png" alt="Visitas do promotor no histórico" width="100%">

### No celular

Em telas de até 720 px, a barra lateral vira um menu aberto pelo botão ☰ no topo, que também mostra o nome da aba atual. Os filtros de cada aba ficam empilhados em largura total, com botões e listas lado a lado quando cabem, e as tabelas rolam para o lado. A busca, o período e as redes do topo, que valem só para o Dashboard, aparecem apenas nele.

<table>
<tr>
<td width="33%" valign="top"><img src="docs/screenshots/18-celular-menu.png" alt="Menu no celular"></td>
<td width="33%" valign="top"><img src="docs/screenshots/17-celular-fotos.png" alt="Aba Fotos no celular"></td>
<td width="33%" valign="top"><img src="docs/screenshots/19-celular-historico.png" alt="Histórico de visitas no celular"></td>
</tr>
</table>

### Auditoria

Registro de quem adicionou, editou ou excluiu cada coisa, com data e hora e o antes e depois de cada alteração. Visível só para administradores, com filtros por mês, usuário e aba. No topo, o quadro **Espaço usado no servidor** mostra quanto os dados ocupam na hospedagem.

<img src="docs/screenshots/13-auditoria.png" alt="Aba de auditoria" width="100%">

---

## Funcionalidades

### Dashboard

- Indicadores de lojas totais, visitas no período e taxa de ruptura.
- Status de cada loja calculado em janela móvel de 7 dias, conforme a frequência semanal esperada.
- Alertas de produtos em ruptura, com busca por loja e baixa manual (“Resolvido”).
- Ranking **TOP 5: Atenção**, que combina rupturas ativas e dias sem visita.
- Lista de **atraso crítico** para lojas há 14 dias ou mais sem visita.
- Filtros globais de período e rede, botão “Ver em Atraso” e central de notificações.
- Aviso de **pedidos com informações faltando** no topo (veja em [Pedidos](#pedidos-1)).
- PDF de lojas pendentes e em atraso, com gráficos e resumo executivo.

### Visitas

- Registro com data, checklist de itens em falta, pontos extras (Display, Clips Strips, Blacklight, Outros), fotos e observações.
- As fotos são reduzidas para 1280 px antes do envio (cerca de 200 KB).
- Marcação de **visita extra**.
- Resolução automática: quando um item deixa de ser apontado em uma visita posterior à mesma loja, a ruptura vai para o histórico de resolvidas.
- Edição de visita, alteração de data e exclusão individual ou em lote.

### Histórico de Visitas e relatórios

- Filtros combináveis: texto, período, rede, **produto com ruptura pendente**, ponto extra, observação, visita extra e ruptura.
- Tooltip com os itens em ruptura, sem precisar abrir o detalhe.
- **Exportação CSV** com os itens em ruptura, pontos extras e observações.
- **Exportação PDF** com os filtros aplicados, gráficos (status das visitas e top 5 produtos em ruptura), quadro de insights e a tabela completa.

### Rupturas

- Visão única de visitas e rupturas resolvidas, com filtro por status (todas, ativas ou resolvidas), rede e produto.
- Em **Não resolvidos**, a tela, o PDF e o CSV seguem a mesma regra: uma linha por loja (a última visita), só com os itens ainda em falta, cada um com a data desde quando falta e em quantas visitas seguidas apareceu.
- Exportação em CSV e PDF.

### Rotas

- **Sugestão automática** de plano para 6 dias, priorizando lojas em atraso (peso 60%) e com rupturas ativas (peso 40%).
- **Montagem manual** por rede e loja, com reordenação das paradas e divisão entre os dias.
- Ordem de visita otimizada por vizinho mais próximo com refinamento 2-opt.
- Estimativa de tempo: 30 minutos por visita, mais 5 minutos por item cadastrado na loja, mais o deslocamento (média urbana de 28 km/h), dentro de uma jornada de 8 horas iniciada às 08:00.
- Distâncias calculadas a partir de coordenadas próprias (`store-geo.js`), sem API paga de mapas.
- Abertura da rota do dia no Google Maps e exportação do plano em PDF.
- Cada plano pode ser atribuído a um promotor (usuário com a permissão **Minha Rota**). Os planos ficam no servidor: quem tem a aba Rotas vê todos, e o promotor recebe só os dele.

### Minha Rota e fotos

- Tela de celular com as paradas do dia, o progresso (lojas fotografadas / lojas do dia), os próximos dias da rota e um campo para fotografar uma loja fora da rota.
- As fotos vêm direto da câmera do celular. Cada uma recebe um carimbo com a loja, a data e hora, as coordenadas e o nome de quem tirou.
- O promotor só tira as fotos, sem preencher formulário de visita nem rupturas.
- **A primeira foto do dia numa loja cria a visita daquela loja**, feita pelo servidor em nome do promotor. Com isso a loja conta como visitada no Dashboard (em dia ou em atraso). As demais fotos do mesmo dia e loja entram nessa mesma visita. Se a equipe já registrou a visita da loja naquele dia, as fotos entram na visita dela.
- A visita do promotor **não mexe em rupturas**: não dá baixa em itens em falta, não entra na taxa nem nos gráficos de ruptura, não conta como "2ª visita sem resolver" e não substitui o lembrete "Rupturas na última visita" do formulário.
- Quando a equipe registra a visita da mesma loja e data, pelo **Nova Visita** ou pelo botão de editar no histórico, ela **completa** a visita do promotor em vez de criar outra. A visita passa a valer para rupturas normalmente e mantém as fotos e o nome do promotor. A auditoria registra quem completou.
- Uma foto que ficou na fila por falta de sinal conta no dia em que foi tirada.
- Ao tirar a foto, o celular informa a localização (GPS). O servidor grava a hora oficial do envio, quem enviou e calcula a distância até o endereço cadastrado da loja; a aba Fotos destaca as fotos tiradas a mais de 300 m.
- Sem sinal, as fotos ficam guardadas no celular e são enviadas sozinhas quando a conexão volta. A tela avisa quantas estão pendentes e tem o botão **Enviar agora**.
- Na aba **Fotos**, o botão **Baixar .zip** baixa as fotos do período e do usuário filtrados, com uma planilha `fotos.csv` (data, usuário, loja, coordenadas e distância).
- O administrador apaga do servidor as fotos anteriores a uma data pelo botão **Apagar antigas**. A limpeza fica registrada na auditoria.

### Pedidos

- Cadastro com número do pedido, cliente, loja, nota fiscal, data do pedido e observações.
- Visualização do pedido em modo somente leitura, pelo ícone de olho ou clicando no número do pedido, sem risco de alterar algo por engano.
- Finalização do pedido: quando ele foi concluído com sucesso, o usuário o marca como finalizado. A lista mostra o selo "Finalizado" para todos, com data e autor, e há filtro por status (em andamento ou finalizados). O pedido pode ser reaberto; as duas ações ficam na auditoria.
- **Pedidos com informações faltando:** um aviso no topo do Dashboard, para quem tem a aba Pedidos, lista os pedidos incompletos, dos mais antigos para os mais novos, com o que falta em cada um, quando foi lançado e por quem. O sistema só cobra o que já deveria estar preenchido:
  - **Nº da NF, data do pedido e agendamento:** a partir de 3 dias depois de o pedido ser lançado;
  - **entrega:** quando a primeira data de agendamento já passou, ou quando o pedido foi finalizado há mais de 3 dias sem a data de entrega.

  Os pedidos finalizados também entram, porque o pedido acabou mas o registro ficou incompleto. O botão **Completar** abre o pedido para edição; **Ver todos** leva à aba Pedidos já filtrada; **Lembrar amanhã** esconde o aviso até o dia seguinte, só para quem clicou. Quando não há nada faltando, o aviso some sozinho. Na aba Pedidos, esses pedidos têm o selo **Incompleto**, o campo que falta aparece como **Falta** e o filtro de status tem a opção **Com informações faltando**.
- Centros de distribuição podem ser o destino de um pedido sem contar como loja: aparecem só no campo "Loja" do pedido, fora de visitas, rotas e indicadores.
- Até três datas de agendamento e três de entrega por pedido, para pedidos entregues em partes. Todas aparecem na lista, no CSV e no PDF.
- Busca de cliente por código (`cd-clientes.js`), que preenche o nome e restringe a escolha de loja às redes daquele cliente.
- Itens escolhidos no catálogo comercial (`products-hiperroll.js`), com unidade de venda e quantidade.
- Exportação em CSV e PDF. No PDF cada item ocupa uma linha, com a quantidade em coluna própria, e um pedido só é dividido entre páginas quando não cabe em uma.

### Usuários

- Login individual, com nome e cargo exibidos na barra lateral.
- O cabeçalho de todos os PDFs traz como responsável quem estava logado ao exportar.
- Administradores cadastram, editam e excluem usuários e podem redefinir senhas pela janela **Usuários**.
- Cada pessoa troca a própria senha pelo botão **Trocar Senha**.
- Permissões por usuário: o administrador marca quais abas cada pessoa vê (Dashboard, Lojas, Produtos, Histórico de Visitas, Rotas, Rupturas, Pedidos, Fotos, Minha Rota) e se ela pode registrar e editar visitas. O atalho "Promotor" libera só a Minha Rota. Quem não tem acesso a Pedidos não recebe os pedidos do servidor; quem não tem a aba Fotos não consegue listar nem baixar as fotos.
- Os usuários com acesso a uma aba enxergam e alteram os mesmos dados dela.
- Várias pessoas podem usar o sistema ao mesmo tempo: o que uma grava aparece para as outras em até um minuto, sem recarregar a página, e ninguém sobrescreve o lançamento do colega.

### Auditoria

- O servidor registra, com usuário, data e hora: visitas e pedidos adicionados, editados e excluídos (inclusive as visitas criadas pelas fotos do promotor); baixas manuais de ruptura; planos de rota criados e excluídos; importações de CSV; limpeza de notificações; limpeza de fotos antigas; criação, alteração e exclusão de usuários; trocas de senha; e entradas no sistema.
- Nas edições, o registro guarda o valor de antes e o de depois de cada campo alterado. Nas exclusões, guarda o que foi apagado.
- Cada visita e cada pedido guarda quem adicionou e quem editou por último. O administrador vê isso nas listas ("por Fulano") e, com data e hora, dentro do modal de detalhes da visita e de edição do pedido. As rupturas resolvidas manualmente mostram quem deu a baixa.
- A aba **Auditoria** é exclusiva de administradores, com busca, filtros por mês, usuário e aba, e exportação em CSV.
- Os registros só são acrescentados: não existe ação no sistema para editá-los ou apagá-los.

### Espaço usado no servidor

Quadro no topo da aba **Auditoria**, visível só para administradores. É calculado na hora em que a aba abre (ou pelo botão de recalcular) e não grava nada.

- **Dados do sistema:** soma dos arquivos que cada pessoa baixa ao abrir o sistema (visitas, rupturas, pedidos, rotas, status das lojas). A barra compara com os **10 MB recomendados** e muda de cor: verde (Tranquilo) até 5 MB, laranja (Atenção) de 5 a 10 MB e vermelho (Hora de arquivar) acima disso. Passar de 10 MB não quebra nada, mas o sistema passa a demorar mais para abrir, principalmente no celular; é o momento de arquivar o histórico antigo.
- **Fotos:** tamanho e quantidade das fotos na pasta `uploads/`. Elas não pesam ao abrir o sistema, mas ocupam disco na hospedagem; para liberar espaço, use **Apagar antigas** na aba Fotos.
- **Histórico de auditoria:** tamanho e quantidade de meses dos arquivos de auditoria, lidos só nesta aba, um mês por vez.
- **Crescimento:** média por mês desde a visita mais antiga e, no ritmo atual, em quanto tempo os dados chegariam aos 10 MB.
- **Detalhe por tipo de dado:** registros, tamanho e participação de cada arquivo, para ver qual está crescendo.

### Importação de dados

- **Importar CSV** (somente administradores) adiciona lojas e produtos ao cadastro sem apagar o que já existe.
- Aceita vírgula ou ponto e vírgula como separador e reconhece as colunas pelo cabeçalho (loja, item ou produto, rede, status).

---

## Arquitetura

```mermaid
flowchart LR
    subgraph Navegador
        UI["index.html + style.css"]
        APP["app.js<br>estado, regras e telas"]
        DB["db.js<br>IndexedDB / localStorage"]
        ST["storage.js<br>sincronização"]
    end
    subgraph Servidor["Hospedagem PHP"]
        API["backend/api.php"]
        JSON[("backend/data/*.json")]
        UP[("uploads/")]
    end
    UI --> APP
    APP <--> DB
    APP <--> ST
    ST <-->|"HTTP + cookie de sessão"| API
    API <--> JSON
    API <--> UP
```

- **Cadastros fixos em arquivos JS.** Lojas e produtos ficam em `data.js`; coordenadas em `store-geo.js`; catálogo comercial em `products-hiperroll.js`; códigos de cliente em `cd-clientes.js`.
- **Persistência local.** `db.js` usa IndexedDB quando o sistema é servido por HTTP(S) e recorre ao `localStorage` quando aberto direto do arquivo.
- **Sincronização por diferenças.** `storage.js` guarda o último estado recebido do servidor e, ao gravar, envia só o que aquele usuário criou, alterou ou excluiu. O servidor aplica isso por cima do que já tem, então uma tela desatualizada nunca apaga o que outro usuário gravou. O painel informa a versão dos dados em que se baseou: se ninguém mais gravou desde então, a resposta traz só os itens enviados, como ficaram gravados (com autoria e códigos atuais), e não o estado completo; se alguém gravou, vem o estado completo. Os planos de rota sincronizam do mesmo jeito; na primeira abertura desta versão, os planos que existiam só no navegador são enviados ao servidor.
- **Atualização automática.** Com a tela visível, o painel consulta a versão dos dados a cada minuto, ao voltar para a aba e antes de cada gravação; só baixa o estado completo quando alguém gravou algo.
- **Desempenho no celular.** As respostas da API saem compactadas (gzip), cerca de um décimo do tamanho, e registrar uma visita custa uma consulta leve de versão mais uma gravação de poucos KB. Medido com 3.000 visitas no 4G simulado: o "Salvar" caiu de 13–15 s (baixava o estado completo, 2,8 MB, duas vezes) para 2–3 s. Depois de gravar, a janela fecha assim que o servidor confirma, e a tela é redesenhada uma vez só, logo em seguida (`requestViewRender` em `app.js`): antes, a lista de rupturas era montada 5 vezes por gravação e o painel, 2.
- **Gravações em fila.** O servidor usa uma trava para atender uma gravação por vez e troca cada arquivo de uma vez só, de modo que duas pessoas salvando no mesmo instante não corrompem nem perdem dados.
- **Tolerância a queda de conexão.** Uma alteração que não chegou ao servidor fica guardada no navegador e é reenviada na próxima sincronização ou na próxima abertura da página.
- **Backend sem banco de dados.** `backend/api.php` lê e grava arquivos JSON em `backend/data/` e salva as fotos em `uploads/`, com os dados de cada uma (hora, usuário, localização e distância da loja) em `backend/data/photos.json`.
- **Migrações de dados.** Quando um produto troca de código, o `api.php` converte uma única vez o que já estava gravado, na primeira chamada de um usuário logado depois da publicação. Antes de mexer, copia os arquivos para `backend/data/backup_<migração>/`, e o que foi feito fica anotado em `backend/data/migrations.json`. Depois disso, o código antigo que ainda chegar (de uma aba aberta com a versão anterior) também é convertido. Exemplo: em 11/2026, os reforçados de 50L e 100L das lojas BRAMIL passaram a ser os produtos **BRAMIL REFORCADO 50L** e **BRAMIL REFORCADO 100L**, separados do REFORCADO 100L de Atacadão BA, Barcelos e Super Bom. As visitas, as rupturas ativas, as resolvidas e as notificações dispensadas das lojas BRAMIL foram convertidas, sem perder histórico.
- **Fotos só com login.** A pasta `uploads/` é bloqueada para o navegador (`uploads/.htaccess`); as fotos são exibidas por `api.php?action=photo`, que confere a sessão.
- **Login validado no servidor.** Usuário e senha são conferidos pelo `api.php`, que só responde a quem tem sessão aberta. Nenhuma credencial fica no código.
- **PDF desenhado nativamente.** Cabeçalhos, gráficos e tabelas são desenhados direto no jsPDF, em vez de capturar a tela como imagem. Isso mantém o arquivo leve, com texto pesquisável, e evita páginas em branco em relatórios com milhares de registros.
- **Consultas rápidas.** As visitas são indexadas por loja em memória, e as tabelas longas carregam de 50 em 50 registros.

---

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Interface | HTML5, CSS3 e JavaScript puro (sem framework e sem build) |
| Gráficos | [Chart.js](https://www.chartjs.org/) |
| PDF | [html2pdf.js](https://github.com/eKoopmans/html2pdf.js) (jsPDF) |
| Ícones e fonte | Font Awesome 6 e Google Fonts (Outfit) |
| Persistência local | IndexedDB, com `localStorage` como alternativa |
| Backend | PHP 7.4+ com arquivos JSON |
| Hospedagem | Qualquer servidor com PHP (em produção na HostGator) |

---

## Estrutura do projeto

```
Trade-Marketing-HiperRoll/
├── index.html               # Estrutura da página, modais e carregamento dos scripts
├── style.css                # Identidade visual e layout responsivo
├── app.js                   # Estado, regras de negócio, telas e exportações
├── data.js                  # Cadastro de lojas e produtos
├── store-geo.js             # Coordenadas das lojas (aba Rotas)
├── products-hiperroll.js    # Catálogo comercial (aba Pedidos)
├── cd-clientes.js           # Código de cliente → redes atendidas (aba Pedidos)
├── db.js                    # Persistência local (IndexedDB / localStorage)
├── storage.js               # Sincronização com a API
│
├── backend/
│   ├── api.php              # Login, sessão e leitura/gravação dos dados
│   ├── setup.php            # Página única para criar o primeiro usuário (administrador)
│   ├── auth_config.php      # Leitura e gravação dos usuários no config.php
│   ├── config.example.php   # Modelo do config.php (o arquivo real não é versionado)
│   ├── test_write.php       # Diagnóstico de permissão de escrita no servidor
│   └── .htaccess            # Bloqueia o acesso direto aos dados e ao config.php
│
├── uploads/                 # Fotos das visitas (conteúdo não versionado)
│   └── .htaccess            # Bloqueia o acesso direto às fotos
├── docs/screenshots/        # Imagens usadas neste README
├── serve.ps1                # Servidor estático local em PowerShell
├── README-local-server.md   # Instruções do servidor local
├── SECURITY.md              # Cuidados com credenciais
└── LICENSE
```

---

## Como executar localmente

**Pré-requisitos:** um navegador atual. Para testar a sincronização com o servidor, também é necessário PHP 7.4 ou superior.

1. Clone o repositório:

   ```bash
   git clone https://github.com/LeonHauck/Trade-Marketing-HiperRoll.git
   cd Trade-Marketing-HiperRoll
   ```

2. Suba um servidor na pasta do projeto.

   Somente a interface (Windows, sem instalar nada):

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1 -Port 8000
   ```

   Interface e backend (com PHP instalado):

   ```bash
   php -S localhost:8000
   ```

3. Acesse `http://localhost:8000`.

Com o backend PHP, abra antes `http://localhost:8000/backend/setup.php` para criar o usuário e a senha de teste.

Sem o backend PHP, o sistema abre em modo local: aceita qualquer login e guarda os dados apenas no navegador. Esse modo só existe em `localhost` ou ao abrir o `index.html` direto do disco.

---

## Publicação em produção

1. Envie todos os arquivos para a pasta pública da hospedagem.
2. Abra `https://seu-dominio/backend/setup.php` e crie o primeiro usuário, que será o administrador. A página grava `backend/config.php` no servidor e se bloqueia em seguida. Os demais usuários são criados dentro do painel, na janela **Usuários**.
3. Garanta permissão de escrita para o PHP em `backend/`, `backend/data/` e `uploads/`. As pastas de dados são criadas automaticamente no primeiro acesso. Envie também o `uploads/.htaccess`, que impede abrir as fotos sem login.
   O download das fotos em `.zip` usa a extensão `ZipArchive` do PHP, ativa na maioria das hospedagens. Sem ela, o botão fica desabilitado e as fotos continuam acessíveis uma a uma.
4. Abra `backend/test_write.php` no navegador para confirmar que a gravação funciona.
5. Ao publicar uma nova versão, atualize o sufixo `?v=` dos scripts e do CSS no `index.html` para que os navegadores não usem a cópia em cache.

Para trocar a senha, use o botão **Trocar Senha** na barra lateral do painel: ele pede a senha atual e a nova. Os outros aparelhos conectados precisam entrar de novo.

Se alguém esquecer a senha, um administrador define outra na janela **Usuários**. Se o único administrador esquecer a dele, apague `backend/config.php` pelo gerenciador de arquivos da hospedagem e abra o `setup.php` novamente; nesse caso os outros usuários precisam ser recriados.

---

## API do backend

Todas as chamadas vão para `backend/api.php?action=<ação>`. Fora `login`, `logout` e `session`, todas exigem o cookie de sessão criado no login e respondem `401` sem ele.

| Ação | Método | Descrição |
|---|---|---|
| `login` | POST | Confere usuário e senha e abre a sessão |
| `logout` | POST | Encerra a sessão |
| `change_password` | POST | Troca a própria senha, conferindo a atual, e encerra as outras sessões do usuário |
| `users_list` | GET | Lista os usuários (somente administrador) |
| `user_save` | POST | Cria ou altera um usuário: nome, cargo, permissão e senha (somente administrador) |
| `user_delete` | POST | Exclui um usuário e encerra as sessões dele (somente administrador) |
| `audit_log` | GET | Registros de auditoria de um mês (somente administrador) |
| `audit_event` | POST | Registra na auditoria uma ação feita no navegador (plano de rota, importação de CSV) |
| `storage_stats` | GET | Espaço usado: tamanho e registros de cada arquivo de dados, fotos e auditoria (somente administrador; só leitura) |
| `session` | GET | Informa se a sessão do navegador ainda é válida |
| `load` | GET | Retorna todo o estado: visitas, rupturas, histórico, pedidos, status das lojas, fotos e a versão dos dados |
| `version` | GET | Retorna só a versão dos dados, para o painel saber se há novidades |
| `sync` | POST | Aplica as alterações enviadas (itens criados, alterados e excluídos). Com `base` igual à versão atual, devolve só os itens enviados (`partial`); senão, o estado completo |
| `upload_photo` | POST | Envia uma foto (de uma visita ou da rota do promotor), com a loja e a localização do celular; o servidor grava a hora, o usuário e a distância até a loja. Na rota do promotor, a primeira foto do dia na loja cria a visita |
| `delete_photos` | POST | Remove as fotos de uma visita |
| `photo` | GET | Abre uma foto de `uploads/` (exige sessão) |
| `photos_list` | GET | Lista as fotos com os dados de cada uma (permissão Fotos) |
| `photos_zip` | GET | Baixa as fotos de um período em `.zip`, com `fotos.csv` (permissão Fotos) |
| `photos_delete` | POST | Apaga as fotos anteriores a uma data (somente administrador) |
| `promoters` | GET | Lista os usuários com Minha Rota, para atribuir planos (permissão Rotas) |

As ações `save_*` e `delete_*` de versões anteriores continuam no código apenas para abas que ficaram abertas com o painel antigo.

---

## Segurança

- **Login no servidor.** O `backend/api.php` confere usuário e senha e abre uma sessão. Sem sessão válida, nenhuma ação de leitura ou gravação responde.
- **Usuários individuais.** Cada pessoa tem login e senha próprios. Só administradores gerenciam usuários, e o servidor confere essa permissão a cada chamada.
- **Senha fora do código.** Os usuários e os hashes das senhas ficam em `backend/config.php`, criado pelo `setup.php` direto no servidor. O arquivo está no `.gitignore` e a senha nunca é gravada em texto puro.
- **Sessão.** Cookie `HttpOnly` e `SameSite=Lax` (e `Secure` sob HTTPS), válido por 30 dias sem uso. Trocar a senha encerra as sessões abertas.
- **Troca de senha.** Feita no próprio painel, exige a senha atual e encerra as sessões dos outros aparelhos.
- **Tentativas de login.** Após 8 senhas erradas do mesmo IP (no login ou na troca de senha), o acesso fica bloqueado por 15 minutos.
- **Auditoria.** Cada alteração fica registrada no servidor com o usuário que a fez, em arquivos mensais dentro de `backend/data/`. Senhas nunca são gravadas nos registros.
- **Mesma origem.** A API não envia cabeçalhos de CORS: só o próprio site consegue chamá-la.
- **Fotos.** Só abrem com login; listar, baixar em `.zip` e apagar dependem da permissão Fotos (apagar, de administrador). A localização é lida só no momento da foto: o sistema não acompanha o promotor fora disso.
- **Limites conhecidos.** As abas visíveis são definidas por usuário. O servidor bloqueia de fato Pedidos, Fotos e os planos de rota (o promotor recebe só os dele e não consegue alterá-los); visitas, lojas e rupturas são enviadas a todos os usuários logados, porque o registro de visitas depende delas. A distância da foto usa o GPS informado pelo celular, que um aparelho adulterado pode falsificar.

Mais orientações em [SECURITY.md](./SECURITY.md).

---

## Solução de problemas

| Sintoma | O que verificar |
|---|---|
| Alterações não aparecem após publicar | Atualize o sufixo `?v=` no `index.html` ou recarregue com Ctrl+F5 |
| Lançamento de um colega não aparece | Aguarde até um minuto ou recarregue a página; se persistir, saia e entre de novo e confirme que `backend/data/` aceita escrita |
| Erro “Arquivo de dados ilegível no servidor” | Um arquivo de `backend/data/` está corrompido; restaure-o de um backup. O sistema não grava por cima para não perder o conteúdo |
| Fotos não são salvas | Verifique a permissão de escrita em `uploads/` com `backend/test_write.php` |
| Fotos aparecem "sem localização" | No celular, ative o GPS e permita a localização para o site no navegador. A localização só funciona em HTTPS |
| Fotos quebradas na aba Fotos | Confira se a sessão não expirou (entre de novo) e se o arquivo ainda existe em `uploads/` |
| Promotor não vê a rota | O plano precisa estar atribuído a ele no campo Promotor da aba Rotas e ter paradas na data de hoje |
| Tela de login diz “Sistema ainda não configurado” | Falta o `backend/config.php`: abra `backend/setup.php` e defina usuário e senha |
| Preciso desfazer uma migração de dados | Os arquivos de antes estão em `backend/data/backup_<migração>/`. Copie-os de volta para `backend/data/` junto com a versão anterior do sistema; com a versão atual, a migração roda de novo |
| Login bloqueado por excesso de tentativas | Aguarde 15 minutos ou apague `backend/data/login_attempts.json` no servidor |
| Alguém esqueceu a senha | Um administrador define outra na janela **Usuários** |
| O único administrador esqueceu a senha | Apague `backend/config.php` no servidor e abra `backend/setup.php` novamente (os outros usuários precisam ser recriados) |
| PDF não é gerado | Verifique se o navegador conseguiu carregar Chart.js e html2pdf.js (dependem de acesso à internet) |
| Aviso de “Erro de Script” ao abrir do disco | Use um servidor local em vez de abrir o arquivo diretamente |

---

## Autor e licença

Desenvolvido por **[Leon Hauck](https://www.linkedin.com/in/leon-hauck/)** para a **HiperRoll Embalagens**.
Em produção desde junho de 2026, com evolução contínua.

Distribuído sob a licença [MIT](./LICENSE).

# Central de Automações — RVW

Painel web pessoal (PWA) para acompanhar e agir sobre os três fluxos automatizados no Gemini sem precisar vasculhar conversas ou abrir rascunhos do Gmail no celular.

## Arquitetura (Custo Zero)

- **Banco de Dados:** Google Sheets (`Central_Automacoes_DB`) dentro da pasta `databases automações` no Google Drive.
- **API e Ponte de Ações:** Google Apps Script publicado como Web App (`apps-script/Code.gs`), com autenticação por token salvo em `PropertiesService`.
- **Front-end (PWA):** `index.html` + `manifest.json` hospedados no **GitHub Pages**.

## Recursos no Google Drive

- **Pasta `databases automações`:** `14j3As98oIHofnEC4g8EAd28KcjLu-0CA`
- **Subpasta `LinkedIn_Imagens`:** `1Q86lAc3NF6c9zYfcqyd2fHSZYxZBZYat`
- **Planilha `Central_Automacoes_DB`:** `1_lxPjUctIX3tQatu0kfXXgSON8sc-QClxpypielaSes`

### Estrutura das Abas

1. **`Vagas`:** `id` | `data` | `empresa` | `titulo` | `link` | `tipo` (`email` ou `mensagem`) | `rascunho_id` | `mensagem_pronta` | `resumo` | `status` (`pendente`, `enviado`, `concluido`, `descartado`, `historico`)
2. **`Posts_LinkedIn`:** `id` | `data` | `tema` | `texto_post` | `imagem_url` | `status` (`pendente`, `postado`, `descartado`, `historico`)
3. **`Casas_Piracaia`:** `id` | `data` | `titulo` | `bairro` | `preco` | `descricao` | `foto_url` | `link` | `status` (`pendente`, `visitado`, `descartado`, `historico`)

## Critérios das 3 Automações

### 1. Buscar vagas PJ e CLT
- **Agendamento:** Seg., qua. e sex., por volta das 09:00.
- **Frentes:** (A) Full Stack C#/.NET + TypeScript/Vue/Angular e Analista de Sistemas PJ remoto; (B) Python/FastAPI e Engenheiro de IA (LLMs, RAG e Agentes) PJ remoto (inclui CLT de alto alinhamento).
- **Fontes:** Marcador `Vagas-IA` do Gmail (trocado para `Vagas-IA-Excluir` após triagem), LinkedIn, Gupy, Indeed, Remotar, VagasPJ, ProgramaThor, DevVagas e páginas de carreiras.
- **Saída:** Rascunhos HTML no Gmail com o currículo oficial em PDF anexado (`rascunho_id` gravado na aba `Vagas`).

### 2. Criar posts LinkedIn especialista
- **Agendamento:** Ter., qui. e sáb., por volta das 09:00.
- **Pilares:** Terça (Engenharia Prática, Arquitetura e Desmistificação de IA), quinta (Notícias, Mercado e Oportunidades para PMEs) e sábado (Diagnóstico de Gargalos e Captação PJ).
- **Regras:** Foco em donos de PMEs, CTA para `https://rvwierzba.github.io/consultoria.html`, 3 a 5 hashtags, sem clichês de IA e sem citar detalhes confidenciais do RETSYS Web v2.

### 3. Buscar casas Piracaia e Atibaia
- **Agendamento:** Seg. e qui., por volta das 10:00.
- **Critérios:** Casas para alugar em Piracaia (SP) ou Atibaia (SP), mínimo de 2 quartos, valor total mensal entre R$ 1.500 e R$ 3.000 e que aceitem pet (cachorro de porte pequeno, Shih Tzu).
- **Fontes:** OLX, ZAP Imóveis, VivaReal e imobiliárias locais.

## Passo a Passo de Implantação

### Parte 1 — Google Apps Script (API + Gmail)

1. Abra a planilha `Central_Automacoes_DB` no Google Sheets.
2. Clique em **Extensões → Apps Script**.
3. Apague o código padrão e cole todo o conteúdo de `apps-script/Code.gs`.
4. Clique em **Salvar** (`Ctrl+S`).
5. No menu de funções acima do editor, selecione **`setupToken`** e clique em **Executar**.
   - Na primeira vez, clique em **Revisar permissões**, escolha sua conta Google, clique em **Avançado → Acessar projeto (não seguro)** e permita o acesso (Gmail e Planilhas).
6. Copie o **`API_TOKEN`** exibido no **Log de execução** (guarde esse token).
7. Clique em **Implantar → Nova implantação**:
   - Tipo: **App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa** *(o acesso real aos dados e envio de e-mail fica protegido pelo `API_TOKEN`)*
8. Clique em **Implantar** e copie a **URL do App da Web** (termina em `/exec`).

### Parte 2 — GitHub e GitHub Pages

1. Acesse `https://github.com/new` e crie um repositório (ex.: `central-automacoes`).
   - Pode ser **público** (o token e a URL do Apps Script **não** ficam no código — são salvos apenas no `localStorage` do seu navegador/celular).
2. Suba os arquivos deste projeto (`index.html`, `manifest.json`, `README.md` e `apps-script/Code.gs`).
3. No repositório, vá em **Settings → Pages**.
4. Em **Source**, escolha **Deploy from a branch**, selecione **`main`** e pasta **`/ (root)`**, depois clique em **Save**.
5. Aguarde ~1 minuto e abra a URL gerada (ex.: `https://rvwierzba.github.io/central-automacoes/`).

### Parte 3 — Conectar e Instalar no Celular

1. Abra a URL do GitHub Pages no computador e no celular.
2. Clique em **Configurar**, cole a **URL do Web App (`/exec`)** e o **`API_TOKEN`**, e clique em **Salvar e conectar**.
3. No celular:
   - **Android (Chrome):** Menu `⋮` → **Adicionar à tela inicial** / **Instalar app**.
   - **iOS (Safari):** Ícone de compartilhar → **Adicionar à Tela de Início**.

## Segurança

- Nunca coloque o `API_TOKEN` dentro do `index.html` ou do `README.md` no GitHub.
- Se precisar invalidar o acesso, rode `setCustomToken('novo-token-forte')` no Apps Script e atualize no botão **Configurar** do painel.

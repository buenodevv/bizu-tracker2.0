# Bizu Tracker — Estudo Estratégico para Concursos

Aplicativo Web Responsivo + **PWA** (computador e celular) sincronizado na nuvem via **Supabase (PostgreSQL + Auth + RLS)**, projetado para guiar toda a jornada de aprovação em concursos públicos.

## Funcionalidades Principais

1. **Edital Verticalizado (`/edital`)**:
   - Controle de **Teoria**, **Revisão** e **Questões** por tópico com cálculo automático de `% de acertos`.
   - Verticalizador híbrido: cole o texto do PDF para separar os tópicos instantaneamente via parser local ou estruturar múltiplas matérias com **IA (Gemini ou DeepSeek)**.
2. **Ciclo de Estudos Inteligente (`/ciclo`)**:
   - Cálculo proporcional de blocos ponderado por **Peso na Prova × Nº de Questões × Nível de Domínio & Taxa Real de Acertos**, intercalando disciplinas automaticamente.
3. **Cronômetro de Horas Líquidas & Pomodoro (`/cronometro`)**:
   - Persistente contra recarregamento/bloqueio de tela, com mini-player global no topo e alimentação automática do Ciclo e do Edital ao encerrar a sessão.
4. **Bizuário — Resumos através de Questões & Caderno de Erros (`/bizuario`)**:
   - Engenharia reversa da banca classificando a causa do erro (*Lacuna Teórica*, *Pegadinha da Banca*, *Letra de Lei*, *Jurisprudência*, *Desatenção*) e gerando resumos acionáveis + flashcards com 1 clique.
5. **Flashcards com Repetição Espaçada SM-2 (`/flashcards`)**:
   - Revisão ativa com atalhos de teclado (`Espaço`, `1`–`4`) no PC e interface touch no celular.
6. **Painel Estratégico (`/dashboard`)**:
   - Horas líquidas vs. meta semanal, pontuação líquida (incluindo modo Certo/Errado estilo Cebraspe), Heatmap de constância de 28 dias, evolução de 14 dias e **Matriz de Prioridade: Onde Ganhar Pontos**.

## Como Rodar Localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`. As chaves do projeto Supabase (`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) já estão configuradas no `.env.local`. Para ativar o assistente opcional de IA, defina `GEMINI_API_KEY` (ou `DEEPSEEK_API_KEY`) no `.env.local`, ou insira a chave diretamente no botão **IA** dentro do app e escolha o provedor desejado.

## IA em Produção (Docker / EasyPanel)

O `.env.local` é ignorado pelo build (`dockerignore` exclui `.env.*`), então as chaves de IA **não vão junto para a imagem**. No ambiente de produção, faça um destes dois:

1. **Recomendado** — defina `DEEPSEEK_API_KEY` (e/ou `GEMINI_API_KEY`) como **variável de ambiente do container** no painel (EasyPanel → seu app → Environment/Variáveis). Como são variáveis de servidor, são lidas em tempo de execução sem precisar rebuild.
2. **Alternativa** — abra o app em produção, clique em **IA** e informe a chave do provedor escolhido. A chave fica salva apenas no navegador de quem a inseriu.

# Diário de Obra — protótipo (HTML instalável / PWA)

Protótipo para apresentar ao cliente. Ele abre no navegador e pode ser instalado no celular como app.

## O que o cliente pediu (áudio de 02/12/2026) e onde isso está no app

| Pedido | No protótipo |
|---|---|
| Lista de obras em andamento, cada uma com seu centro de custo (nº do orçamento) | Aba **Obras**. O gestor cadastra nº do orçamento, horas orçadas, início e prazo |
| O encarregado entra na obra e lança o diário do dia | Botão **Novo diário** dentro da obra |
| Fotos e descrição do que foi feito e de como foi feito | Seções **Serviços executados** e **Fotos** (abre a câmera no celular) |
| Problemas: chuva, segurança não liberou, falta de material do cliente… | **Ocorrências** (botões rápidos) e campo de observações |
| Cadastro de funcionários e cargos. O encarregado só toca nas pessoas | Aba **Equipe** (gestor). No diário, marca quem trabalhou e informa entrada e saída |
| O app calcula as horas | Saída − entrada − intervalo, por pessoa e no total do dia |
| Horas orçadas × consumidas por projeto, saber se está atrasado | Página da obra: barras, saldo, projeção e alertas de atraso |
| Visão geral na entrada do app | **Painel geral** |
| Acesso para gestor, encarregado e cliente | **Cada pessoa tem usuário e senha próprios** (aba **Acessos**, só o gestor). O encarregado vê só as obras liberadas para ele (ou todas). O cliente vê só as obras vinculadas a ele e não edita nada. Dá para bloquear um acesso e enviar usuário e senha pelo WhatsApp |
| Funcionários acompanharem | Perfil **Funcionário**: tela **Minhas horas** com horas do mês, dias trabalhados, horas por obra e o dia a dia. Não vê orçamento nem edita nada. O acesso é criado em **Equipe** ou **Acessos** |
| Atualizar entre vários aparelhos | Sincronização pelo **Supabase** (ver abaixo). Funciona sem internet e envia quando a conexão volta |

Extras: exportar as horas em planilha (CSV, com o centro de custo), gerar PDF do diário, backup.

### Como o atraso é calculado
- **Prazo decorrido** (hoje entre o início e o prazo) × **avanço físico** (informado no diário).
- **Horas consumidas %** × **avanço físico**.
- Diferença acima de 5 pontos: *Atenção*. Acima de 15 pontos, prazo vencido ou horas estouradas: *Atrasada*.

## Acessos de demonstração (usuário / senha)
- Gestor: `gestor` / `admin`
- Encarregados: `joao` / `1234` (todas as obras) · `paulo` / `2222` (só a 2026-131) · `ricardo` / `3333` (só a 2026-137)
- Funcionários: `jose` / `1111` · `lucas` / `1111` · `andre` / `1111`
- Clientes: `alfa` / `alfa123` (2 obras) · `beta` / `beta123` · `gama` / `gama123`

Cada pessoa pode trocar a própria senha em **Ajustes**. A lista de demonstração na tela de entrada pode ser escondida em **Ajustes**.

## Rodar no PC
```
python -m http.server 8765
```
Depois abra http://localhost:8765

## Layout
- **Web (tela ≥ 960 px):** menu lateral escuro, painel com 4 indicadores em linha e obras em 2 colunas, tela de entrada dividida.
- **Android / celular:** barra de navegação inferior, botões e campos com área de toque maior e sem zoom ao digitar.
- **iPhone / iPad:** o app reconhece o aparelho e muda para o padrão iOS: fonte do sistema (SF), barras translúcidas, listas agrupadas em fundo cinza, controles arredondados e respeito ao notch e à barra inferior. O guia de instalação mostra o passo a passo do Safari (Compartilhar → Adicionar à Tela de Início).
  Para ver o visual iOS no computador, abra o endereço com `?ios` no fim (ex.: `http://localhost:8765/?ios`).

## Sincronizar entre aparelhos (Supabase, plano gratuito)
1. Crie um projeto em supabase.com.
2. Em **SQL Editor**, cole e rode o arquivo `supabase.sql`.
3. Em **Project Settings → API**, copie a *Project URL* e a chave *anon public*.
4. Coloque as duas no arquivo `config.js` e publique o app. Todos os aparelhos já entram conectados.
   (Para testar sem publicar: entre como gestor → **Ajustes → Sincronização → Conectar servidor**.)

O primeiro aparelho que conecta com o servidor vazio envia os dados dele. Os outros baixam os dados do servidor. As mudanças chegam aos outros aparelhos em até 10 segundos, ou na hora em que o app é aberto. O ponto colorido no topo mostra o estado: verde sincronizado, amarelo aguardando envio ou sem internet, vermelho erro.
Para começar a usar de verdade, apague os dados de exemplo em **Ajustes → Começar do zero**.

## Instalar no celular
Para instalar, o app precisa estar num endereço **https** (GitHub Pages, Netlify, Cloudflare Pages etc.). Basta subir a pasta inteira (`index.html`, `config.js`, `sync.js`, `manifest.webmanifest`, `sw.js`, `icons/`).
- **Android (Chrome):** abra o link, toque em **Instalar no celular** ou em menu ⋮ → *Instalar app*.
- **iPhone (Safari):** Compartilhar → *Adicionar à Tela de Início*.

## Limitações do protótipo (para a versão final)
- **Segurança:** a sincronização usa a chave pública do Supabase com acesso liberado. Quem tiver o link do app e souber olhar o código consegue ler todos os dados, inclusive as senhas. Para uso real é preciso trocar por login do Supabase Auth com regras por perfil.
- Se duas pessoas editarem **o mesmo** registro ao mesmo tempo, vale a última gravação.
- As fotos vão junto com o diário. Na versão final é melhor guardá-las no Storage do Supabase.
- As fotos ficam compactadas no aparelho, com limite de cerca de 5 MB no total.
- Depois, o mesmo código pode virar um APK para a Play Store ou para instalação direta (Capacitor/TWA).

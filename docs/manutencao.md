# Manutenção do site

## Ambiente local

Use Node.js 24 com npm. Os comandos partem da raiz do repositório. A instalação usa o arquivo de dependências travadas. A geração do site usa os dados versionados e dispensa credenciais ou consultas aos serviços acadêmicos.

```sh
npm ci
npm run dev -- --port 4328
```

O Astro atualiza os componentes durante o desenvolvimento. O Pagefind lê o HTML gerado em `dist/`. O comando de desenvolvimento gera uma primeira versão do índice. Depois de alterar o conteúdo, execute `npm run build` para atualizar os resultados da busca. Para inspecionar o site gerado, use `npm run preview -- --host 127.0.0.1 --port 4328` com a porta livre.

| Português                     | Inglês                            | Conteúdo                                                    |
| ----------------------------- | --------------------------------- | ----------------------------------------------------------- |
| `/`                           | `/en/`                            | Apresentação, temas, destaques, trajetória e contato        |
| `/pesquisa/direito-a-cidade/` | `/en/research/right-to-the-city/` | Exemplo de linha de pesquisa                                |
| `/publicacoes/`               | `/en/publications/`               | Catálogo e filtros compartilháveis                          |
| `/trajetoria/`                | `/en/background/`                 | Formação, grupos, atuação, entrevistas, eventos e pareceres |
| `/cv/`                        | `/en/cv/`                         | Currículo para leitura, impressão e download                |
| `/busca/`                     | `/en/search/`                     | Busca no idioma da página                                   |
| `/privacidade/`               | `/en/privacy/`                    | Dados locais, links e serviços externos                     |

## Atualizações de conteúdo

| Alteração               | Arquivos e cuidados                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nome, contato ou perfil | [Perfil](../src/data/profile.ts) e [textos da interface](../src/data/ui.ts). Revise também a [apresentação](../src/components/Experience.astro), o manifesto e as imagens de compartilhamento.                                                         |
| Nova publicação         | Adicione uma ficha em [obras](../src/data/works/), com `id` único e permanente, créditos na ordem publicada, ano, veículo, URL, temas e resumos nos dois idiomas. O [esquema](../src/lib/publications.ts) valida os campos e define os destaques.      |
| Referência              | Confira o [formato das citações](../src/lib/bibliography.ts) e os [dados estruturados](../src/lib/structured-data.ts). Mantenha os créditos de tradução separados da autoria. Registre dúvidas nas [notas das obras](fontes-obras.json).               |
| Linha de pesquisa       | Mantenha os dois textos em [studies](../src/content/studies/) e os respectivos caminhos, leituras e títulos em [topics.ts](../src/data/topics.ts). Referencie obras por `id`.                                                                          |
| Formação e atividade    | Revise [trajetória](../src/data/trajectory.ts), [cursos](../src/data/courses.json), [eventos](../src/data/events.json) e [fontes](fontes-trajetoria.json). Os identificadores dos cursos e eventos são compartilhados pela busca e pelos dois idiomas. |
| Currículo               | As versões em HTML e PDF usam os [mesmos dados](../src/lib/cv.ts). Revise as duas páginas em A4 em cada idioma. A geração acusa conteúdo que exceda o espaço reservado.                                                                                |
| Idiomas e rotas         | Atualize os [pares de URLs](../src/lib/i18n.ts), crie as páginas e verifique os links nos dois idiomas. A busca e o erro 404 ficam fora do sitemap.                                                                                                    |
| Domínio                 | Mantenha [Astro](../astro.config.mjs), [CNAME](../CNAME), [CNAME público](../public/CNAME), [robots.txt](../public/robots.txt) e expectativas dos testes em acordo.                                                                                    |

O catálogo exporta `/publications.bib` e um arquivo em `/bib/<id>.bib` por trabalho. Os dois currículos ficam em `/cv/norberto-knebel-pt.pdf` e `/cv/norberto-knebel-en.pdf`. Não edite os arquivos em `dist/`. Eles são recriados a cada compilação.

## Dependências de compilação

Na árvore de `svgo@4.1.0`, o [package.json](../package.json) fixa [css-what 8.1.0](https://github.com/advisories/GHSA-4x64-245j-54h4) e `css-select` 7.0.0. O arquivo de dependências trava [domutils em 4.1.2](https://github.com/advisories/GHSA-42h4-gpjh-8xhf). Ao atualizar o SVGO, confira `npm ls css-what css-select domutils` e `npm audit`, remova as exceções que já forem dispensáveis e teste a geração dos ícones.

## Validação local

```sh
npx --no-install playwright install chromium
npm audit
npm run format:check
npm run lint
npm run check
export BUILD_REVISION="$(git rev-parse HEAD)"
npm run build
npm run validate:html
npx --no-install playwright test
```

O Playwright usa a porta 4327. A opção `--ignore-lock` mantém o Astro em primeiro plano e permite ao Playwright encerrar a prévia ao terminar. Para compilar e testar em uma etapa, use `npm test`. Os testes percorrem as páginas nos temas claro e escuro, verificam links internos e fragmentos, executam o axe e exercitam menu, filtros, busca, idiomas, metadados, créditos, downloads e impressão. A [validação de qualidade](../.github/workflows/quality.yml) inclui o [Lighthouse](../lighthouserc.json) e guarda os dois currículos como artefatos.

Para ensaiar a conferência do site em um segundo terminal, mantenha a prévia do build identificado acima na porta 4328 e execute o comando abaixo.

```sh
PUBLIC_SITE_URL=http://127.0.0.1:4328 EXPECTED_REVISION="$(git rev-parse HEAD)" node scripts/verify-production.mjs
PUBLIC_SITE_URL=http://127.0.0.1:4328 npm run verificar:publicacao
```

## Stack de revisão

A versão inicial foi dividida em uma base e treze branches locais cumulativas. A versão completa está em `stack/13-acessibilidade`. Para conferir uma etapa, compare a branch da linha anterior com a da etapa em questão. Por exemplo, `git diff stack/02-bibliografia...stack/03-publicacoes` mostra a integração do catálogo.

| Branch                    | Conteúdo acrescentado                                               |
| ------------------------- | ------------------------------------------------------------------- |
| `main`                    | Base Astro independente e configuração do domínio                   |
| `stack/01-identidade`     | Identidade, navegação, página inicial e idiomas                     |
| `stack/02-bibliografia`   | Dados bibliográficos, validação e BibTeX                            |
| `stack/03-publicacoes`    | Catálogo, filtros, citações e fichas                                |
| `stack/04-pesquisa`       | Textos temáticos e leituras relacionadas                            |
| `stack/05-trajetoria`     | Formação, atuação, eventos e entrevistas                            |
| `stack/06-curriculo`      | Currículos para a web, impressão e PDF                              |
| `stack/07-busca`          | Índice bilíngue e busca local                                       |
| `stack/08-fontes`         | Fontes complementares, PDFs e créditos                              |
| `stack/09-qualidade`      | Testes de acessibilidade, metadados e publicação                    |
| `stack/10-navegacao`      | Links diretos para os resultados da trajetória e revisão das fontes |
| `stack/11-entrega`        | Validação contínua, publicação manual e documentação                |
| `stack/12-dependencias`   | Atualização das dependências e controle da prévia nos testes        |
| `stack/13-acessibilidade` | Rótulos para navegação por voz e espaço estável para os filtros     |

## Publicação futura

O site pode ser servido por qualquer hospedagem estática que entregue o conteúdo de `dist/` na raiz de `https://norberto.knebel.inf.br/` e use `404.html` para páginas ausentes. Para usar GitHub Pages, a sequência abaixo mantém a publicação sob controle manual.

**Medição opcional.** Antes de definir `PUBLIC_GA_MEASUREMENT_ID` nas variáveis do GitHub Actions, desative a Medição otimizada no fluxo da Web do GA4, inclusive as [visualizações por mudança no histórico](https://developers.google.com/analytics/devguides/collection/ga4/views#disable_page_changes_based_on_browser_history_events). O catálogo atualiza a URL ao filtrar. A opção `send_page_view: false` sozinha deixa esses eventos automáticos ativos. Sem a variável, o site funciona com a medição desligada.

1. Integre a versão revisada ao branch padrão e confira a execução de **Qualidade**. O fluxo [Publicar site](../.github/workflows/deploy.yml) só é iniciado manualmente.
2. Em **Settings > Pages**, escolha [GitHub Actions como origem da publicação](https://docs.github.com/pt/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Cadastre `norberto.knebel.inf.br` como domínio personalizado. Os arquivos CNAME no repositório servem de referência para o projeto e o verificador.
3. Configure o registro DNS `CNAME` de `norberto` para o endereço `<conta>.github.io` do proprietário do repositório, sem incluir o caminho do projeto. Confira a [documentação de domínio personalizado e HTTPS](https://docs.github.com/pt/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
4. Quando o domínio estiver pronto, escolha a revisão aprovada em **Actions > Publicar site > Run workflow**. O fluxo usa o mesmo commit na geração e na [verificação](../scripts/verify-production.mjs). A verificação consulta o domínio por HTTPS, confere o identificador da revisão, as páginas do sitemap, as buscas, os currículos, as imagens de compartilhamento e a bibliografia.
5. O job `verify` recupera o artefato `github-pages` da mesma execução. A [comparação da publicação](../scripts/verificar-publicacao.mjs) usa o conteúdo extraído em `dist/` para conferir os metadados, os cartões, os ícones e todos os arquivos de `/_astro/`, inclusive os módulos importados por outros scripts. Divergências fazem a verificação falhar depois do deploy.

Se a verificação falhar depois da publicação, confira a rota indicada, a revisão do HTML e a propagação do domínio. Para retornar a uma versão anterior, selecione uma revisão já validada e publique novamente.

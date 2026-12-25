# Camada de borda no Cloudflare (HTTPS, cabecalhos, cache e bots de IA)

## Diagnostico de base em `norberto.knebel.inf.br`

Na inspecao do dominio publicado antes desta otimizacao:

1. Nenhum dos seis cabecalhos de seguranca (`Strict-Transport-Security`,
   `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
   `X-Frame-Options` e `Content-Security-Policy`) estava sendo entregue.
2. Os arquivos com hash em `/_astro/` chegavam com `cache-control: max-age=14400`
   (4 horas), forcando revalidacoes desnecessarias.
3. O recurso **Email Address Obfuscation** do Cloudflare estava ativo no HTML,
   reescrevendo `mailto:norberto@knebel.inf.br` para `/cdn-cgi/l/email-protection`
   e injetando `/cdn-cgi/scripts/.../email-decode.min.js`. Isso prejudica leitura
   sem JavaScript e conflita com uma CSP estrita.
4. O subdominio `www.norberto.knebel.inf.br` (4o nivel) apresenta erro de
   handshake TLS em HTTPS por ficar fora do certificado Universal SSL gratuito
   (`*.knebel.inf.br`). O dominio canonico e exclusivamente
   `https://norberto.knebel.inf.br`.
5. O Cloudflare Web Analytics nao estava injetado no HTML.

## Arquivos versionados

- [headers.json](../infra/cloudflare/headers.json): regra de cabecalhos de
  resposta (`http_response_headers_transform`) restrita a
  `(http.host eq "norberto.knebel.inf.br")`.
- [cache.json](../infra/cloudflare/cache.json): regra de cache
  (`http_request_cache_settings`) restrita a `/_astro/` em
  `norberto.knebel.inf.br`, com TTL de 1 ano (`31536000` segundos) na borda e no
  navegador.
- [asset-headers.json](../infra/cloudflare/asset-headers.json) define
  `Cache-Control: public, max-age=31536000, immutable` nas respostas 200, 206 e
  304 de `/_astro/` no mesmo host.
- [redirects.json](../infra/cloudflare/redirects.json): regra de redirecionamento
  permanente (`301`) de `http://norberto.knebel.inf.br` para `https://` com
  preservacao de caminho e parametros UTM.

### Detalhes importantes da CSP deste site

A política usa a própria origem como padrão. Copie a lista exata do
[manifesto](../infra/cloudflare/headers.json). O verificador compara os conjuntos
de diretivas e valores, inclusive permissões adicionais.

1. O Astro incorpora scripts e estilos ao HTML. `'unsafe-inline'` em
   `script-src` e `style-src` permite executar esses blocos, inclusive o ajuste
   inicial do tema. Essa permissão também admite outros blocos inline.
2. `'wasm-unsafe-eval'` permite ao Pagefind executar WebAssembly nas buscas
   `/busca/` e `/en/search/`. A permissão `data:` em `img-src` cobre imagens
   incorporadas como URLs de dados.
3. `form-action` inclui `https://virtual.unijui.edu.br` para o formulário que
   solicita à universidade o arquivo da tese.
4. O script do GA4 vem de `www.googletagmanager.com`. A política autoriza
   conexões a subdomínios de `googletagmanager.com`, `google-analytics.com` e
   `analytics.google.com`, além de imagens nos dois primeiros grupos. O código
   só inicia a medição com consentimento explícito.

## Como aplicar no painel do Cloudflare

Todas as regras abaixo usam filtro restrito a `norberto.knebel.inf.br` para nao
interferir em `knebel.inf.br` nem em outros subdominios da zona.

1. **Cabecalhos de seguranca**:
   - Na zona `knebel.inf.br`, abra **Rules > Transform Rules > Modify Response Header**.
   - Crie uma regra com a expressao `(http.host eq "norberto.knebel.inf.br")`.
   - Configure os seis cabecalhos exatamente como em
     [headers.json](../infra/cloudflare/headers.json).
2. **Cache imutavel de 1 ano para `/_astro/`**:
   - Abra **Rules > Cache Rules**.
   - Crie uma regra com a expressao
     `(http.host eq "norberto.knebel.inf.br" and starts_with(http.request.uri.path, "/_astro/"))`.
   - Ative **Eligible for cache** e defina **Edge TTL** e **Browser TTL** como
     **Override origin** = `31536000` segundos (1 ano), conforme
     [cache.json](../infra/cloudflare/cache.json).
   - Em **Rules > Transform Rules > Modify Response Header**, aplique também
     [asset-headers.json](../infra/cloudflare/asset-headers.json) para incluir
     `immutable` no cabeçalho recebido pelo navegador. O Cloudflare avalia a
     [regra de cache antes de alterar a resposta](https://developers.cloudflare.com/rules/transform/response-header-modification/).
3. **Desativar Email Address Obfuscation apenas neste host**:
   - Abra **Rules > Configuration Rules** (ou **Scrape Shield**).
   - Crie uma regra com `(http.host eq "norberto.knebel.inf.br")` e defina
     **Email Obfuscation** como **Off**.
   - Motivo: o endereco `norberto@knebel.inf.br` e publico por objetivo do site
     e precisa continuar legivel sem JavaScript e compativel com a CSP.
4. **Redirecionamento HTTPS e DNS `www.norberto`**:
   - Confirme em **SSL/TLS > Edge Certificates** que **Always Use HTTPS** esta
     ativo (ou crie a Redirect Rule de [redirects.json](../infra/cloudflare/redirects.json)).
   - Em **DNS > Records**, remova eventual registro `www.norberto` se nao for
     utilizado, evitando erro TLS em `https://www.norberto.knebel.inf.br`.
5. **Politica de crawlers de IA e `/llms.txt`**:
   - O Cloudflare Managed `robots.txt` (AI Crawl Control) ja bloqueia crawlers
     de treinamento (`GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`,
     `Bytespider`, `meta-externalagent`) com `Content-Signal: search=yes,ai-train=no,use=reference`.
   - Mantenha bots de treino bloqueados e confirme periodicamente que crawlers
     de busca e citacao (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`)
     continuam liberados para ler o site e `/llms.txt`.

## Comandos de conferencia somente leitura

Sem alterar nada na zona nem depender de `dist/` para HTTPS e cabecalhos:

```sh
npm run verificar:https
npm run verificar:cabecalhos
```

Gere o build local com a revisão publicada, Node 24 e as dependências do
`npm ci`. A conferência compara os arquivos de `/_astro/`, cartões e ícones
byte a byte. Uma transformação desses arquivos pelo CDN gera divergência.
Com a medição desligada, use um terminal sem a variável `PUBLIC_GA_MEASUREMENT_ID`.

```sh
npm run build && npm run verificar:publicacao
```

Com a medição ativa, substitua o exemplo pelo ID configurado no GitHub Actions.
Confira também o [teste de consentimento e filtros](analytics.md).

```sh
PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX npm run build && PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX npm run verificar:publicacao
```

Para reverter qualquer regra de borda em caso de bloqueio inesperado, desative
apenas a regra correspondente no painel do Cloudflare e repita os comandos acima.

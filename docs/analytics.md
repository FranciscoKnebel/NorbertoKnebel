# Google Analytics 4 sob consentimento previo e campanhas UTM

**A coleta comeca desligada por padrao.** Sem a variavel
`PUBLIC_GA_MEASUREMENT_ID`, o build nao inclui scripts do GA4, nem banner de
consentimento, nem o botao de preferencias no rodape.

## 1. Configuracao manual no painel do GA4 (antes de ativar)

1. Criar ou reutilizar uma propriedade GA4 e um fluxo da Web para
   `https://norberto.knebel.inf.br` (fuso horario de Sao Paulo e moeda BRL).
2. **Antes de cadastrar o ID no GitHub, desative a Medição otimizada (Enhanced
   Measurement)** no fluxo da Web. Confirme que a opção de registrar mudanças
   de página pelo histórico do navegador está desligada. A configuração
   `send_page_view: false` controla o carregamento inicial. A [medição do
   histórico](https://developers.google.com/analytics/devguides/collection/ga4/views#disable_page_changes_based_on_browser_history_events)
   é independente e pode registrar uma visualização extra com os termos de busca
   a cada alteração de filtro do catálogo via `history.replaceState`. Mantenha
   toda a medição otimizada desligada para evitar também eventos automáticos de
   formulário e cliques externos.
3. Desligar **Google Signals**, **personalizacao de anuncios** e **coleta de
   dados fornecidos pelo usuario**.
4. Ativar o **descarte automatico de e-mails** (data redaction) e configurar a
   retencao de dados de eventos para 2 meses.
5. Em **Definicoes personalizadas**, cadastrar dimensoes no escopo do evento:
   - `site_language`
   - `link_position`
   - `selected_topic`
     Usar a dimensao nativa **Grupo de conteudo** para `content_group`.
6. Marcar ou pre-cadastrar `email_click` como **Evento principal** (conversao
   de e-mail qualificado; opcionalmente contado uma vez por sessao). Manter
   `email_copy`, `contact_triage_action`, `cv_download`, `citation_copy` e
   `research_topic_click` como eventos auxiliares.
7. Vincular a propriedade do **Google Search Console** ao fluxo da Web do GA4.

## 2. Ativacao no GitHub Actions

1. Copie o ID de medicao do fluxo (`G-XXXXXXXXXX`).
2. Em **Settings > Secrets and variables > Actions > Variables**, crie a
   **Repository Variable** (nao Secret) `PUBLIC_GA_MEASUREMENT_ID` com esse ID.
3. Dispare manualmente o workflow **Publicar site** em
   [deploy.yml](../.github/workflows/deploy.yml) na branch `main`.

Para desligar a coleta no futuro, remova a variavel `PUBLIC_GA_MEASUREMENT_ID` e
execute novamente o workflow **Publicar site**.

## 3. Modelo de privacidade e eventos

- **Consentimento basico real**: antes do aceite e apos recusa/revogacao, zero
  requisicoes sao feitas a `googletagmanager.com` ou `google-analytics.com` e
  zero cookies `_ga*` sao gravados.
- **Escopo restrito**: apenas `analytics_storage` e concedido no aceite;
  `ad_storage`, `ad_user_data` e `ad_personalization` permanecem negados.
- **Prazos e revogacao**: a preferencia dura 180 dias em `localStorage`; os
  cookies analiticos sao limitados a 90 dias (`cookie_update: false`,
  `SameSite=Lax;Secure`). No rodapé, abra **Preferências de medição** e escolha
  **Revogar medição**. A segunda ação interrompe a medição, apaga `_ga` e
  `_ga_<fluxo>` e sincroniza as outras abas abertas.
- **Ordem de inicializacao**: `gtag('set', config)` e chamado antes de
  `gtag('js', new Date())` e `gtag('config', id, { send_page_view: false })`,
  seguido por um unico `page_view` com a URL canonica (sem parametros de busca
  ou filtro).

| Evento                  | Quando dispara                                                                       | Parametros adicionais                                                  |
| ----------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `page_view`             | Uma vez por pagina indexavel apos aceite (exclui `/busca/`, `/en/search/` e `404`).  | Nenhum                                                                 |
| `email_click`           | Clique no link de e-mail do rodape, do curriculo ou do construtor de rascunho.       | `link_position`: `footer`, `cv` ou `triage`                            |
| `email_copy`            | Copia confirmada do endereco de e-mail no rodape.                                    | `link_position`: `footer`                                              |
| `contact_triage_action` | Copia ou abertura de e-mail a partir do construtor de rascunho (sem texto digitado). | `link_position`: `copy` ou `mailto`                                    |
| `cv_download`           | Clique no download do curriculo em PDF.                                              | `link_position`: `cv`                                                  |
| `citation_copy`         | Copia confirmada da referencia bibliografica em uma ficha de obra.                   | `link_position`: `work`                                                |
| `research_topic_click`  | Clique em uma linha de pesquisa na pagina inicial.                                   | `link_position`: `home`, `selected_topic`: `city`, `data` ou `housing` |

Todos os eventos incluem `site_language` (`pt-BR` ou `en`) e `content_group`
(`home`, `publications`, `work`, `research`, `background`, `cv` ou `privacy`).
O campo `page_referrer` contém somente a origem HTTP ou HTTPS do site anterior
quando disponível. A medição não recebe endereços de e-mail, textos digitados
ou termos de busca.

## 4. Campanhas UTM fechadas (CLI local)

Use o gerador local para evitar fragmentacao de relatorios:

```sh
npm run --silent campanha -- --help
npm run --silent campanha -- pt home linkedin social
npm run --silent campanha -- en publications orcid profile
npm run --silent campanha -- pt city newsletter email
```

| Parametro      | Valores aceitos                                                                                                                                                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `utm_source`   | `linkedin`, `instagram`, `facebook`, `google`, `whatsapp`, `newsletter`, `lattes`, `orcid`, `researchgate`, `academia`, `partners`, `parceiros`, `print`                                                                                  |
| `utm_medium`   | `social`, `email`, `referral`, `organic`, `cpc`, `qr`, `profile`                                                                                                                                                                          |
| `utm_campaign` | `institucional`, `institutional`, `publicacoes`, `publications`, `trajetoria`, `background`, `curriculo`, `cv`, `direito_a_cidade`, `right_to_the_city`, `tecnologia_sociedade`, `technology_society`, `moradia_clima`, `housing_climate` |

Valores fora dessa lista sao ignorados antes do envio ao GA4.

## 5. Teste final pos-deploy (janela anonima)

1. Abra `https://norberto.knebel.inf.br/` em janela anonima sem bloqueador de
   anuncios, com a aba **Rede** aberta.
2. Clique em **Recusar** e confirme zero chamadas a `googletagmanager.com` /
   `google-analytics.com` e zero cookies `_ga*`.
3. Em nova janela anonima, abra uma URL gerada por `npm run campanha`, clique em
   **Aceitar medicao** e confirme em **Tempo real** exatamente 1 `page_view` com
   URL canonica, `site_language`, `content_group` e origem/midia da campanha.
4. Abra `/publicacoes/` e `/en/publications/` com o consentimento ativo. Na aba
   **Rede**, filtre por `collect`. Confira um único `page_view` por carregamento,
   com a URL canônica. Digite um termo de teste, altere o ano e limpe os filtros.
   Confirme que essas ações não geram novos `page_view` nem enviam o termo.
   O teste automatizado simula o transporte e não consulta o painel do GA4.
5. Teste a cópia de e-mail (`email_copy`). Abra **Preferências de medição** e
   escolha **Revogar medição**. Confira a remoção de `_ga*` e a ausência de novas
   requisições ao Google ao repetir a cópia e ao recarregar a página.
6. Rode no terminal local com o mesmo ID configurado no Actions.

```sh
PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX npm run build && PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX npm run verificar:publicacao
```

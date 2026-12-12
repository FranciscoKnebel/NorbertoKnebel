# Fontes e critérios do catálogo

Levantamento de 12 de dezembro de 2026. A pesquisa procurou trabalhos, atividades e vínculos públicos de Norberto Milton Paiva Knebel que ajudam a compreender a trajetória profissional e acadêmica. As fichas representam o material localizado até essa data. O conjunto pode crescer com a identificação de outros trabalhos.

## Identificação e fontes

A [página de um artigo no IBDU](https://biblioteca.ibdu.org.br/direitourbanistico/article/view/582) e a [biografia na revista Veredas do Direito](https://bdjur.stj.jus.br/bitstreams/1ce915d6-e73f-4563-a815-6bceb02fa6be/download#page=2) relacionam o nome do pesquisador ao [Lattes](https://lattes.cnpq.br/4232557221807840) e ao [ORCID](https://orcid.org/0000-0003-0674-8872). A forma curta “Norberto Knebel” aparece em vários periódicos. O cruzamento considerou identificadores, afiliação, coautores e títulos.

As consultas ao [ORCID](https://pub.orcid.org/v3.0/0000-0003-0674-8872/works), ao [OpenAlex](https://openalex.org/A5090495975) e ao [Crossref](https://api.crossref.org/works?query.author=Norberto%20Milton%20Paiva%20Knebel&rows=100) serviram para localizar artigos e conferir identificadores. Para autoria e paginação, têm prioridade o próprio trabalho e o fascículo da revista. Para livros e congressos, também foram usados sumários, fichas catalográficas, editoras e índices das associações.

O Lattes apresentou uma verificação de acesso. O [espelho público do currículo](https://www.escavador.com/sobre/3906038/norberto-milton-paiva-knebel), com coleta indicada em 18 de dezembro de 2025, complementa as fontes institucionais, sobretudo nos cursos e nas atividades mais antigas. Um perfil do Google Scholar com identificação segura ficou pendente.

## Formação e atuação

- A [Unijuí](https://www.unijui.edu.br/estude/mestrado-e-doutorado/destaques-do-mestrado-e-doutorado/246-direitos-humanos/35118-doutorado-em-direitos-humanos-tem-sua-primeira-banca-de-defesa-de-tese) registrou a primeira defesa do Doutorado em Direitos Humanos em 13 de maio de 2021. A tese sobre cidades inteligentes teve orientação de Mateus de Oliveira Fornasier. O título conferido foi Doutor em Direito. A [entrevista de 2022](https://www.unijui.edu.br/estude/mestrado-e-doutorado/destaques-do-mestrado-e-doutorado/246-direitos-humanos/36667-participacao-da-populacao-no-planejamento-urbano-e-assunto-de-tese-de-doutorado) apresenta a questão da participação popular.
- O [GP Mundus](https://www.gpmundus.com.br/discentes) registra a conclusão do pós-doutorado. O período de 2023 a 2024 vem do currículo. O [projeto coletivo de moradia](https://www.gpmundus.com.br/projetos) teve vigência mais longa. O [artigo nos anais do CONPEDI](https://site.conpedi.org.br/publicacoes/351f5k20/0r832nqa/qCy31y2Znc1lB56r.pdf#page=8) identifica o supervisor Gilmar Antonio Bedin.
- A [dissertação da La Salle](https://svr-net20.unilasalle.edu.br/handle/11690/774), orientada por Renata Almeida da Costa, foi defendida em 10 de novembro de 2017. A [REDES](https://revistas.unilasalle.edu.br/index.php/redes/article/view/4788) publicou o resumo em 2018. O acervo da universidade devolveu HTTP 503 na última conferência. A página do mestrado remete à versão do Academia.edu e à ficha do resumo.
- A [biografia no periódico da UEL](https://ojs.uel.br/revistas/uel/index.php/iuris/article/view/42212) ajuda a confirmar a graduação na FADERGS e duas especializações. Os [cursos](../src/data/courses.json) estão separados entre especializações e formação complementar.
- A [política da Dawntech de 28 de janeiro de 2026](https://dawntech.dev/politica-de-privacidade.pdf#page=19), seção 14, identifica o advogado e sua atuação como encarregado pelo tratamento de dados. O contato profissional corresponde ao da [Knebel & Knebel](https://knebel.inf.br/). A informação sobre a sociedade na empresa foi fornecida para a criação deste site.

As fontes complementares estão em [fontes-trajetoria.json](fontes-trajetoria.json). Os [eventos e entrevistas](../src/data/events.json) e os [grupos e pareceres](../src/data/trajectory.ts) trazem seus próprios links. Quando a fonte se limita à programação de um congresso, a descrição informa a presença do trabalho no programa.

## O que os 62 registros representam

| Registros                                                   | Quantidade | Critério                                                                                                                             |
| ----------------------------------------------------------- | ---------: | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Artigos em periódicos](../src/data/works/articles.json)    |         23 | Ano da edição, com o texto na língua em que foi consultado. Versões em mais de um idioma contam uma vez.                             |
| [Trabalhos em anais](../src/data/works/proceedings.json)    |         15 | Nove trabalhos completos, cinco resumos e um resumo expandido.                                                                       |
| [Capítulos](../src/data/works/chapters.json)                |          5 | Participação autoral em coletâneas.                                                                                                  |
| [Tradução](../src/data/works/chapters.json)                 |          1 | Tradução com Germano Schwartz de um capítulo de Masayuki Murayama.                                                                   |
| [Tese, dissertação e resumo](../src/data/works/theses.json) |          3 | A dissertação e a síntese publicada na REDES têm referências distintas e links recíprocos.                                           |
| [Colunas](../src/data/works/columns.json)                   |         15 | Textos de divulgação do [Empório do Direito](https://emporiododireito.com.br/perfil/norberto-knebel), com datas e créditos próprios. |

Cada registro guarda a fonte principal em `url`. Há 18 DOIs confirmados, 23 registros de obra no OpenAlex, 26 fichas com ISSN e 13 com ISBN. Esses grupos se sobrepõem. Os resumos de apresentação e os textos em inglês foram escritos para o site. Os títulos bibliográficos seguem o idioma das obras. As três linhas de pesquisa são uma organização editorial do acervo.

## Decisões para futuras revisões

- As [notas por obra](fontes-obras.json) usam o mesmo `id` do catálogo e complementam os links das fichas. Há casos em que o ano da edição difere da data de inclusão no portal.
- No [volume II do CONPEDI de 2016](https://site.conpedi.org.br/publicacoes/02q8agmu/a814qh38), a capa, a apresentação e o índice concordam. Uma ficha inserida no PDF identifica o [volume III](https://site.conpedi.org.br/publicacoes/02q8agmu/3e57x458). Prevaleceram os créditos e o ISBN do volume II.
- O [livro da La Salle](https://www.unilasalle.edu.br/uploads/files/1236c22cdfafd330a87546ff68712eaf.pdf#page=129) credita a tradução na nota 1. A ficha usa a edição digital de 2019. A apresentação menciona a edição impressa de 2017.
- O [resumo sobre gêmeos digitais](https://www.abrasd.com.br/_files/ugd/203511_9b65bbd306c74ee4a74bb3cd446838b1.pdf#page=69) preserva os dois autores da página 69. O ano do congresso é 2022. A folha de créditos da coletânea é posterior.
- A Editora Unijuí exige acesso com conta para baixar os volumes de [2024](https://editoraunijui.com.br/produto/2503) e [2025](https://editoraunijui.com.br/produto/2538). A paginação do capítulo de 2024 ficou em aberto por divergência entre os currículos dos autores.
- O trabalho de 2014 sobre Thomas Morus consta como resumo aceito. O trabalho de 2013 sobre direito e biopolítica e uma possível segunda versão de “Por que ocupamos?” em 2016 ainda dependem da localização dos respectivos anais. Esses três itens ficaram fora da contagem.
- Os arquivos integrais de terceiros continuam em seus sites de origem. Alguns portais restringem acesso automático, exigem conta ou apresentam instabilidade. Antes de substituir um link, confira o título, a edição e a autoria. A ficha da tese usa o formulário público da universidade com o nome e o identificador do arquivo.

Antes da publicação, vale revisar com o titular a voz em primeira pessoa, os vínculos profissionais que podem mudar, os dados do currículo posteriores à coleta e a seleção de destaques. Fotos pessoais e cargos docentes sem confirmação ficaram de fora.

# Norberto Milton Paiva Knebel

Advogado e pesquisador em Ijuí, Rio Grande do Sul. Doutor em Direito pela Unijuí e mestre em Direito pela Universidade La Salle. Sócio da [Knebel & Knebel](https://knebel.inf.br/).

[Currículo Lattes](https://lattes.cnpq.br/4232557221807840) · [ORCID](https://orcid.org/0000-0003-0674-8872) · [OpenAlex](https://openalex.org/A5090495975) · [E-mail profissional](mailto:norberto@knebel.inf.br)

## Pesquisa

- [Direito à cidade](src/content/studies/pt/city.md). Do estudo dos condomínios no bairro Humaitá, em Porto Alegre, à participação social no planejamento urbano.
- [Tecnologia e sociedade](src/content/studies/pt/data.md). Uso de dados pessoais nas plataformas de transporte, publicidade e sistemas de recomendação.
- [Moradia e clima](src/content/studies/pt/housing.md). Acesso à terra e ao crédito, proteção da moradia e reconstrução depois de desastres ambientais.

O [catálogo](src/data/works/) inclui artigos, capítulos, trabalhos em anais, tese, dissertação, resumo, tradução e colunas. Cada ficha reúne um texto de apresentação, os créditos, as fontes e a referência em BibTeX. As [notas de pesquisa](docs/pesquisa.md) registram os critérios de inclusão e as divergências entre as fontes.

## Site pessoal

O site tem versões em português em `/` e em inglês em `/en/`. O domínio previsto é `norberto.knebel.inf.br`. O código gera páginas estáticas, busca local, currículos em PDF, imagens de compartilhamento, mapas do site e bibliografias. A imagem de abertura é uma [interpretação da orla do Guaíba](docs/ilustracao.md).

Para executar localmente, use Node.js 24 e npm na raiz deste repositório.

```sh
npm ci
npm run dev -- --port 4328
```

Abra [a versão local](http://localhost:4328/). O primeiro comando de desenvolvimento gera o índice de busca antes de iniciar o Astro. Consulte o [guia de manutenção](docs/manutencao.md) para atualizar o conteúdo, validar a entrega, revisar a stack e publicar quando o domínio estiver pronto.

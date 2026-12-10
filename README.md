# Planner de Orçamento Mensal

Eu criei este planner para o mês deixar de ser uma surpresa. Você informa quanto entra, decide o teto de cada categoria e registra os gastos conforme eles acontecem. Eu comparo o plano com o realizado na hora, mostro a folga ou o estouro e deixo claro quanto sobra ou falta sobre a renda.

É um produto digital da Luduranoficiall, feito por mim, Lucas Duran. Preço: a partir de R$ 67. Fora do Brasil: a partir de US$ 14 ou a partir de € 12.

## O que ele faz

- Mês selecionável, com botões para o mês anterior e o seguinte e histórico separado por mês.
- Renda própria de cada mês, sem misturar dezembro com janeiro.
- Tetos em 11 categorias: Moradia, Alimentação, Transporte, Contas e serviços, Saúde, Educação, Lazer, Compras, Dívidas, Reserva e Outros.
- Lançamentos realizados com descrição, categoria, valor e data dentro do mês aberto.
- Planejado contra realizado por categoria e no total, com diferença e barra de uso do teto.
- Alerta vermelho quando uma categoria estoura o teto, dizendo exatamente quanto passou.
- Aviso ao chegar a 80 por cento do teto, aviso de gasto sem teto e aviso quando a soma dos tetos já passa da renda.
- Cartões de renda, total planejado, total realizado, sobra ou falta e folga do planejamento.
- Cópia da renda e dos tetos do mês anterior em um toque, mantendo os gastos já lançados no mês atual.
- Edição e exclusão de lançamentos, com confirmação antes de excluir.
- Exportação em CSV no padrão brasileiro e impressão ou salvamento em PDF pelo navegador.
- Layout responsivo, foco visível, rótulos em todos os campos, avisos anunciados e barras com papel de progresso.
- Botão de WhatsApp em um toque para falar comigo.

## Como usar

Abra o `index.html` em um navegador moderno ou use a página publicada quando ela estiver na vitrine. Não há instalação, cadastro nem dependência de servidor.

1. Escolha o mês e salve a renda.
2. Defina o teto das categorias que fazem parte da sua rotina. Teto zero remove o limite daquela categoria.
3. Lance cada gasto realizado. Eu recuso data fora do mês, valor zerado ou negativo e descrição curta demais.
4. Acompanhe os alertas e a sobra. No mês seguinte, copie o planejamento anterior e ajuste só o que mudou.
5. Baixe o CSV para guardar uma cópia ou imprima a folha limpa em PDF.

## Dados e privacidade, sem promessa falsa

Os dados ficam no `localStorage` do navegador usado. Eu não recebo os lançamentos, não há conta e a política de segurança da página bloqueia conexões de rede do código. Isso também significa que limpar os dados do navegador ou trocar de aparelho apaga o histórico local, por isso a exportação em CSV faz parte do uso correto.

O armazenamento local do navegador não é um cofre criptografado e eu não vendo essa ilusão. Quem tem acesso ao aparelho desbloqueado pode abrir a página. Para uso em aparelho compartilhado, exporte o CSV e limpe os dados do site ao terminar.

## Contas exatas

Eu guardo dinheiro em centavos inteiros, nunca em número decimal solto. A entrada aceita `1.234,56`, `1234,56` e `1234.56`, recusa negativo e aplica um teto de sanidade. Datas são conferidas no calendário real, incluindo ano bissexto. Ao carregar, eu saneio o estado salvo e descarto mês, categoria, valor ou lançamento inválido em vez de quebrar a tela.

## Estrutura

```text
index.html            página, formulários e política de segurança
assets/core.js        regras puras de cálculo, validação, estado e CSV
assets/app.js         tela e interações, sem injeção de HTML
assets/styles.css     visual preto e dourado, responsivo e impressão
tests/test.js         testes reais em Node, sem dependências
docs/arquitetura.md   decisões técnicas e limites
```

## Testes

```bash
node tests/test.js
```

A suíte cobre dinheiro em centavos, meses e virada de ano, planejado contra realizado, tetos, alertas, sobra e falta, cópia do mês anterior, validações, persistência, saneamento, CSV, preços, WhatsApp, CSP, acessibilidade e ausência de travessões.

## Limites honestos

Este planner organiza o orçamento informado por você. Eu não conecto banco, não leio cartão, não sincronizo aparelhos e não faço recomendação de investimento. A qualidade do alerta depende de a renda, os tetos e os gastos serem lançados.

## Contato

Eu sou Lucas Duran, fundador da Luduranoficiall. Empresa de São José dos Campos, 100% home office, atendendo todo o Brasil. CNPJ 65.222.435/0001-26.

Fale comigo pelo WhatsApp neste link: https://wa.me/5512996262600 O atendimento humano é de segunda a sexta, das 9h às 17h, horário de Brasília. Site: https://www.luduranoficiall.com
